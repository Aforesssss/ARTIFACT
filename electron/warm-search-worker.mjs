import {parentPort} from 'node:worker_threads';
import {DatabaseSync} from 'node:sqlite';
import {createRequire} from 'node:module';
import path from 'node:path';
import {compactVisual} from './visual-vectors.mjs';
import {publicArtwork} from './public-artwork.mjs';
import {assignedProfile, prepareProfile, profileHealth, publicProfile, rankProfile, reviewProfile} from './example-profiles.mjs';
import {publicTaste, rankTaste, tasteReady} from './taste-profiles.mjs';
import {findVisualMatches} from './visual-search.mjs';
import {cleanupMatches} from './cleanup-search.mjs';
import {characterCandidates} from './character-search.mjs';
import {unnamedSummary, reviewUnnamedCharacter} from './unnamed-character.mjs';
import {groupUnnamed} from './unnamed-groups.mjs';
import {clusterUnnamedPacks, unnamedPackNeighbors} from './unnamed-packs.mjs';
import {rankClipText} from './clip-search.mjs';

const require = createRequire(import.meta.url);
const {duplicateView} = require('./duplicate-cache.cjs');
const {matchingVisualCopies} = require('./file-actions.cjs');
const tables = {images: new Map(), learned_profiles: new Map(), taste_profiles: new Map(), taste_samples: new Map()};
const publicItems = new Map();
const dirtyViews = new Set();
let db, items, duplicatesDirty = true, duplicateKey, viewToken = null;
let viewRows = new Map();

const valueFor = (table, data) => {
  const value = JSON.parse(data);
  return table === 'images' || table === 'taste_samples' ? compactVisual(value) : value;
};
const duplicateSignature = item => item && !item.private && item.fingerprint?.mtime === item.mtime &&
  item.fingerprint?.bytes === item.bytes && item.fingerprint
  ? JSON.stringify(item.fingerprint) : null;

function snapshot(directory) {
  const connection = new DatabaseSync(path.join(directory, 'library.sqlite'), {readOnly:true});
  try {
    connection.exec('BEGIN');
    for (const [table, entries] of Object.entries(tables)) {
      const order = table === 'images' ? ' ORDER BY rowid DESC' : '';
      for (const row of connection.prepare(`SELECT rowid, id, data FROM ${table}${order}`).iterate()) {
        const value = valueFor(table, row.data);
        entries.set(row.id, {rowid:row.rowid, value});
        if (table === 'images') publicItems.set(row.id, publicArtwork(value));
      }
    }
    connection.exec('COMMIT');
  } catch (error) {
    connection.close();
    for (const entries of Object.values(tables)) entries.clear();
    publicItems.clear();
    throw error;
  }
  db = connection;
}

