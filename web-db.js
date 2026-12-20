/* Both websites (demo-site and website). Runs the same ledger code as the phone app against SQLite inside
   the visitor's browser (sql.js) and keeps the file in IndexedDB. Nothing is sent anywhere.
   It has the shape of the phone plugin's SQLiteConnection, so store.js is used unchanged. */
const BrowserBook=(()=>{
  const any=Symbol('any');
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
      // Saves only over the version it was made from, so two windows can never overwrite each other.
      write:steady(async(version,bytes,from)=>{
        const t=(await open()).transaction('file','readwrite',{durability:'strict'}),s=t.objectStore('file');
        let moved=false;
        const done=new Promise((res,rej)=>{t.oncomplete=res;t.onerror=t.onabort=()=>moved?res():rej(t.error||Error('Not saved'))});
        const look=s.get('version');
        look.onsuccess=()=>{const now=look.result;if(from!==any&&now!==undefined&&now!==from&&now!==version){moved=true;t.abort();return}s.put(version,'version');s.put(bytes,'bytes')};
        await done;return !moved;
      })
    };
  }
  // Only one tab writes at a time.
  // strict: without storage nothing works. Otherwise entries stay in memory until the page closes.
  function device(engine,file,{name='habba-demo',strict=false}={}){
    file??=browserFile(name);
    const alone=async work=>{
      if(hold||typeof navigator==='undefined'||!navigator.locks)return work(); // hold: already inside.
      let begun=false;const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),4000);
      try{return await navigator.locks.request(name,{signal:stop.signal},()=>{begun=true;clearTimeout(timer);return work()})}
      catch(e){
        // A window that closed at the wrong moment can leave a queue that nobody holds. Only then is it taken over.
        if(begun||!stop.signal.aborted)throw e;
        const busy=(await navigator.locks.query()).held.some(l=>l.name===name);
        return navigator.locks.request(name,busy?{}:{steal:true},work);
      }finally{clearTimeout(timer)}
    };
    let SQL,conn=null,db=null,version,kept=true,hold=false,missing=false;
    const shut=()=>{try{db?.close()}catch{}db=null;version=undefined}; // A damaged file can refuse even to close.
    // Another tab may have saved since: take its file before reading or writing.
    async function fresh(force=false){
      if(!kept||hold)return;
      if(!force&&db&&(await file.version())===version)return;
      const saved=await file.read();
      if(saved.bytes){shut();db=new SQL.Database(saved.bytes);version=saved.version}
      else{missing=true;db??=new SQL.Database()} // First visit, or the browser cleared the file while this page was open.
    }
    const change=work=>alone(async()=>{
      for(let turn=0;;turn++){
        await fresh();
        const result=work(db);
        if(!kept||hold)return result;
        const id=crypto.randomUUID();let saved=false;
        try{saved=await file.write(id,db.export(),version)!==false;if(saved){version=id;return result}}
        // Not kept, so it must not look saved, and must not be saved together with a later change.
        finally{if(!saved){shut();await fresh(true).catch(()=>{})}}
        if(turn>20)throw Error('Not saved'); // Another window saved first: do it again on top of that.
      }
    });
    // Put a new file in place of one that cannot be read. It is written once, when all the work is done.
    const rebuild=work=>alone(async()=>{
      SQL??=await engine();db=new SQL.Database();hold=true;let saved=false;
      try{const r=await work(),id=crypto.randomUUID();await file.write(id,db.export(),any);version=id;saved=true;return r}
      finally{hold=false;if(!saved)shut()}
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
      rebuild,
      get kept(){return kept},
      get missing(){return missing}
    };
  }
  return {device};
})();
