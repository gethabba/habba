/* Start page. From the Home Screen, or after the first visit, it goes straight to the calculator. */
(async()=>{
  const T=PharmacyLang.T,$=id=>document.getElementById(id),W=HabbaWeb,asked=location.search==='?install',used=W.get('used');
  await W.offline(true);
  const go=()=>location.replace('ledger.html#stock');
  if(!asked&&(W.installed()||used)){go();return}
  document.body.hidden=false;
  $({iphone:'onIphone',android:'onAndroid'}[W.system]||'onComputer').hidden=false;
  for(const b of document.querySelectorAll('[data-howto]'))b.onclick=()=>HabbaHowto.open(W.system,W.system==='iphone'&&!!used);
  HabbaHowto.logo(document.querySelector('.frontLogo'),()=>HabbaHowto.open(W.system,W.system==='iphone'&&!!used));
  $('moveNote').hidden=!(used&&W.system==='iphone');
  $('webPrivacy').onclick=()=>PharmacyPrivacy.open();
  $('webTerms').onclick=()=>PharmacyTerms.open();
  $('webContact').onclick=()=>PharmacyContact.open();
  for(const b of document.querySelectorAll('[data-lang-choice]')){
    b.setAttribute('aria-pressed',String((b.dataset.langChoice==='ar')===PharmacyLang.ar));
    b.onclick=()=>PharmacyLang.set(b.dataset.langChoice);
  }
  const open=$('openHabba');open.className=W.system==='computer'?'primary':'outline';open.disabled=false;
  open.onclick=async()=>{
    open.disabled=true;$('startStatus').textContent=T('Getting ready…');
    navigator.storage?.persist?.().catch(()=>{}); // Asks the browser to keep the entries when space is low.
    try{await W.connection();W.put('used',1);go()}
    catch{open.disabled=false;$('startStatus').textContent=T('This browser does not allow Habba to save. Leave private browsing, or use another browser.')}
  };
})();
