import {DatabaseSync} from 'node:sqlite';import path from 'node:path';
export function readReviewSnapshot(directory){
 const db=new DatabaseSync(path.join(directory,'library.sqlite'),{readOnly:true});
 try{db.exec('BEGIN');const items=db.prepare('SELECT data FROM images ORDER BY rowid DESC').all().map(r=>JSON.parse(r.data)),profiles=db.prepare('SELECT data FROM learned_profiles').all().map(r=>JSON.parse(r.data)),samples=db.prepare('SELECT data FROM taste_samples').all().map(r=>JSON.parse(r.data));const tastes=db.prepare('SELECT data FROM taste_profiles').all().map(r=>JSON.parse(r.data));db.exec('COMMIT');return {items,profiles,samples,tastes};}finally{db.close();}
}
