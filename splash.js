/* Habba opening animation. Plays once when the app is opened, never on an in-app page change.
   It leaves when the entrance has finished and the app has called ready(). */
const PharmacySplash=(()=>{
  const root=document.documentElement,key='splash-seen';
  const T={entrance:1260,loader:1800,exit:240,reducedExit:200,limit:10000};
  const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  let active=false,entered=false,isReady=false;
  const art=()=>document.getElementById('splash');
  // iPhone: the page now shows the launch picture itself, so the phone's own copy can go.
  const drawn=()=>{try{window.webkit.messageHandlers.firstFrame.postMessage('')}catch{}};
  function leave(){
    if(!active)return;active=false;
    const el=art();
    root.classList.remove('splashSlow');root.classList.add('splashStill');
    try{el.popover='manual';el.showPopover();root.classList.add('splashLifted')}catch{}
    root.classList.add('splashExit');
    setTimeout(()=>{
      root.classList.remove('splash','splashPlay','splashStill','splashSlow','splashLifted','splashExit');art()?.remove();
      document.dispatchEvent(new CustomEvent('splashgone'));
    },reduced?T.reducedExit:T.exit);
  }
  const check=()=>{if(entered&&isReady)leave()};
  function play(){
    if(!active)return;
    if(!art()){requestAnimationFrame(play);return}
    drawn();root.classList.add('splashPlay');
    setTimeout(()=>{entered=true;check()},T.entrance);
  }
  function start(){
    try{active=!sessionStorage.getItem(key);sessionStorage.setItem(key,'1')}catch{}
    if(!active){drawn();return}
    root.classList.add('splash');
    // On Android the page sits between the system bars, the launch screen does not: keep one centre.
    if(window.androidBridge){
      const shift=screen.height/2-(window.screenY+innerHeight/2);
      if(Math.abs(shift)<80)root.style.setProperty('--splash-shift',shift+'px');
    }
    if(reduced){root.classList.add('splashStill');entered=true;requestAnimationFrame(()=>requestAnimationFrame(drawn))}
    else requestAnimationFrame(()=>requestAnimationFrame(play)); // The still first frame is drawn before anything moves.
    setTimeout(()=>{if(active&&!isReady)root.classList.add('splashSlow')},T.loader);
    setTimeout(leave,T.limit); // A safety net only: the app reports ready even when loading fails.
  }
  function ready(){isReady=true;root.classList.remove('splashSlow');check()}
  start();
  return {start,ready,get active(){return active}};
})();
