/* Privacy policy. The same text is shown in the app and on the web page that
   scripts/store-page.mjs writes, so the two can never disagree. */
const PharmacyPrivacy=(()=>{
  const L=PharmacyLang,T=L.T,facts={email:'habbaapp@gmail.com',date:'2026-12-23'};
  const summary='Habba does not collect, send or sell any information. The developer cannot see what you enter.';
  const sections=[
    ['What Habba keeps on your phone',['Names of medicines and items, strengths and forms, amounts, batch numbers, expiry dates, references, notes, stock limits, paper marks and unfinished counts.','Your choice of language and appearance, and the pack sizes you used last.']],
    ['Patient and health information',['Habba does not ask for, collect or handle patient data or health information about any person.','Medicine names and amounts describe the stock on your shelf, not the people who take it.','Habba is for stock only. Never write names or other details of patients.']],
    ['What Habba does not do',['There is no account, no advertising and no tracking.','Habba does not use your camera, location, contacts or photos.','Habba does not send your entries to the developer or to anyone else.']],
    ['When information leaves your phone',['Your entries leave the phone if you export or print them. You choose where they go, and the privacy rules of that app or service then apply.','On Android, the last exported file stays in private storage of the app until the next export or until you erase all data.','On Android, your entries are never in an online backup. Moving to a new phone by cable or Wi-Fi can copy them to it.','On an iPhone, your own iCloud or computer backup can include your entries. Apple keeps an iCloud backup for you, and the developer cannot open it.','If you allow it in your phone settings, Apple or Google can send the developer general crash and usage reports. Habba does not add your entries to them.']],
    ['Deleting your information',['You can delete one entry, one card or all data inside the app.','Lines you mark as copied to paper are deleted from the phone 10 seconds later. The balance of each card stays.','Deleting the app deletes its entries from the phone. Files you exported and backups you made are not deleted.']],
    ['Security',['Your entries are protected by the lock on your phone. Habba has no password of its own, so keep your phone locked.']],
    ['Children',['Habba is made for adults who work with pharmacy stock. It is not meant for children.']],
    ['An independent tool',['Habba is an independent tool. It is not made, endorsed or approved by any health facility, employer, ministry or government body.']],
    ['Changes to this policy',['If this policy changes, the new text and its date are shown here.']],
    ['Contact',['Questions about privacy: {email}']]
  ];
  const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
  const shown={email:'<bdi dir="ltr">'+facts.email+'</bdi>',date:'<bdi dir="ltr">'+facts.date+'</bdi>'};
  const say=s=>esc(T(s)).replace(/\{(\w+)\}/g,(_,k)=>shown[k]);
  const body=()=>'<p class="policyLead">'+say(summary)+'</p>'+sections.map(([title,lines])=>'<h3>'+say(title)+'</h3>'+lines.map(s=>'<p>'+say(s)+'</p>').join('')).join('')+'<p class="policyDate">'+say('Last updated: {date}')+'</p>';
  let sheet;
  function open(){
    if(!sheet){
      sheet=document.createElement('dialog');sheet.id='policy';sheet.setAttribute('aria-labelledby','policyTitle');
      sheet.innerHTML='<div class="editHead"><h2 id="policyTitle" tabindex="-1">'+T('Privacy policy')+'</h2><button type="button" class="iconBtn" id="policyClose" aria-label="'+T('Close')+'"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button></div><div class="policyBody">'+body()+'</div>';
      document.body.append(sheet);
      sheet.querySelector('#policyClose').onclick=()=>sheet.close();
    }
    if(sheet.open)return;
    sheet.showModal();sheet.scrollTop=0;sheet.querySelector('h2').focus({preventScroll:true});
  }
  return {open,body,summary,sections,facts};
})();

/* Terms and conditions of use. Accepted once on each phone, before Habba is used; asked again
   whenever the text changes (change the version). Readable at any time from the menu. */
