const fs=require('node:fs');const path=require('node:path');const {backup}=require('node:sqlite');
async function migrateIntake(library){
 const db=library.db;
 if(!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='intake_hashes'").get()){
  const folder=path.join(library.directory,'backups');await fs.promises.mkdir(folder,{recursive:true});
  // SQLite's online backup includes committed WAL transactions, unlike a file copy.
  const target=path.join(folder,`before-phone-${Date.now()}.sqlite`);
  if(backup)await backup(db,target);else db.prepare('VACUUM INTO ?').run(target);
 }
 db.exec(`CREATE TABLE IF NOT EXISTS intake_hashes(image_id TEXT PRIMARY KEY,path TEXT NOT NULL,sha256 TEXT NOT NULL,bytes INTEGER NOT NULL,mtime REAL NOT NULL);
 CREATE INDEX IF NOT EXISTS intake_hash_lookup ON intake_hashes(sha256,bytes);
 CREATE TABLE IF NOT EXISTS intake_uploads(sha256 TEXT PRIMARY KEY,bytes INTEGER NOT NULL,name TEXT NOT NULL,source TEXT NOT NULL,updated INTEGER NOT NULL,final_path TEXT);
 CREATE TABLE IF NOT EXISTS intake_batches(id TEXT PRIMARY KEY,data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS intake_preferences(key TEXT PRIMARY KEY,value TEXT NOT NULL);`);
 if(!db.prepare('PRAGMA table_info(intake_uploads)').all().some(column=>column.name==='inbox'))db.exec('ALTER TABLE intake_uploads ADD COLUMN inbox TEXT');
}
class IntakeStore{
 constructor(library){this.library=library;this.db=library.db;}
 hashes(rows){this.db.exec('BEGIN IMMEDIATE');try{for(const row of rows)if(row.unavailable)this.db.prepare('DELETE FROM intake_hashes WHERE image_id=?').run(row.image_id);else this.db.prepare('INSERT INTO intake_hashes VALUES (?,?,?,?,?) ON CONFLICT(image_id) DO UPDATE SET path=excluded.path,sha256=excluded.sha256,bytes=excluded.bytes,mtime=excluded.mtime').run(row.image_id,row.path,row.sha256,row.bytes,row.mtime);this.db.exec('COMMIT');}catch(error){this.db.exec('ROLLBACK');throw error;}}
 matches(hash,bytes){return this.db.prepare('SELECT * FROM intake_hashes WHERE sha256=? AND bytes=?').all(hash,bytes);}
 upload(hash){return this.db.prepare('SELECT * FROM intake_uploads WHERE sha256=?').get(hash);}
 saveUpload(row){this.db.prepare('INSERT INTO intake_uploads(sha256,bytes,name,source,updated,final_path,inbox) VALUES (?,?,?,?,?,?,?) ON CONFLICT(sha256) DO UPDATE SET updated=excluded.updated,final_path=excluded.final_path').run(row.sha256,row.bytes,row.name,row.source,Date.now(),row.final_path||null,row.inbox||null);}
 removeUpload(hash){this.db.prepare('DELETE FROM intake_uploads WHERE sha256=?').run(hash);}
 uploads(){return this.db.prepare('SELECT * FROM intake_uploads').all();}
 batch(value){this.db.prepare('INSERT OR REPLACE INTO intake_batches VALUES (?,?)').run(value.id,JSON.stringify(value));}
 lastBatch(){const row=this.db.prepare('SELECT data FROM intake_batches ORDER BY rowid DESC LIMIT 1').get();return row?JSON.parse(row.data):null;}
 preference(key,value){if(value!==undefined)this.db.prepare('INSERT OR REPLACE INTO intake_preferences VALUES (?,?)').run(key,JSON.stringify(value));const row=this.db.prepare('SELECT value FROM intake_preferences WHERE key=?').get(key);return row?JSON.parse(row.value):null;}
}
module.exports={migrateIntake,IntakeStore};
