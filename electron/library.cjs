const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

class Library {
  constructor(directory) {
    fs.mkdirSync(directory, { recursive: true });
    this.directory = directory;
    this.revision=0;
    this.changeListeners=new Set();
    this.closeListeners=new Set();
    this.db = new DatabaseSync(path.join(directory, 'library.sqlite'));
    this.db.exec(`PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS images (
      id TEXT PRIMARY KEY, path TEXT UNIQUE, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS roots (path TEXT PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
      CREATE TABLE IF NOT EXISTS detached_images (id TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS collections (id TEXT PRIMARY KEY, name TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS learned_profiles (id TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS taste_profiles (id TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS taste_samples (id TEXT PRIMARY KEY, data TEXT NOT NULL);`);
    if(!this.db.prepare('PRAGMA table_info(collections)').all().some(c=>c.name==='query'))this.db.exec('ALTER TABLE collections ADD COLUMN query TEXT');
    this.selectMedia=this.db.prepare("SELECT path, json_extract(data, '$.thumbnailFile') AS thumbnailFile FROM images WHERE id=?");
  }
  observeChanges(change, close) {
    this.changeListeners.add(change);
    this.closeListeners.add(close);
    return () => { this.changeListeners.delete(change); this.closeListeners.delete(close); };
  }
  changed(table,id) {
    this.revision++;
    for(const listener of this.changeListeners) listener(table,String(id));
  }
  list() { return this.db.prepare('SELECT data FROM images ORDER BY rowid DESC').all().map(row => JSON.parse(row.data)); }
  itemsNeedingContentPolicy(version) {
    return this.db.prepare(`SELECT data FROM images
      WHERE json_type(data,'$.ai.tagger.ratingScores')='object'
        AND json_extract(data,'$.ai.mtime')=json_extract(data,'$.mtime')
        AND json_extract(data,'$.ai.policyVersion') IS NOT ?`).all(version).map(row => JSON.parse(row.data));
  }
  paletteQueue(version) {
    return this.db.prepare(`SELECT id,json_extract(data,'$.thumbnailFile') AS thumbnailFile,json_extract(data,'$.mtime') AS mtime
      FROM images WHERE json_extract(data,'$.colorVersion') IS NOT ?`).all(version);
  }
  roots() { return this.db.prepare('SELECT path FROM roots').all().map(row => row.path); }
  pathsWithin(root) { return this.db.prepare('SELECT id,path FROM images').all().filter(row=>withinRoot(row.path,root)); }
  collections() {return this.db.prepare('SELECT id,name,query FROM collections ORDER BY name COLLATE NOCASE').all().map(({query,...item})=>({...item,rule:query?JSON.parse(query):null}));}
  profiles(){return this.db.prepare('SELECT data FROM learned_profiles').all().map(row=>JSON.parse(row.data));}
  profile(id){const row=this.db.prepare('SELECT data FROM learned_profiles WHERE id=?').get(String(id));return row?JSON.parse(row.data):null;}
  putProfile(profile){this.db.prepare('INSERT OR REPLACE INTO learned_profiles VALUES (?,?)').run(profile.id,JSON.stringify(profile));this.changed('learned_profiles',profile.id);return profile;}
  removeProfile(id){this.db.prepare('DELETE FROM learned_profiles WHERE id=?').run(String(id));this.changed('learned_profiles',id);}
  removeTasteProfile(id){this.db.prepare('DELETE FROM taste_profiles WHERE id=?').run(String(id));this.changed('taste_profiles',id);}
  tasteProfiles(){return this.db.prepare('SELECT data FROM taste_profiles').all().map(row=>JSON.parse(row.data));}
  tasteProfile(id){const row=this.db.prepare('SELECT data FROM taste_profiles WHERE id=?').get(String(id));return row?JSON.parse(row.data):null;}
  putTasteProfile(profile){this.db.prepare('INSERT OR REPLACE INTO taste_profiles VALUES (?,?)').run(profile.id,JSON.stringify(profile));this.changed('taste_profiles',profile.id);return profile;}
  tasteSamples(){return this.db.prepare('SELECT data FROM taste_samples').all().map(row=>JSON.parse(row.data));}
  tasteSample(id){const row=this.db.prepare('SELECT data FROM taste_samples WHERE id=?').get(String(id));return row?JSON.parse(row.data):null;}
  putTasteSample(sample){this.db.prepare('INSERT OR REPLACE INTO taste_samples VALUES (?,?)').run(sample.id,JSON.stringify(sample));this.changed('taste_samples',sample.id);return sample;}
  createCollection(name,rule=null) {const clean=String(name||'').trim().slice(0,80);if(!clean)throw new Error('Enter a collection name');const item={id:crypto.randomUUID(),name:clean};const parsed=collectionRule(rule);this.db.prepare('INSERT INTO collections (id,name,query) VALUES (?,?,?)').run(item.id,item.name,parsed?JSON.stringify(parsed):null);return {...item,rule:parsed};}
  renameCollection(id,name,rule) {const clean=String(name||'').trim().slice(0,80);if(!clean)throw new Error('Enter a collection name');if(rule===undefined)this.db.prepare('UPDATE collections SET name=? WHERE id=?').run(clean,String(id));else{const parsed=collectionRule(rule);this.db.prepare('UPDATE collections SET name=?,query=? WHERE id=?').run(clean,parsed?JSON.stringify(parsed):null,String(id));}}
  deleteCollection(id) {this.db.exec('BEGIN IMMEDIATE');try{this.db.prepare('DELETE FROM collections WHERE id=?').run(String(id));for(const item of this.list())if(item.collectionIds?.includes(id))this.put({...item,collectionIds:item.collectionIds.filter(value=>value!==id)});this.db.exec('COMMIT');}catch(error){this.db.exec('ROLLBACK');throw error;}}
  addRoot(root) { this.db.prepare('INSERT OR IGNORE INTO roots VALUES (?)').run(root); this.setting('hasLibrary',true); }
  detached(id) { const row=this.db.prepare('SELECT data FROM detached_images WHERE id=?').get(String(id)); return row ? JSON.parse(row.data) : null; }
  detach(id) {
    const item=this.get(id);if(!item)return;
    this.db.exec('BEGIN IMMEDIATE');
    try {this.db.prepare('INSERT OR REPLACE INTO detached_images VALUES (?,?)').run(item.id,JSON.stringify(item));this.db.prepare('DELETE FROM images WHERE id=?').run(item.id);this.db.exec('COMMIT');this.changed('images',item.id);}
    catch(error){this.db.exec('ROLLBACK');throw error;}
  }
  removeRoot(root) {
    if(!this.roots().includes(root)) throw new Error('Folder is no longer indexed');
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare('DELETE FROM roots WHERE path=?').run(root);
      const retained=this.roots(); let removed=0;
      for(const item of this.list()) {
        if(!withinRoot(item.path,root) || retained.some(parent=>withinRoot(item.path,parent))) continue;
        this.db.prepare('INSERT OR REPLACE INTO detached_images VALUES (?,?)').run(item.id,JSON.stringify(item));
        this.db.prepare('DELETE FROM images WHERE id=?').run(item.id); this.changed('images',item.id); removed++;
      }
      this.db.exec('COMMIT'); return {removed};
    } catch(error) {this.db.exec('ROLLBACK');throw error;}
  }
  setting(key, value) { if(value!==undefined) this.db.prepare('INSERT INTO settings VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(value)); const row=this.db.prepare('SELECT value FROM settings WHERE key=?').get(key); return row ? JSON.parse(row.value) : null; }
  get(id) { const row = this.db.prepare('SELECT data FROM images WHERE id=?').get(String(id)); return row ? JSON.parse(row.data) : null; }
  media(id) { return this.selectMedia.get(String(id))??null; }
  id(file) { return crypto.createHash('sha256').update(path.resolve(file).toLowerCase()).digest('hex'); }
  put(item) { this.db.prepare('INSERT INTO images VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(String(item.id), item.path, JSON.stringify(item)); this.db.prepare('DELETE FROM detached_images WHERE id=?').run(String(item.id)); this.changed('images',item.id); }
  edit(id, changes) {
    const item = this.get(id);
    if (!item) throw new Error('Image is no longer indexed');
    for (const key of ['favorite', 'private']) if (typeof changes[key] === 'boolean') item[key] = changes[key];
    if (Array.isArray(changes.tags)) item.tags = [...new Set(changes.tags.filter(t => typeof t === 'string').map(t => t.trim().slice(0, 80)).filter(Boolean))].slice(0, 100);
    if(Array.isArray(changes.characters)){
      item.manualCharacters=[...new Set(changes.characters.filter(t=>typeof t==='string').map(t=>t.trim().toLowerCase().slice(0,100)).filter(Boolean))].slice(0,8);
      delete item.characters;
    }
    if (Number.isInteger(changes.rating) && changes.rating >= 0 && changes.rating <= 5) item.rating = changes.rating;
    if (typeof changes.category === 'string' && changes.category.length <= 40) { item.category = changes.category; item.manualCategory = true; }
    if(Array.isArray(changes.styles)) {item.styles=[...new Set(changes.styles.filter(s=>['illustration','photography','3d','concept art','comics','anime','realistic','cinematic','pixel art','sketch','painting','watercolor','oil painting','line art','ink','minimalist'].includes(s)))];item.manualStyles=true;}
    if(Array.isArray(changes.collectionIds)) {const valid=new Set(this.collections().filter(item=>!item.rule).map(item=>item.id));item.collectionIds=[...new Set(changes.collectionIds.filter(id=>valid.has(id)))];}
    if(['SFW','Suggestive','NSFW','Unrated'].includes(changes.contentRating)) {item.contentRating=changes.contentRating;item.manualContent=true;}
    if(Array.isArray(changes.rejectedTags)) { item.rejectedTags=changes.rejectedTags.filter(t=>typeof t==='string').slice(0,100); item.autoTags=(item.autoTags||[]).filter(tag=>!item.rejectedTags.includes(tag)); }
    this.put(item); return item;
  }
  close() { for(const listener of this.closeListeners) listener(); this.db.close(); }
}
const collectionChoices={
  style:['illustration','photography','3d','concept art','comics','anime','realistic','cinematic','pixel art','sketch','painting','watercolor','oil painting','line art','ink','minimalist'],
  contentRating:['SFW','Suggestive','NSFW','Unrated'],
  orientation:['Landscape','Portrait','Square','9:16'],
  resolution:['4K+','2K','1080p','720p','< 720p'],
  colorFilter:['blue','pink','purple','red','orange','yellow','green','white','black','gray'],
};
function collectionRule(rule) {
  if(rule==null)return null;
  const result={search:String(rule.search||'').trim().slice(0,300),favorite:rule.favorite===true,rating:Math.max(0,Math.min(5,Number(rule.rating)||0))};
  for(const [key,options] of Object.entries(collectionChoices)){
    if(options.includes(rule[key]))result[key]=rule[key];
  }
  for(const key of ['characterFilter','styleTemplateId']){
    if(typeof rule[key]==='string'&&rule[key].trim())result[key]=rule[key].trim().slice(0,200);
  }
  if(!Object.values(result).some(Boolean))throw Error('Задайте поиск или хотя бы один фильтр');
  if(result.colorFilter&&typeof rule.colorShare==='number'&&Number.isFinite(rule.colorShare)){
    result.colorShare=Math.max(.05,Math.min(.5,rule.colorShare));
  }
  if(result.styleTemplateId){
    if(typeof rule.styleTemplateScore==='number'&&Number.isFinite(rule.styleTemplateScore)){
      result.styleTemplateScore=Math.max(0,Math.min(100,rule.styleTemplateScore));
    }
    if(typeof rule.includeStyleExamples==='boolean')result.includeStyleExamples=rule.includeStyleExamples;
  }
  return result;
}
function withinRoot(file,root) {
  const windows=/^[A-Za-z]:[\\/]/.test(root) || root.startsWith('\\\\');
  const api=windows?path.win32:path;
  const relative=api.relative(api.resolve(root).toLowerCase(),api.resolve(file).toLowerCase());
  return relative==='' || (!relative.startsWith(`..${api.sep}`) && relative!=='..' && !api.isAbsolute(relative));
}

// Read-only traversal. Do not follow junctions/symlinks, which can form cycles.
async function* walk(root, errors, cancelled) {
  const stack = [root];
  while (stack.length && !cancelled()) {
    const directory = stack.pop();
    let entries;
    try { entries = await fs.promises.readdir(directory, { withFileTypes: true }); }
    catch (error) { errors.push({ path: directory, message: error.message }); continue; }
    for (const entry of entries) {
      if (cancelled()) return;
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) stack.push(file);
      else if (entry.isFile() && /\.(png|jpe?g|webp|gif|bmp)$/i.test(entry.name)) yield file;
    }
  }
}
async function fileFormat(file) {
  const handle = await fs.promises.open(file, 'r');
  try {
    const header = Buffer.alloc(12); await handle.read(header, 0, 12, 0);
    if (header.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'PNG';
    if (header[0] === 255 && header[1] === 216 && header[2] === 255) return 'JPG';
    if (header.toString('ascii',0,3) === 'GIF') return 'GIF';
    if (header.toString('ascii',0,4) === 'RIFF' && header.toString('ascii',8,12) === 'WEBP') return 'WEBP';
    if (header.toString('ascii',0,2) === 'BM') return 'BMP';
    throw new Error('Unrecognized image format');
  } finally { await handle.close(); }
}
module.exports = { Library, walk, fileFormat, withinRoot };
