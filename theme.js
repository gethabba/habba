/* Appearance: System (default), Light or Dark. Runs before the page is drawn.
   The choice is a display preference only, kept on this device. */
const PharmacyTheme=(()=>{
  const key='personal-theme',choices=['system','light','dark'];
  const read=()=>{try{const v=localStorage.getItem(key);return choices.includes(v)?v:'system'}catch{return 'system'}};
  const dark=()=>document.documentElement.dataset.theme==='dark'||!document.documentElement.dataset.theme&&typeof matchMedia==='function'&&matchMedia('(prefers-color-scheme: dark)').matches;
  function apply(v){
    const root=document.documentElement;
    if(v==='system')delete root.dataset.theme;else root.dataset.theme=v;
    const meta=document.querySelector('meta[name=theme-color]');
    if(meta)meta.content=dark()?'#0E1923':'#FFFFFF';
    document.dispatchEvent(new CustomEvent('themechange'));
  }
  function set(v){if(!choices.includes(v))return;try{localStorage.setItem(key,v)}catch{}apply(v)}
  // Text size setting. Android enlarges fonts but not lengths; an iPhone web view ignores the
  // setting, so read it from the system body style (17px at the default size) and enlarge the root.
  // Icons follow through --ts (1 to 1.6).
  const iphone=typeof CSS!=='undefined'&&CSS.supports?.('font','-apple-system-body')&&typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
  function textScale(){
    const root=document.documentElement,probe=document.createElement('i');
    probe.style.cssText='position:absolute;visibility:hidden;width:1rem';root.append(probe);
    let ratio=parseFloat(getComputedStyle(root).fontSize)/(probe.getBoundingClientRect().width||16);
    if(iphone){
      probe.style.font='-apple-system-body';
      ratio=Math.min(2,Math.max(1,parseFloat(getComputedStyle(probe).fontSize)/17||1));
      root.style.fontSize=ratio>1?Math.round(ratio*1600)/100+'px':'';
    }
    probe.remove();
    root.classList.toggle('bigText',ratio>=1.5);
    root.style.setProperty('--ts',String(Math.min(1.6,Math.max(1,Math.round((ratio||1)*100)/100))));
  }
  // The size can change while the app is open. Android tells the page with 'textsize'.
  if(typeof addEventListener==='function')addEventListener('textsize',()=>requestAnimationFrame(textScale));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)textScale()});
  textScale();
  apply(read());
  if(typeof matchMedia==='function')matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',()=>{if(read()==='system')apply('system')});
  return {get choice(){return read()},set,get dark(){return dark()}};
})();