const PharmacyTerms=(()=>{
  const L=PharmacyLang,T=L.T,version='2026-12-23',key='personal-terms';
  const intro='Habba is a supplementary working tool designed to assist pharmacists in performing stock counts, calculating stock balances and facilitating routine stock reconciliation.';
  const scope='Habba is not a healthcare or medical application. It gives no medical advice, and it does not collect, store or process any patient data or health information.';
  const independent='Habba is an independent tool. It is not made, endorsed or approved by any health facility, employer, ministry or government body.';
  const points=[
    ['Regulatory compliance','The use of Habba does not replace or supersede any government or local policies, procedures or regulatory requirements governing pharmaceutical stock management and documentation.'],
    ['Official documentation','All transactions must be documented in the designated official stock registers in accordance with applicable government and local policies and procedures.'],
    ['Data privacy and confidentiality','No entered data are transmitted, shared with third parties or maintained by the application developer. Entries are stored temporarily on the user’s device.'],
    ['Data retention','Individual entries are automatically deleted 10 seconds after being marked as transferred to the official stock register. Only the calculated stock balance remains on the device.'],
    ['Data accuracy','Pharmacists remain responsible for verifying all entries and reconciling calculated balances against physical stock and official records.'],
    ['Data security','Users are responsible for securing their devices against unauthorised access. Locally stored information may be permanently lost if the device or application data are lost, damaged or erased.'],
    ['Professional accountability','Habba is provided solely as an operational aid, without warranty. To the extent permitted by law, the developer assumes no liability for inaccurate entries, data loss or decisions arising from its use.']
  ];
  const agree='I acknowledge that I have read and understood the above conditions and agree to use this tool in accordance with applicable government and local policies and procedures.';
  const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
  const body=()=>'<h3>'+esc(T('Purpose and Scope'))+'</h3><p>'+esc(T(intro))+'</p><p class="termsScope">'+esc(T(scope))+'</p><p class="termsScope">'+esc(T(independent))+'</p><ul class="termsList">'+points.map(([k,v])=>'<li><b>'+esc(T(k))+':</b> '+esc(T(v))+'</li>').join('')+'</ul>';
  const accepted=()=>{try{return localStorage.getItem(key)===version}catch{return false}};
  let sheet,waiting=null;
  function build(){
    sheet=document.createElement('dialog');sheet.id='terms';sheet.setAttribute('aria-labelledby','termsTitle');
    sheet.innerHTML='<div class="editHead"><h2 id="termsTitle" tabindex="-1">'+esc(T('Terms and Conditions of Use'))+'</h2>'+
      '<button type="button" class="textBtn" id="termsLang" lang="'+(L.ar?'en':'ar')+'">'+(L.ar?'English':'العربية')+'</button>'+
      '<button type="button" class="iconBtn" id="termsClose" aria-label="'+esc(T('Close'))+'"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button></div>'+
      '<div class="policyBody">'+body()+'</div>'+
      '<div class="termsAgree"><label id="termsSure"><input type="checkbox" id="termsOk"><span>'+esc(T(agree))+'</span></label>'+
      '<button type="button" class="primary" id="termsAccept" disabled>'+esc(T('Accept'))+'</button></div>';
    document.body.append(sheet);
    const $=id=>sheet.querySelector('#'+id);
    $('termsOk').onchange=()=>{$('termsAccept').disabled=!$('termsOk').checked};
    $('termsAccept').onclick=()=>{try{localStorage.setItem(key,version)}catch{}const done=waiting;waiting=null;sheet.close();done?.(true)};
    $('termsClose').onclick=()=>sheet.close();
    // The language can be changed before accepting. The page is drawn again, and the terms come back.
    $('termsLang').onclick=()=>L.set(L.ar?'en':'ar');
    sheet.oncancel=e=>{if(waiting)e.preventDefault()};
    sheet.addEventListener('close',()=>{const done=waiting;waiting=null;done?.(false)});
  }
  function show(required){
    if(!sheet)build();
    sheet.classList.toggle('isRequired',required);
    sheet.querySelector('#termsClose').hidden=required;
    sheet.querySelector('#termsLang').hidden=!required;
    sheet.querySelector('.termsAgree').hidden=!required;
    sheet.querySelector('#termsOk').checked=false;sheet.querySelector('#termsAccept').disabled=true;
    if(!sheet.open)sheet.showModal();
    sheet.querySelector('.policyBody').scrollTop=0;sheet.querySelector('h2').focus({preventScroll:true});
  }
  // Read only, from the menu.
  function open(){if(!waiting)show(false)}
  // Resolves true once accepted. Until then Habba cannot be used: the sheet cannot be closed.
  function gate(){
    if(accepted())return Promise.resolve(true);
    if(waiting)return new Promise(res=>{const before=waiting;waiting=ok=>{before(ok);res(ok)}});
    return new Promise(res=>{waiting=res;show(true)});
  }
  return {open,gate,accepted,version,points,intro,scope,independent,agree};
})();
