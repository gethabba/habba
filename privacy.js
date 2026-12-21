/* Privacy policy. The same text is shown in the app and on the web page that
   scripts/store-page.mjs writes, so the two can never disagree. */
const PharmacyPrivacy=(()=>{
  const L=PharmacyLang,T=L.T,facts={email:'habbaapp@gmail.com',date:'2026-12-21'};
  const summary='Habba does not collect, send or sell any information. The developer cannot see what you enter.';
  const sections=[
    ['What Habba keeps on your phone',['Names of medicines and items, strengths and forms, amounts, batch numbers, expiry dates, references, notes, stock limits, paper marks and unfinished counts.','Your choice of language and appearance, and the pack sizes you used last.']],
    ['Patient and health information',['Habba does not ask for, collect or handle patient data or health information about any person.','Medicine names and amounts describe the stock on your shelf, not the people who take it.','Habba is for stock only. Never write names or other details of patients.']],
    ['What Habba does not do',['There is no account, no advertising and no tracking.','Habba does not use your camera, location, contacts or photos.','Habba does not send your entries to the developer or to anyone else.']],
    ['When information leaves your phone',['Your entries leave the phone if you export or print them. You choose where they go, and the privacy rules of that app or service then apply.','On Android, the last exported file stays in private storage of the app until the next export or until you erase all data.','On Android, your entries are never in an online backup. Moving to a new phone by cable or Wi-Fi can copy them to it.','On an iPhone, your own iCloud or computer backup can include your entries. Apple keeps an iCloud backup for you, and the developer cannot open it.','If you allow it in your phone settings, Apple or Google can send the developer general crash and usage reports. Habba does not add your entries to them.']],
    ['Deleting your information',['You can delete one entry, one card or all data inside the app.','Lines you mark as copied to paper are deleted from the phone 10 seconds later. The balance of each card stays.','Deleting the app deletes its entries from the phone. Files you exported and backups you made are not deleted.']],
    ['Your responsibility',['Habba is a working aid, not the official stock register. The paper register, and every record the law or your regulator requires, remain your responsibility.','They can be lost for good: if the phone is lost, stolen, broken or reset, if Habba is deleted, or if its data is erased. Keep your own copy if you need one.','Check every number before you save it. A balance is only as accurate as the entries behind it, so check it against the shelf and the paper register.','Habba is provided as it is, without any guarantee. As far as the law allows, the developer is not responsible for lost or wrong entries, or for decisions based on them.']],
    ['Security',['Your entries are protected by the lock on your phone. Habba has no password of its own, so keep your phone locked.']],
    ['Children',['Habba is made for adults who work with pharmacy stock. It is not meant for children.']],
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