function sync(changes) {
  if (!changes.length) return;
  const pending = [];
  db.exec('BEGIN');
  try {
    for (const [table, ids] of changes) {
      const read = db.prepare(`SELECT rowid, data FROM ${table} WHERE id=?`);
      for (const id of ids) {
        const row = read.get(id);
        pending.push([table, id, row ? {rowid:row.rowid, value:valueFor(table,row.data)} : null]);
      }
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  for (const [table, id, row] of pending) {
    const entries = tables[table], previous = entries.get(id);
    if (table === 'images') {
      if (duplicateSignature(previous?.value) !== duplicateSignature(row?.value)) duplicatesDirty = true;
      if (row) publicItems.set(id, publicArtwork(row.value));
      else publicItems.delete(id);
      dirtyViews.add(id);
      items = undefined;
    }
    if (row) entries.set(id, row);
    else entries.delete(id);
  }
}

const orderedItems = () => items ??= [...tables.images.values()].sort((a,b) => b.rowid-a.rowid).map(row => row.value);
const values = table => [...tables[table].values()].map(row => row.value);

function listView(input) {
  let imageResult;
  if (viewToken === null || input.previousToken !== viewToken) {
    imageResult = {items:orderedItems().map(item => publicItems.get(item.id))};
    viewRows = new Map([...tables.images].map(([id,row]) => [id,row.rowid]));
  } else {
    const updated = [], inserted = [], removedIds = [];
    for (const id of dirtyViews) {
      const row = tables.images.get(id);
      if (!row) {
        if (viewRows.delete(id)) removedIds.push(id);
      } else if (viewRows.get(id) !== row.rowid) {
        viewRows.set(id, row.rowid);
        inserted.push({rowid:row.rowid, item:publicItems.get(id)});
      } else updated.push(publicItems.get(id));
    }
    imageResult = {delta:{updated, inserted:inserted.sort((a,b) => b.rowid-a.rowid).map(row => row.item), removedIds}};
  }
  dirtyViews.clear();
  viewToken = input.token;
  if (duplicatesDirty) {
    const result = duplicateView(orderedItems(), input.duplicateKey);
    duplicateKey = result.key;
    duplicatesDirty = false;
    imageResult.duplicates = result;
  } else if (input.duplicateKey !== duplicateKey) {
    imageResult.duplicates = duplicateView(orderedItems(), input.duplicateKey);
  }
  return {
    ...imageResult,
    profiles:values('learned_profiles').map(publicProfile),
    tasteProfiles:values('taste_profiles').map(publicTaste),
    tasteSamples:values('taste_samples').map(({visual,...sample}) => sample)
  };
}

function dispatch(operation, input) {
  if (operation === 'view') return listView(input);
  const arts = orderedItems();
  switch (operation) {
    case 'visual': {
      const external = new Set(input.samples.map(item => item.id));
      return findVisualMatches([...arts,...input.samples],input.ids,Infinity).filter(match => !external.has(match.id));
    }
    case 'character-candidates': {
      const refs = input.ids.map(id => tables.images.get(id)?.value).filter(item => item && !item.private);
      const selected = new Set(refs.map(item => item.id));
      return characterCandidates(arts,refs[0],input.allExamples ? Infinity : 100,input.allExamples ? refs : null)
        .filter(match => !selected.has(match.id));
    }
    case 'profile-review': {
      const profile = tables.learned_profiles.get(input.id)?.value;
      if (!profile) throw Error('Набор не найден');
      const health = profileHealth(profile,arts);
      const assignedMatches = assignedProfile({profile:() => profile,list:() => arts},profile.id);
      const lastIds = new Set(profile.lastRun?.assignedIds || []);
      const assignedIds = assignedMatches.filter(match => lastIds.has(match.id)).map(match => match.id);
      const profileView = publicProfile(profile);
      if (health.stale) {
        profileView.requiresRefresh = true;
        profileView.quality = {...profileView.quality,autoReady:false,reason:health.warning};
      }
      return {assigned:assignedIds.length,assignedIds,autoReady:!health.stale && profileView.quality.autoReady && !profile.needsRetrain,
        profile:profileView,matches:reviewProfile(profile,arts,input.options),assignedMatches,
        ...(health.stale ? {message:health.warning} : {}),
        ...(input.apply && !health.stale ? {ranks:rankProfile(profile,arts)} : {})};
    }
    case 'profile-train': {
      const prepared = prepareProfile(arts,values('learned_profiles'),input.profile);
      return {...prepared,...(input.rank ? {matches:rankProfile(prepared.profile,arts)} : {})};
    }
    case 'taste': {
      const profile = tables.taste_profiles.get(input.id)?.value;
      if (!profile) throw Error('Набор отбора не найден');
      return {matches:rankTaste(profile,arts,values('taste_samples'),input.options),
        ready:arts.filter(tasteReady).length,total:arts.filter(item => !item.private).length};
    }
    case 'cleanup': return cleanupMatches(arts,values('taste_samples'),input.ids,input.options);
    case 'unnamed': {
      const profiles = values('learned_profiles');
      if (input.name) return reviewUnnamedCharacter(arts,profiles,input.name);
      return input.summaryOnly ? unnamedSummary(arts,profiles) : groupUnnamed(arts,profiles);
    }
    case 'unnamed-packs': return input.ids ? unnamedPackNeighbors(arts,input.ids) : clusterUnnamedPacks(arts,input.options);
    case 'phone-copies': return matchingVisualCopies(input.item,arts);
    case 'clip-text': return rankClipText(arts,input.vector);
    default: throw Error('Неизвестная операция подбора');
  }
}

parentPort.on('message', ({id,directory,operation,input,changes}) => {
  try {
    if (!db) snapshot(directory);
    else sync(changes);
  } catch (error) {
    // A worker with an incomplete snapshot must be restarted before the next query.
    throw error;
  }
  try {
    parentPort.postMessage({id,result:dispatch(operation,input)});
  } catch (error) {
    parentPort.postMessage({id,error:error.message});
  }
});
