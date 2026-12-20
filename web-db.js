/* Both websites (demo-site and website). Runs the same ledger code as the phone app against SQLite inside
   the visitor's browser (sql.js) and keeps the file in IndexedDB. Nothing is sent anywhere.
   It has the shape of the phone plugin's SQLiteConnection, so store.js is used unchanged. */
const BrowserBook=(()=>{
  // Where the file is kept: {get version, read, write}. One version id and the file, always written together.
  function browserFile(name){
    const wrap=q=>new Promise((res,rej)=>{q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});
    let opening;
    const open=()=>opening??=new Promise((res,rej)=>{
      const q=indexedDB.open(name,1);
      q.onupgradeneeded=()=>q.result.createObjectStore('file');
      q.onsuccess=()=>{q.result.onversionchange=()=>{q.result.close();opening=null};q.result.onclose=()=>{opening=null};res(q.result)};
      q.onerror=()=>{opening=null;rej(q.error)};
    });
    // Safari can drop the connection while the page is in the background: open it once more and repeat.
    // Repeating is safe, because the same version and the same bytes are written again.
    const steady=work=>async(...a)=>{try{return await work(...a)}catch(e){if(e?.name==='QuotaExceededError')throw e;opening=null;return work(...a)}};
    return {
      version:steady(async()=>wrap((await open()).transaction('file').objectStore('file').get('version'))),
      read:steady(async()=>{const s=(await open()).transaction('file').objectStore('file');const [version,bytes]=await Promise.all([wrap(s.get('version')),wrap(s.get('bytes'))]);return {version,bytes}}),
      write:steady(async(version,bytes)=>{
        const t=(await open()).transaction('file','readwrite',{durability:'strict'}),s=t.objectStore('file');
        s.put(version,'version');s.put(bytes,'bytes');
        await new Promise((res,rej)=>{t.oncomplete=res;t.onerror=t.onabort=()=>rej(t.error||Error('Not saved'))});
      })
    };
  }
  // Only one tab writes at a time.
  // strict: without storage nothing works. Otherwise entries stay in memory until the page closes.
  function device(engine,file,{name='habba-demo',strict=false}={}){
    file??=browserFile(name);
    const alone=work=>typeof navigator!=='undefined'&&navigator.locks?navigator.locks.request(name,work):work();
    let SQL,conn=null,db=null,version,kept=true;
    // Another tab may have saved since: take its file before reading or writing.
    async function fresh(force=false){
      if(!kept)return;
      if(!force&&db&&(await file.version())===version)return;
      const saved=await file.read();
      if(saved.bytes){db?.close();db=new SQL.Database(saved.bytes);version=saved.version}
      else db??=new SQL.Database(); // First visit, or the browser cleared the file while this page was open.
    }
    const change=work=>alone(async()=>{
      await fresh();
      const result=work(db);
      if(kept)try{const id=crypto.randomUUID();await file.write(id,db.export());version=id}
      catch(e){await fresh(true);throw e} // Not kept, so it must not look saved.
      return result;
    });
    const whole=work=>d=>{d.exec('BEGIN');try{const r=work(d);d.exec('COMMIT');return r}catch(e){d.exec('ROLLBACK');throw e}};
    const id=d=>d.exec('SELECT last_insert_rowid()')[0].values[0][0];
    const connection={
      isDBOpen:async()=>({result:!!db}),
      async open(){
        SQL??=await engine();
        try{await alone(()=>fresh(true))}catch(e){if(strict)throw e;kept=false;db=new SQL.Database()} // No storage, as in some private windows.
      },
      async execute(sql,transaction=true){await change(transaction?whole(d=>d.exec(sql)):d=>d.exec(sql));return {changes:{changes:0}}},
      async query(sql,values=[]){
        await fresh();
        const s=db.prepare(sql);
        try{s.bind(values);const out=[];while(s.step())out.push(s.getAsObject());return {values:out}}finally{s.free()}
      },
      run:(sql,values=[])=>change(whole(d=>{d.run(sql,values);return {changes:{changes:d.getRowsModified(),lastId:id(d)}}})),
      executeSet:set=>change(whole(d=>{for(const s of set)d.run(s.statement,s.values);return {changes:{changes:set.length}}}))
    };
    return {
      checkConnectionsConsistency:async()=>({result:true}),
      isConnection:async()=>({result:!!conn}),
      retrieveConnection:async()=>conn,
      createConnection:async()=>conn=connection,
      get kept(){return kept}
    };
  }
  return {device};
})();
