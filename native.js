/* Phone-only behaviour. Does nothing in a computer browser.
   Android Back (button or edge swipe) acts like Cancel/Escape on the topmost open
   sheet. With nothing open it moves the app to the background instead of quitting,
   so an unfinished count held in this tab's storage is not destroyed. */
(()=>{
  const app=typeof Capacitor!=='undefined'&&Capacitor.isNativePlatform?.()?Capacitor.Plugins?.App:null;
  // Dialogs in the order they were opened; the last one is on top.
  const stack=[];
  // The second tap of a double tap must not press the bar that was under the sheet.
  let closedAt=-1e9;
  document.addEventListener('click',e=>{if(e.isTrusted&&performance.now()-closedAt<350&&e.target.closest('.tabbar,.dock')){e.preventDefault();e.stopPropagation()}},true);
  const show=HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal=function(...a){
    show.apply(this,a);
    const i=stack.indexOf(this);if(i>=0)stack.splice(i,1);
    stack.push(this);
    this.addEventListener('close',()=>{closedAt=performance.now();const j=stack.indexOf(this);if(j>=0)stack.splice(j,1)},{once:true});
  };
  // Same path as the Escape key: a cancel the page may refuse, then close.
  function back(){
    const top=[...stack].reverse().find(d=>d.open&&d.isConnected);
    if(!top){
      const menu=document.getElementById('moreMenu'),all=document.getElementById('all');
      if(menu?.open){menu.open=false;return true}
      if(all?.offsetParent){all.click();return true} // From one card back to the list.
      return false;
    }
    const event=new Event('cancel',{cancelable:true});
    if(top.dispatchEvent(event))top.close();
    return true;
  }
  window.PharmacyBack=back;
  // An iPhone keyboard covers the page instead of shrinking it (Android shrinks it). Keep the
  // open sheet between the status bar and the keyboard. The Count sheet has its own typing layout.
  const view=window.visualViewport,root=document.documentElement;
  function fit(){
    // innerHeight shrinks with the keyboard on iPhone; the root element keeps the full height.
    const typing=document.activeElement?.matches?.('input:not([type=checkbox]),select,textarea');
    const covered=!!typing&&root.clientHeight-view.height>120;
    root.classList.toggle('kbOpen',covered);
    if(!covered)return;
    root.style.setProperty('--kbTop',Math.floor(view.offsetTop)+'px');
    root.style.setProperty('--kbView',Math.floor(view.height)+'px');
    document.activeElement.scrollIntoView({block:'nearest'});
  }
  if(view)for(const event of ['resize','scroll'])view.addEventListener(event,()=>requestAnimationFrame(fit));
  if(!app)return;
  // Share and print screens, see PhonePlugin in the iPhone and Android projects.
  const phone=Capacitor.registerPlugin('Phone');
  window.PharmacyPhone={share:(name,text)=>phone.share({name,text}),print:name=>phone.print({name}),clean:()=>phone.clean()};
  // Android: the strips behind the system bars take the page colour once the splash has left.
  if(Capacitor.getPlatform()==='android'){
    const strips=()=>{if(!PharmacySplash.active)phone.background({color:PharmacyTheme.dark?'#0E1923':'#FFFFFF'}).catch(()=>{})};
    document.addEventListener('splashgone',strips);document.addEventListener('themechange',strips);strips();
  }
  app.addListener('backButton',()=>{if(!back())app.minimizeApp()});
})();
