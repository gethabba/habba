/* Ledger storage interface. In a computer browser it calls the local HTTP harness.
   Inside the Capacitor app it runs the same ledger code (StockBook, built from
   app/api/stock/book.js) against SQLite on the device, with no network at all.
   Every call resolves to {status,data}: 200 read or saved, 409 rejected by a ledger
   rule, 400 malformed. An unexpected failure rejects; callers treat that as
   "save not confirmed" and check the original token before any retry. */
const StockStore=(()=>{
  const owner='local-notebook',database='stock-notebook';
  let sqlite=null,opening=null,queue=Promise.resolve();
  const onDevice=()=>!!sqlite||typeof Capacitor!=='undefined'&&!!Capacitor.isNativePlatform?.()&&typeof StockBook!=='undefined';
  async function http(url,body){
    const res=await fetch(url,body===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json','X-Stock-Action':'stock'},body:JSON.stringify(body)});
    return {status:res.status,data:await res.json()};
  }
  const values=r=>Array.isArray(r?.values)?r.values:[];
  // The prepare/bind/first/all/run shape that the ledger code was written against.
  function adapter(conn){
    return {flush:()=>conn.query('PRAGMA wal_checkpoint(TRUNCATE)',[]),compact:async()=>{await conn.execute('VACUUM;',false);await conn.query('PRAGMA wal_checkpoint(TRUNCATE)',[])},
    batch:list=>conn.executeSet(list.map(s=>({statement:s.sql,values:s.values})),true),
    prepare(q){return {bind(...v){return {sql:q,values:v,
      first:async()=>values(await conn.query(q,v))[0]??null,
      all:async()=>({results:values(await conn.query(q,v))}),
      run:async()=>{const r=await conn.run(q,v,true);return {meta:{last_row_id:r?.changes?.lastId}}}
    }}}}};
  }
  async function connect(){
    sqlite??=new capacitorCapacitorSQLite.SQLiteConnection(capacitorCapacitorSQLite.CapacitorSQLite);
    // A page change reloads this script while the native side may still hold the
    // previous page's connection. The consistency check closes such connections.
    await sqlite.checkConnectionsConsistency().catch(()=>{});
    const conn=(await sqlite.isConnection(database,false)).result
      ?await sqlite.retrieveConnection(database,false)
      :await sqlite.createConnection(database,false,'no-encryption',1,false);
    if(!(await conn.isDBOpen()).result)await conn.open();
    // Deleted text is overwritten, not only marked as free. Finishing the last changes here also
    // completes an erase that was cut off when the app was closed.
    await conn.query('PRAGMA secure_delete=ON',[]).catch(()=>{});
    await conn.query('PRAGMA wal_checkpoint(TRUNCATE)',[]).catch(()=>{});
    // The plugin manages PRAGMA user_version itself, so schema steps are tracked here.
    await conn.execute('CREATE TABLE IF NOT EXISTS app_schema (version INTEGER NOT NULL);',true);
    const steps=StockBook.migrations,done=Number(values(await conn.query('SELECT COALESCE(MAX(version),0) AS v FROM app_schema',[]))[0]?.v||0);
    if(done>steps.length)throw Error('This notebook was created by a newer version of the app.');
    for(let i=done;i<steps.length;i++)await conn.execute(steps[i]+'\nINSERT INTO app_schema (version) VALUES ('+(i+1)+');',true);
    // Unfinished work on this device only (calculator draft, review, transfer and a
    // save awaiting confirmation). Never part of the ledger, never sent anywhere.
    await conn.execute('CREATE TABLE IF NOT EXISTS device_draft (owner TEXT NOT NULL, key TEXT NOT NULL, data TEXT NOT NULL, stamp TEXT NOT NULL, PRIMARY KEY (owner, key));',true);
    return adapter(conn);
  }
  // One ledger operation at a time, as the single-connection server does.
  function device(work){
    const next=queue.then(async()=>{
      opening??=connect().catch(err=>{opening=null;throw err});
      return work(await opening);
    });
    queue=next.catch(()=>{});
    return next;
  }
  function list(after=0){
    if(!onDevice())return http('/api/stock?after='+after);
    if(!Number.isSafeInteger(after)||after<0)return Promise.resolve({status:400,data:{error:'Invalid page.'}});
    return device(async db=>({status:200,data:await StockBook.list(db,owner,after)}));
  }
  function revision(){
    if(!onDevice())return http('/api/stock?revision=1');
    return device(async db=>({status:200,data:await StockBook.revision(db,owner)}));
  }
  function post(body){
    if(!onDevice())return http('/api/stock',body);
    const text=JSON.stringify(body);
    if(text.length>8000)return Promise.resolve({status:400,data:{error:'Entry too long.'}});
    // A copy, so later edits to the caller's object cannot change what was saved.
    return device(async db=>{const data=await StockBook.post(db,owner,JSON.parse(text));if((data.removed?.length&&body.dry!==true)||data.folded)await db.flush().catch(()=>{});return {status:data.error?409:200,data}});
  }
  // Erase the notebook and, on the device, the saved copies of unfinished work.
  function erase(){
    if(!onDevice())return http('/api/stock',{kind:'erase'});
    return device(async db=>{
      const data=await StockBook.erase(db,owner,['device_draft']);
      // Give the space back, so the erased text does not stay in the file. Not essential.
      await db.compact().catch(()=>{});
      return {status:200,data};
    });
  }
  // Durable copy of the tab's unfinished work, so it survives Android or iOS closing
  // the app. Only the newest value per key is written: rapid edits collapse into one.
  const draftKeys=new Set(['draft','review','tally','pending']),waiting=new Map(),saving=new Map();
  const drafts={
    load(){
      return device(async db=>{
        const out={};
        for(const r of (await db.prepare('SELECT key, data FROM device_draft WHERE owner = ?').bind(owner).all()).results)
          if(draftKeys.has(r.key))out[r.key]=r.data;
        return out;
      });
    },
    // data: the stored text, or null to remove the key.
    save(key,data){
      if(!draftKeys.has(key))return Promise.reject(Error('Unknown draft key.'));
      if(data!==null&&(typeof data!=='string'||data.length>4000000))return Promise.reject(Error('Draft too large.'));
      waiting.set(key,data);
      if(saving.has(key))return saving.get(key);
      const done=device(async db=>{
        saving.delete(key);
        const value=waiting.get(key);waiting.delete(key);
        if(value===null)await db.prepare('DELETE FROM device_draft WHERE owner = ? AND key = ?').bind(owner,key).run();
        else await db.prepare('INSERT INTO device_draft (owner, key, data, stamp) VALUES (?, ?, ?, ?) ON CONFLICT (owner, key) DO UPDATE SET data = excluded.data, stamp = excluded.stamp').bind(owner,key,value,new Date().toISOString()).run();
      });
      saving.set(key,done);
      done.catch(()=>saving.get(key)===done&&saving.delete(key));
      return done;
    }
  };
  // Tests pass a stand-in for the plugin's SQLiteConnection.
  function useDevice(connection){sqlite=connection;opening=null;queue=Promise.resolve();waiting.clear();saving.clear()}
  return {list,revision,post,erase,useDevice,get drafts(){return onDevice()?drafts:null},get mode(){return onDevice()?'device':'local server'}};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=StockStore;
