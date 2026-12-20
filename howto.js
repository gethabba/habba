/* Picture guide: how to put Habba on the Home Screen. Opened by the logo, the menu and the start page. It uses the look of the first-time tour.
   Button names are shown as the phone shows them, in the phone's own language. */
const HabbaHowto=(()=>{
  const T=PharmacyLang.T,L=PharmacyLang,phoneAr=/^ar/i.test(navigator.language||'');
  const labels={share:['Share','مشاركة'],more:['View More','عرض المزيد'],home:['Add to Home Screen','إضافة إلى الصفحة الرئيسية'],add:['Add','إضافة'],
    droid:['Add to Home screen','الإضافة إلى الشاشة الرئيسية'],install:['Install','تثبيت'],shortcut:['Create shortcut','إنشاء اختصار'],ask:['Install app','تثبيت التطبيق']};
  const name=k=>labels[k][phoneAr?1:0];
  // Safari has three layouts. Top and Bottom show Share in the bar, so that comes first. Compact hides it behind the button beside the address.
  const steps={
    iphone:[
      ['tools','Tap Share','Open this page in Safari. {share} is in the middle of the bar at the bottom of the screen.'],
      ['bar','If you do not see Share at the bottom','Tap the button beside the address, then choose {share}. On some iPhones that button has three dots. If you already tapped {share}, go to the next picture.'],
      ['sheet','Add it to the Home Screen','Choose {home}. If you do not see it, tap {more} first, or scroll down.'],
      ['confirm','Tap Add at the top','Leave the switch on, then tap {add}.'],
      ['iphoneHome','Open Habba from its new icon','Always use this icon. The first time, keep Habba open with internet for about ten seconds. After that it works without internet.']],
    android:[
      ['dots','Tap the three dots','Open this page in Chrome. The dots are beside the address, at the top of the screen. On some phones they are at the bottom.'],
      ['list','Add it to the Home screen','Choose {droid}. On some phones it is called {ask}.'],
      ['install','Tap Install','Tap {install} in every box that opens. Do not choose {shortcut}.'],
      ['androidHome','Open Habba from its new icon','Always use this icon. The first time, keep Habba open with internet for about ten seconds. After that it works without internet.']]};
  const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
  const bold=Object.fromEntries(Object.keys(labels).map(k=>[k,'<b><bdi>'+esc(name(k))+'</bdi></b>']));
  const draw={page:'<path d="M5 7h14M5 12h14M5 17h9"/>',back:'<path d="M15 5l-7 7 7 7"/>',tabs:'<rect x="4" y="8" width="12" height="12" rx="3"/><path d="M8 8V7a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-1"/>',
    share:'<path d="M12 15V3M8 7l4-4 4 4M7 11H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1"/>',add:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>',down:'<path d="M6 9l6 6 6-6"/>',
    x:'<path d="M6 6l12 12M18 6L6 18"/>',dots:'<path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="4"/>',reload:'<path d="M19 12a7 7 0 1 1-2-5M17 3v4h-4"/>',book:'<path d="M12 7v12M12 7c-2-2-5-2-8-1v12c3-1 6-1 8 1 2-2 5-2 8-1V6c-3-1-6-1-8 1z"/>',house:'<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',plus:'<path d="M12 5v14M5 12h14"/>',one:'<rect x="5" y="5" width="14" height="14" rx="2.5"/><path d="M11 10l1.5-1v6"/>',phone:'<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M12 8v6M9 11h6"/>'};
  const icon=n=>'<svg class="i" viewBox="0 0 24 24">'+draw[n]+'</svg>',host=()=>'<bdi>'+esc(location.host)+'</bdi>',line=w=>'<i class="hoLine" style="width:'+w+'%"></i>',row=(i,text,hit)=>'<div class="hoRow'+(hit?' hit':'')+'">'+icon(i)+'<span>'+esc(text)+'</span></div>',blank=w=>'<div class="hoRow"><i class="hoDot"></i>'+line(w)+'</div>';
  const lines=line(62)+line(90)+line(78),home=(src,round)=>'<div class="hoHome">'+'<i></i>'.repeat(5)+'<span class="hit'+(round?' round':'')+'"><img src="'+src+'" alt=""><small>Habba</small></span></div>';
  const art={
    tools:()=>'<div class="hoBar"><span class="hoPill">'+icon('page')+host()+icon('reload')+'</span></div>'+lines+'<div class="hoBar"><span class="hoPill hoTools"><b class="hoBack">'+icon('back')+'</b><b class="hoNext hoBack">'+icon('back')+'</b><b class="hit">'+icon('share')+'</b><b>'+icon('book')+'</b><b>'+icon('tabs')+'</b></span></div>',
    bar:()=>'<div class="hoCard hoMenu">'+row('share',name('share'),true)+blank(52)+'</div><div class="hoBar"><span class="hoRound hoBack">'+icon('back')+'</span><span class="hoPill"><b class="hit">'+icon('page')+'</b>'+host()+'</span><span class="hoRound">'+icon('tabs')+'</span></div>',
    sheet:()=>'<div class="hoApps"><i></i><i></i><i></i><span>'+icon('down')+'<small>'+esc(name('more'))+'</small></span></div><div class="hoCard">'+blank(46)+row('add',name('home'),true)+'</div>',
    confirm:()=>'<div class="hoTop"><span class="hoRound">'+icon('x')+'</span><span class="hoGo hit">'+esc(name('add'))+'</span></div><div class="hoCard"><div class="hoRow"><img src="icon-192.png" alt=""><span>Habba</span></div><div class="hoRow">'+line(48)+'<em class="hoSwitch"></em></div></div>',
    iphoneHome:()=>home('icon-192.png'),
    dots:()=>'<div class="hoBar hoChrome">'+icon('house')+'<span class="hoPill">'+host()+'</span>'+icon('plus')+icon('one')+'<b class="hoRound hit">'+icon('dots')+'</b></div>'+lines,
    list:()=>'<div class="hoCard">'+blank(44)+blank(58)+row('phone',name('droid'),true)+blank(36)+'</div>',
    install:()=>'<div class="hoCard hoAsk"><strong>'+esc(name('droid'))+'</strong>'+[['install',true],['shortcut',false]].map(([k,hit])=>'<div class="hoRow'+(hit?' hit':'')+'"><img src="icon-round-512.png" alt=""><span>'+esc(name(k))+'</span></div>').join('')+'</div>',
    androidHome:()=>home('icon-round-512.png',true)
  };
  let box,kind='iphone',at=0,move=false;
  function show(){
    const list=steps[kind],[pic,title,text]=list[at],last=at===list.length-1;
    box.innerHTML='<div class="tourTop"><span>'+T('{n} of {m}',{n:at+1,m:list.length})+'</span><button type="button" data-go="close">'+T('Close')+'</button></div>'+
      '<div class="tourBar" aria-hidden="true"><i style="transform:scaleX('+(at+1)/list.length+')"></i></div>'+
      '<div class="seg hoKind" role="group" aria-label="'+T('Phone')+'">'+[['iphone','iPhone'],['android','Android']].map(([k,t])=>'<button type="button" data-kind="'+k+'" aria-pressed="'+(k===kind)+'">'+T(t)+'</button>').join('')+'</div>'+
      '<div class="tourBody"><div class="tourArt hoArt" dir="'+(phoneAr?'rtl':'ltr')+'" aria-hidden="true">'+art[pic]()+'</div><h2 id="howtoTitle" tabindex="-1">'+T(title)+'</h2><p>'+T(text,bold)+'</p>'+(move&&kind==='iphone'&&!at?'<p class="webWarn">'+T('Already have entries in this browser? Make a backup first, then restore it in the Home Screen copy.')+'</p>':'')+'</div>'+
      '<div class="tourActions">'+(at?'<button type="button" class="outline" data-go="back">'+T('Back')+'</button>':'')+'<button type="button" class="primary" data-go="'+(last?'close':'next')+'">'+T(last?'Done':'Next')+'</button></div>';
    box.scrollTop=0;
  }
  const title=()=>box.querySelector('h2').focus({preventScroll:true});
  function open(system,hasEntries=false){
    move=hasEntries;
    if(!box){
      box=document.createElement('dialog');box.id='howto';box.setAttribute('aria-labelledby','howtoTitle');document.body.append(box);
      box.addEventListener('click',e=>{
        const b=e.target.closest('button');if(!b)return;
        if(b.dataset.kind){kind=b.dataset.kind;at=0;show();box.querySelector('[data-kind='+kind+']').focus({preventScroll:true});return}
        if(b.dataset.go==='close'){box.close();return}
        at+=b.dataset.go==='next'?1:-1;show();title();
      });
    }
    kind=system==='android'?'android':'iphone';at=0;show();box.showModal();title();
  }
  // The logo opens the guide.
  function logo(el,work){
    const b=document.createElement('button');b.type='button';b.className=el.className+' howtoLogo';b.setAttribute('aria-label',T('Add to Home Screen'));b.append(...el.childNodes);
    b.onclick=work;el.replaceWith(b);
  }
  return {open,logo,steps,labels};
})();
