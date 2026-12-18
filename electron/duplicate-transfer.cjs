const fs = require('node:fs/promises');
const path = require('node:path');
const {backup} = require('node:sqlite');
const {randomUUID} = require('node:crypto');

const unique = values => [...new Set(values)];
const combined = (items, key) => unique(items.flatMap(item => item[key] || []));

async function checkFile(library, snapshot) {
  const current = library.get(snapshot.id);
  if (!current || current.private || current.path !== snapshot.path ||
      current.mtime !== snapshot.mtime || current.bytes !== snapshot.bytes) {
    throw Error('Группа изменилась. Проверьте копии повторно.');
  }
  const stat = await fs.lstat(current.path);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.mtimeMs !== current.mtime || stat.size !== current.bytes) {
    throw Error('Файл изменился на диске. Проверьте копии повторно.');
  }
}

function rebind(profile, kept, replaced, learned) {
  const {positiveIds = [], negativeIds = [], snapshots = [], lastRun} = profile;
  if (![...positiveIds,...negativeIds,...snapshots.map(sample => sample.id),...(lastRun?.assignedIds || [])]
    .some(id => replaced.has(id))) return null;
  const replace = ids => unique(ids.map(id => replaced.has(id) ? kept.id : id));
  const positive = replace(positiveIds);
  const negative = replace(negativeIds);
  // Preserve an explicit label on the survivor. Otherwise keep the rejection
  // when two removed copies carry contradictory labels.
  const keepPositive = positiveIds.includes(kept.id) || (!negative.includes(kept.id) && positive.includes(kept.id));
  const nextPositive = positive.filter(id => id !== kept.id || keepPositive);
  const nextNegative = negative.filter(id => id !== kept.id || !keepPositive);
  const oldSample = snapshots.find(sample => sample.id === kept.id);
  const sampleIds = [...nextPositive,...(learned ? [] : nextNegative)];
  const nextSnapshots = new Map(), tasteVectors = new Map();
  for (const [index,snapshot] of snapshots.entries()) {
    const id = replaced.has(snapshot.id) ? kept.id : snapshot.id;
    if (id !== kept.id) nextSnapshots.set(id,snapshot);
    else if (sampleIds.includes(id)) nextSnapshots.set(id,oldSample || {id,mtime:kept.mtime,bytes:kept.bytes});
    if (!learned && nextSnapshots.has(id) && (!tasteVectors.has(id) || snapshot.id === kept.id)) {
      tasteVectors.set(id,profile.referenceVectors?.[index]);
    }
  }
  return {...profile,positiveIds:nextPositive,negativeIds:nextNegative,
    snapshots:[...nextSnapshots.values()],
    ...(!learned && Array.isArray(profile.referenceVectors) ? {referenceVectors:[...tasteVectors.values()].filter(Boolean)} : {}),
    ...(lastRun ? {lastRun:{...lastRun,assignedIds:replace(lastRun.assignedIds || [])}} : {}),
    ...(learned ? {auto:false,needsRetrain:true,duplicateSamplesMoved:true} : {})
  };
}

async function transferDuplicateMetadata(library, survivor, copies, {validateGroup} = {}) {
  if (!survivor || !copies.length || copies.some(copy => copy.id === survivor.id)) {
    throw Error('Выберите оригинал и его копии.');
  }
  const snapshots = [survivor,...copies];
  const directory = path.join(library.directory,'backups');
  await fs.mkdir(directory,{recursive:true});
  const backupPath = path.join(directory,`before-duplicate-transfer-${Date.now()}-${randomUUID()}.sqlite`);
  await backup(library.db,backupPath);
  await validateGroup?.();
  for (const snapshot of snapshots) await checkFile(library,snapshot);

  library.db.exec('BEGIN IMMEDIATE');
  try {
    const items = snapshots.map(snapshot => {
      const current = library.get(snapshot.id);
      if (!current || current.private || current.path !== snapshot.path || current.mtime !== snapshot.mtime ||
          current.bytes !== snapshot.bytes || JSON.stringify(current.fingerprint) !== JSON.stringify(snapshot.fingerprint)) {
        throw Error('Группа изменилась. Проверьте копии повторно.');
      }
      return current;
    });
    const kept = items[0], replaced = new Set(copies.map(copy => copy.id));
    const updated = {...kept,favorite:items.some(item => item.favorite),rating:Math.max(...items.map(item => item.rating || 0)),
      tags:combined(items,'tags'),collectionIds:combined(items,'collectionIds')};
    if (items.some(item => item.manualCharacters != null || item.characters != null)) {
      updated.manualCharacters = unique(items.flatMap(item => item.manualCharacters ?? item.characters ?? []));
    }
    library.put(updated);
    for (const profile of library.profiles()) {
      const next = rebind(profile,kept,replaced,true);
      if (next) library.putProfile(next);
    }
    for (const profile of library.tasteProfiles()) {
      const next = rebind(profile,kept,replaced,false);
      if (next) library.putTasteProfile(next);
    }
    library.db.exec('COMMIT');
    return {survivorId:kept.id};
  } catch (error) {
    library.db.exec('ROLLBACK');
    throw error;
  }
}

module.exports = {transferDuplicateMetadata};
