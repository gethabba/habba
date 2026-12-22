/* The website version: browser storage, backup and restore, offline copy, privacy text. */
const HabbaWeb=(()=>{
  const T=PharmacyLang.T,L=PharmacyLang,name='habba-web',day=864e5;
  const device=BrowserBook.device(()=>initSqlJs({locateFile:f=>f}),undefined,{name,strict:true});
  StockStore.useDevice(device);
  const get=k=>{try{return JSON.parse(localStorage.getItem('web-'+k))}catch{return null}},put=(k,v)=>{try{localStorage.setItem('web-'+k,JSON.stringify(v))}catch{}};
  const installed=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
  const phone=matchMedia('(pointer: coarse)').matches;
  const system=/Android/.test(navigator.userAgent)?'android':/iPhone|iPad|iPod/.test(navigator.userAgent)||/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1?'iphone':'computer';
  // The ledger is opened first, so the tables exist.
  async function connection(){const {status}=await StockStore.list();if(status!==200)throw Error('list');return device.retrieveConnection()}

  // A browser can lose or damage the whole file. Remember that there were entries, so an empty ledger is never shown as if nothing happened.
  const damaged=e=>/malformed|not a database|corrupt/i.test(String(e?.message||e));
  const {post,erase}=StockStore;
  StockStore.post=async b=>{const r=await post(b);if(r.status===200&&r.data?.seq&&b.kind!=='checkSave'){put('had',1);put('lost',null)}return r};
  StockStore.erase=async()=>{
    let r;try{r=await erase()}catch(e){if(!damaged(e))throw e;await replace(async()=>{});r={status:200,data:{erased:true}}}
    for(const k of ['had','lost','backup','later'])put(k,null);return r;
  };
  const replace=work=>device.rebuild(async()=>{StockStore.useDevice(device);await work(await connection())}).finally(()=>StockStore.useDevice(device));

  // Offline: every file is kept on the phone. A new version waits, and takes over when Habba is opened.
  async function offline(fresh){
    if(!('serviceWorker' in navigator))return;
    const old=await navigator.serviceWorker.getRegistration().catch(()=>null),waiting=old?.waiting;
    if(fresh&&waiting&&navigator.serviceWorker.controller&&!get('updating')){
      put('updating',1);
      await new Promise(done=>{navigator.serviceWorker.addEventListener('controllerchange',done,{once:true});setTimeout(done,3000);waiting.postMessage('use')});
      location.reload();return new Promise(()=>{});
    }
    put('updating',null);
    navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});
  }

  // A file leaves through the phone's share screen. A computer, or a browser without one, downloads it.
  // Date and time on this phone: two backups on one day never ask to replace each other.
  const stampName=s=>{const d=new Date(s);return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16).replace('T','-').replace(':','')};
  // Android Back closes an open menu first, as in the app, and does not leave the page.
  if(system==='android'&&'CloseWatcher' in window)document.addEventListener('toggle',e=>{
    const m=e.target;if(!m.matches?.('details.menu'))return;m.watcher?.destroy();m.watcher=null;
    if(m.open){m.watcher=new CloseWatcher();m.watcher.onclose=()=>{m.watcher=null;m.open=false}}
  },true);
  async function send(file){
    if(phone&&navigator.canShare?.({files:[file]})){
      try{await navigator.share({files:[file]});return true}
      catch(e){if(e?.name==='AbortError')return false;if(e?.name!=='NotAllowedError')throw e}
    }
    const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    return true;
  }
  if(phone)window.PharmacyPhone={share:(n,text)=>send(new File([text],n,{type:'text/csv'})),print:async()=>window.print(),clean:async()=>{}};

  const icon=n=>'<svg class="i" aria-hidden="true"><use href="#'+n+'"/></svg>';
  const when=s=>new Date(s).toLocaleDateString(L.ar?'ar-u-nu-latn':'en-GB',{day:'numeric',month:'long',year:'numeric'});
  const $=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
  let bar;
  function say(message,{error=false,acts=[],line=false}={}){
    bar?.remove();bar=$('div',{id:'webBar',className:error?'error':line?'line':''},$('p',{textContent:message}));bar.setAttribute('role','status');
    if(acts.length)bar.append($('div',{},...acts.map(([text,work],i)=>$('button',{type:'button',className:i?'textBtn':'primary',textContent:text,onclick:work}))));
    document.getElementById('notice').before(bar);
  }
  const mark=d=>{const s=d.stock;return [s.at(-1)?.seq||0,s.length,d.paper_status.length,s.reduce((n,r)=>(n*31+r.balance+r.seq)%2147483647,7),s.at(-1)?.stamp,...d.stock_limits.map(r=>[r.item.length,r.minimum,r.reorder])].join('.')};
  // Making the file can take a moment, and a phone opens its share screen only right after a tap:
  // the file is made first, then the button shares it.
  async function backup(){
    const box=sheet('Back up','webBackup');
    const line=$('p',{textContent:T('Getting ready…')}),go=$('button',{type:'button',className:'primary',textContent:T('Save the backup'),disabled:true}),problem=$('p');problem.setAttribute('role','alert');
    box.append(line,$('p',{textContent:T('The file holds all your entries. Keep it somewhere safe and outside this browser, such as Files, Drive or your email.')}),problem,$('div',{className:'editActions'},$('button',{type:'button',textContent:T('Cancel'),onclick:()=>box.close()}),go));
    box.showModal();box.querySelector('h2').focus({preventScroll:true});
    try{
      const d=await HabbaBackup.make(await connection()),file=new File([JSON.stringify(d)],'habba-backup-'+stampName(d.made)+'.json',{type:'application/json'});
      line.textContent=T('Cards: {a}. Entries: {b}.',{a:String(new Set(d.stock.map(r=>r.item)).size),b:String(d.stock.length)});
      go.disabled=!d.stock.length;
      go.onclick=async()=>{go.disabled=true;problem.textContent='';try{if(await send(file)){put('backup',{at:Date.now(),mark:mark(d)});box.close();say(T('Backup made. Check that you can find the file.'))}}catch{problem.textContent=T('Could not save the backup. Try again.')}go.disabled=false};
    }catch{line.textContent='';problem.textContent=T('Could not read your entries. Refresh the page and try again.')}
  }
  function restore(){
    const input=$('input',{type:'file',accept:'.json,application/json'});
    input.onchange=async()=>{
      const file=input.files[0];if(!file)return;
      const box=sheet('Restore this backup?','webRestore'),problem=$('p'),go=$('button',{type:'button',className:'primary danger',textContent:T('Restore'),disabled:true}),facts=$('div');problem.setAttribute('role','alert');
      box.append(facts,problem,$('div',{className:'editActions'},$('button',{type:'button',textContent:T('Cancel'),onclick:()=>box.close()}),go));
      box.showModal();box.querySelector('h2').focus({preventScroll:true});
      try{
        if(file.size>5e7)throw Error('This file is not a complete Habba backup. Nothing was changed.');
        const checked=HabbaBackup.check(await file.text());
        let conn=null,now=0;
        try{conn=await connection();now=(await conn.query('SELECT COUNT(*) AS n FROM stock',[])).values[0].n}catch(e){if(!damaged(e))throw e;conn=null} // Unreadable: the backup takes its place.
        facts.append($('p',{textContent:T('Made on {d}.',{d:when(checked.made)})+' '+T('Cards: {a}. Entries: {b}.',{a:String(checked.cards),b:String(checked.entries)})}));
        if(now)facts.append($('p',{className:'webWarn',textContent:T('Entries here now: {n}. They are all replaced by the backup. Unfinished counts are deleted.',{n:String(now)})}));
        go.disabled=false;let busy=false;box.oncancel=e=>{if(busy)e.preventDefault()};
        go.onclick=async()=>{
          busy=true;for(const b of box.querySelectorAll('button'))b.disabled=true;
          try{
            await (conn?HabbaBackup.restore(conn,checked):replace(c=>HabbaBackup.restore(c,checked)));StockSession.wipe();put('had',checked.entries?1:null);put('lost',null);
            put('backup',{at:Date.now(),mark:mark(checked.data)});put('said',T('Backup restored.')+' '+T('Cards: {a}. Entries: {b}.',{a:String(checked.cards),b:String(checked.entries)}));
            history.replaceState(null,'',location.pathname);location.reload();
          }catch{busy=false;for(const b of box.querySelectorAll('button'))b.disabled=false;problem.textContent=T('Could not restore. Nothing was changed.')}
        };
      }catch(e){problem.textContent=T(e.message)===e.message&&L.ar?T('This file is not a complete Habba backup. Nothing was changed.'):T(e.message)}
    };
    input.click();
  }
  function sheet(title,id){
    document.getElementById(id)?.remove();
    const box=$('dialog',{id,className:'ask'},$('h2',{id:id+'Title',tabIndex:-1,textContent:T(title)}));box.setAttribute('aria-labelledby',id+'Title');
    box.onclose=()=>box.remove();document.body.append(box);return box;
  }
  // Only a copy outside the browser survives if the browser deletes its data, so ask now and then.
  let looked=0;
  async function remind(){
    looked=Date.now();
    const said=get('said');put('said',null);
    try{
      const d=await HabbaBackup.make(await connection()),last=get('backup'),later=get('later')||0;
      if(said){say(said);return}
      if(d.stock.length){put('had',1);put('lost',null)}
      else if(device.missing&&get('had'))put('lost',1);
      else if(!get('lost'))put('had',null);
      if(get('lost')){say(T('Your earlier entries are no longer in this browser. If you have a backup file, restore it.'),{error:true,acts:[[T('Restore a backup'),restore],[T('Start again'),()=>{put('lost',null);put('had',null);bar?.remove()}]]});return}
      if(!d.stock.length||last?.mark===mark(d)||later>Date.now()&&later<=Date.now()+3*day||(last?Math.abs(Date.now()-last.at)<7*day:d.stock.length<5))return;
      say(T('Entries not backed up.'),{line:true,acts:[[T('Back up'),()=>{bar?.remove();backup()}],[T('Later'),()=>{put('later',Date.now()+3*day);bar?.remove()}]]});
    }catch(e){
      if(damaged(e))say(T('Habba cannot read the entries in this browser. Restore a backup file to continue.'),{error:true,acts:[[T('Restore a backup'),restore]]});
      else say(T('This browser does not allow Habba to save. Leave private browsing, or use another browser.'),{error:true});
    }
  }
  // A browser on iPhone and its Home Screen copy keep separate entries, so say it before anyone moves.
  async function howto(){
    let some=false;if(system==='iphone'&&!installed())try{some=(await StockStore.list()).data.rows.length>0}catch{}
    HabbaHowto.open(system,some);
  }
  function menu(){
    const item=(text,i,work)=>{const b=$('button',{type:'button',className:'webLine'});b.innerHTML=icon(i);b.append(T(text));b.onclick=()=>{document.getElementById('moreMenu').open=false;work()};return b};
    const before=document.getElementById('csv');
    // Backup first in the menu, with when the last one was made.
    const save=item('Back up','i-export',backup),when=$('small',{className:'webSub'});save.append(when);
    const said=()=>{const at=get('backup')?.at;when.textContent=at?T('Last backup: {when}',{when:L.ar?L.date(new Date(at+3*3600000).toISOString().slice(0,10),false):new Date(at).toLocaleDateString('en-GB',{timeZone:'Asia/Kuwait',day:'numeric',month:'short'})}):T('No backup yet')};
    said();document.getElementById('moreMenu').addEventListener('toggle',said);
    before.parentElement.prepend(save,item('Restore a backup','i-in',restore));
    if(!installed()&&phone)before.before(item('Add to Home Screen','i-plus',howto));
    HabbaHowto.logo(document.querySelector('.pageHead .brand'),howto);
    // Before erasing, offer a backup (it can be restored), not the CSV export (it cannot).
    const copy=document.getElementById('eraseExport');
    if(copy){copy.lastChild.textContent=T('Back up first');addEventListener('click',e=>{if(e.target.closest?.('#eraseExport')){e.stopImmediatePropagation();backup()}},true)}
  }
  PharmacyPrivacy.sections.unshift(['This website',['The website keeps your entries in your own browser, on your own device. They are not sent to the developer or to the website.','A backup file holds all your entries. You choose where it goes, and the privacy rules of that app or service then apply.','Your browser can delete the entries of a website, for example when you clear its data or do not open it for a long time.','The company that hosts the website can see technical details of a visit, such as your internet address, as with any website.','What this policy says about Android, iPhone and deleting the app describes the phone app.']]);
  if(document.getElementById('ledgerMain')){
    // The Home Screen copy never sees the start page's button, so it asks here to keep the entries when space is low.
    if(installed())navigator.storage?.persist?.().catch(()=>{});
    menu();
    const drawn=new Promise(done=>document.addEventListener('DOMContentLoaded',done,{once:true}));
    offline(performance.now()<4000).then(()=>drawn).then(()=>StockSession.ready).catch(()=>{}).then(remind);
    // The Home Screen copy can stay open for weeks.
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&looked&&Math.abs(Date.now()-looked)>day)remind()});
  }
  return {device,installed,phone,system,offline,get,put,connection};
})();
