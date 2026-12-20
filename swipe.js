/* Swipe a ledger line left to uncover Delete. A long swipe asks at once. Nothing is deleted
   here: ask(line) opens the confirmation. In Arabic the line may also be swiped right, the
   usual direction there. Every line has the same choice as a button, so a swipe is never needed. */
const PharmacySwipe=(box,{label,icon,ask})=>{
  const width=92;
  let line=null,x0=0,y0=0,dx=0,from=0,id=null,moving=false,open=null,swallow=false;
  const face=el=>el.lastElementChild;
  const rtl=()=>document.documentElement.dir==='rtl';
  const put=(el,x)=>{face(el).style.transform=x?'translateX('+x+'px)':'';el.classList.toggle('toRight',x>0)};
  function close(el=open){
    if(!el)return;
    if(open===el)open=null;
    put(el,0);el.classList.remove('isOpen');
    setTimeout(()=>{if(open!==el&&line!==el)el.querySelector('.swipeDel')?.remove()},220);
  }
  function uncover(el){
    if(el.querySelector('.swipeDel'))return;
    const b=document.createElement('button');
    b.type='button';b.className='swipeDel';b.tabIndex=-1;b.setAttribute('aria-hidden','true');
    b.innerHTML=icon+'<span></span>';b.lastElementChild.textContent=label;
    b.onclick=e=>{e.stopPropagation();close(el);ask(el)};
    el.prepend(b);
  }
  box.addEventListener('pointerdown',e=>{
    swallow=false;
    if(open&&!open.isConnected)open=null; // The list was drawn again while a line was open.
    if(!e.isPrimary||e.button)return;
    const el=e.target.closest('.swipe');
    if(open&&open!==el){close();swallow=true}
    if(!el||e.target.closest('.swipeDel'))return;
    line=el;id=e.pointerId;x0=e.clientX;y0=e.clientY;from=open===el?(el.classList.contains('toRight')?width:-width):0;dx=from;moving=false;
  });
  box.addEventListener('pointermove',e=>{
    if(!line||e.pointerId!==id)return;
    const x=e.clientX-x0,y=e.clientY-y0;
    if(!moving){
      if(Math.abs(y)>10&&Math.abs(y)>=Math.abs(x)){line=null;return}
      if(Math.abs(x)<10||Math.abs(x)<Math.abs(y)*1.3)return;
      moving=true;uncover(line);line.classList.add('isMoving');
      try{box.setPointerCapture(id)}catch{}
    }
    dx=Math.min(from+x,rtl()||from>0?Infinity:0);
    if(Math.abs(dx)>width)dx=Math.sign(dx)*(width+(Math.abs(dx)-width)*.7);
    put(line,dx);
  });
  const end=cancelled=>e=>{
    if(!line||e.pointerId!==id)return;
    const el=line,far=Math.abs(dx),was=moving;line=null;moving=false;
    if(!was){if(open===el){close(el);swallow=true}return}
    swallow=true;el.classList.remove('isMoving');
    if(!cancelled&&far>el.clientWidth*.55){close(el);ask(el)}
    else if(!cancelled&&far>width*.5){open=el;el.classList.add('isOpen');put(el,Math.sign(dx)*width)}
    else close(el);
  };
  box.addEventListener('pointerup',end(false));box.addEventListener('pointercancel',end(true));
  // The tap that ends a swipe, or closes an open line, does nothing else.
  box.addEventListener('click',e=>{if(swallow&&!e.target.closest('.swipeDel')){e.stopPropagation();e.preventDefault()}swallow=false},true);
  addEventListener('scroll',()=>{if(!moving)close()},{passive:true});
  return {close};
};
