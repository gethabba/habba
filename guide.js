/* First-time tutorial and user guide. The text is plain sentences; a word in {braces} is a
   button or screen name, taken from the app's own wording so the two can never disagree. */
const PharmacyGuide=(()=>{
  const L=PharmacyLang,T=L.T,key='personal-tour';
  const labels={count:'Count',ledger:'Ledger',paper:'Paper',cartons:'Cartons',shelf:'Shelf',boxesOnly:'Boxes',packed:'How is it packed?',all:'All layers',open:'Open pack',apply:'Apply',apart:'Separate layers',
    add:'Add section',resume:'Resume count',review:'Review',physical:'Physical count',received:'Received',one:'No, only part',create:'New entry',opening:'Opening balance',issued:'Used',
    receive:'Receive',cards:'Stock cards',history:'History',reverse:'Reverse',limits:'Set limits',copied:'Copied to paper',csv:'Export CSV',print:'Print logsheet',
    remove:'Delete',card:'Delete card',used:'Used',next:'Count next',opened:'An opened box',looseBoxes:'Loose boxes',erase:'Erase all data',system:'System',guide:'User guide',own:'Own item',pieces:'Pieces',boxes:'Boxes'};
  // Steps of the tutorial: picture, title, text, and two choices on the saving step.
  const steps=[
    ['welcome','Welcome to Habba','Count your stock, keep a running balance, and see what still has to be copied to paper. This takes about a minute.'],
    ['sum','The total is worked out for you','In {packed}, choose {cartons}, {boxesOnly} or {shelf}, and type the numbers. The total appears by itself. Tap the top row to say what you are counting.'],
    ['map','Mark the gaps on a shelf','In {shelf}, tap the row with the small map and touch each empty space. For an opened pack, tap the strips that were taken out.'],
    ['save','Say what you counted','The balance is what Habba says you have. A count is what is on the shelf. Tap {review}, then choose one of these.'],
    ['end','Find it again, copy it to paper','{ledger} keeps every entry and its balance. {paper} lists the entries you have not copied yet. Do not rely on Habba alone: a phone can lose its data, so write every count on paper too. Never write patient details.']
  ];
  // Lessons. A lesson may carry pictures, one per line (the fifth item); an empty name means no picture.
  const topics=[
    ['first','i-count','Your first count, from shelf to paper',['Open {count}. Choose what you are counting, then how it is packed: {cartons}, {boxesOnly} or {shelf}.','Type the numbers. The total is worked out for you.','On a shelf, tap each empty space. For an opened pack, tap the strips that were taken out.','Tap {review} and choose {physical} if you counted everything. The balance becomes that number.','If the count differs from the balance, Habba shows the difference. Choose a reason when it is large.','Write the line in your paper register, then tap {copied} in {paper}.','After you save, {next} takes you to the next medicine.'],['tiles','sum','map','save','compare','paperLine','']],
    ['safe','i-page','Do not rely on Habba alone',['Write every count and every balance in your paper register, on the same day. Habba helps you count. It does not replace the paper.','A phone or a browser can break, get lost or lose its data. Your entries here can then be gone for good. Back up often from the menu, and keep the file away from this phone.','If Habba and the paper do not agree, count the shelf again before you change anything.']],
    ['cartons','i-grid','Cartons, boxes and shelves',['Open {count}. Tap the top row to enter the name and strength, and choose tablets, capsules, patches or another kind from the menu.','In {packed}, choose {cartons}. Enter the shipping cartons, the boxes in each carton and the number in each box. With no cartons, choose {boxesOnly}. Tubes and other single items are counted one by one: the carton holds them directly.','Use the number of tablets on the pack, not the strength in mg. Count creams by the tube and eye drops by the bottle.','For a box of tablets or capsules that was opened, tap {opened} and tap the strips that were taken out. It replaces one of the boxes you typed.','Tap {looseBoxes} for full boxes that are outside the cartons.','The name and strength are only needed when you save.','In {packed}, choose {shelf}. Enter the rows, the columns and the number in each box.','Layers are packs stacked on top of each other. Leave 1 if nothing is stacked.','If some packs are missing or opened, tap the row with the small map.','Tap a space to mark it missing. Tap a row or column number to mark the whole line.','If packs are stacked, choose the layer first. {all} marks the same space in every layer.','For an opened pack, choose {open}, tap the pack, then tap the strips that were taken out. If it has no strips, enter the number left. Do not add it again as loose stock.','Tap {apply} to use your changes. The 3D view is only for looking.','In the 3D view, {apart} shows every pack on every layer. With many layers, drag up or down.']],
    ['sections','i-plus','Count in more than one place',['Tap {add} for a second shelf, or for another pack size of the same medicine. The sections are added together.','Use the arrows to move between sections, or tap the middle to see them all.','If you stop halfway, your count is kept. Choose {resume} next time.']],
    ['own','i-box','Gloves, disposables and other items',['Open {count}, tap the top row and choose {own} in the menu.','Type any name, such as gloves or syringes. The size is optional.','Choose {pieces} to count every piece, or {boxes} to count whole boxes only.','Pieces and boxes have separate cards and are never added together. Count each item the same way every time.','Next time, tap it under Your items instead of typing it again.','In {ledger}, {create} and {receive} also have {own}.']],
    ['sums','i-calc','Calculator',['Tap the calculator button beside the Habba logo, or at the top of {count}, for an ordinary calculator.','It is for quick sums only. It never changes your count or your ledger, and nothing you type in it is saved.']],
    ['save','i-check','Save a count, a delivery or stock used',['Tap {review} when the total is right.','Choose {physical} if you counted everything you have. The balance becomes that number, and any difference is noted.','Choose {received} for a new delivery. It is added to the balance.','A count started from a stock card is already a count of that card. If it differs from the ledger by a tenth or more, choose a reason before you save.','If you counted only part of the stock, choose {one}. Nothing is saved until you finish the rest.','Check the medicine, strength and pack size before you save. You can add the batch, expiry date and reference.','In {ledger}, tap {create} and choose the transaction type.','To start, count the shelf: the first count of a medicine becomes its balance. {opening} is for a balance you take from the paper register instead.','{issued} is stock that left. It is taken off the balance.','{receive} and {used} are the quick ways to enter a delivery or stock that left.','Each medicine, strength and form has its own card. Write the strength the same way every time.']],
    ['find','i-search','Find a balance or an entry',['{cards} shows every balance. Tap a card to open its page, with its entries.','On a card, {count} at the bottom counts that medicine. After you save, {next} takes you to the next one.','{history} shows all entries, newest first. Use the search box to find a medicine.']],
    ['fix','i-reversal','Correct or delete an entry',['A saved entry cannot be edited, but you can reverse it or delete it.','In {history}, tap {reverse} on the wrong entry and write a reason. Its effect on the balance is cancelled.','Then enter the right one. Both stay in the history.','In {cards} or {history}, swipe a line to the left and tap {remove}.','Without swiping: open a card and tap {card}, or tap {remove} under an entry.','The later balances on the card are worked out again. An entry cannot be deleted while later entries still need its stock.','If you already copied it to paper, correct the paper register too.','To start from nothing, open the menu at the top of {ledger} and choose {erase}. Export a copy first if you may need it.','Nothing can bring deleted entries back.']],
    ['alerts','i-bell','Low stock and expiry dates',['Open a card and tap {limits}. Enter the minimum and the level for ordering again.','Count these limits in tablets, pens or tubes, not in cartons.','{ledger} shows the medicines that are low and the batches that expire soon.','Expiry dates come from the deliveries and opening balances you entered. Always check the shelf too.']],
    ['paper','i-page','Copy to paper',['Every saved entry waits in {paper} until you write it in your paper register.','After writing it, tap {copied}. 10 seconds later the line is deleted from this phone. The balance stays.','Lines of one medicine are copied oldest first. An entry and its reversal are deleted together, once both are copied.','If you marked one by mistake, tap Undo straight away. After 10 seconds the line cannot be brought back.']],
    ['data','i-list','Your data and settings',['Entries are kept on this phone only. Nothing is sent unless you export it. The backup that your phone makes by itself can include them.','Clearing the data of this website, or removing Habba from the Home Screen, deletes your entries. Back up often from the menu, and keep your paper register up to date.','Never write patient details.','Open the menu at the top of {ledger}.','{csv} makes a file for Excel or Numbers. You choose where to save or send it.','{print} opens the print screen of your phone.','Both use the entries on screen. Open one medicine first if you only want that one.','This export cannot be loaded back. To keep or move your entries, choose Back up in the menu.','Open the menu at the top of {ledger} to choose English or Arabic, and light or dark.','{system} follows your phone.','Changing the language never changes your entries.']],
    ['words','i-help','What the words mean',['Balance: what Habba says you have of a medicine.','Count: what you find on the shelf. A full count sets the balance.','Difference: the count minus the balance. A minus means stock is short.','Stock card: one medicine, strength and form, with its balance and its entries.','Entry: one saved line, such as a count, a delivery or stock used.','{received}: a delivery. It is added to the balance.','{issued}: stock that left. It is taken off the balance.','Reversal: an entry that cancels a wrong one. Both stay in the history.','Opened box: a box with strips taken out. Tap the strips that are gone.','Section: one place where the medicine is kept. Sections are added together.','{paper}: the lines you still have to write in your paper register, which is the official record.']]
  ];
  // Lessons that were merged keep their old names, so an old link still opens the right one.
  const alias={shelf:'cartons',gaps:'cartons',entries:'save',delete:'fix',export:'data',look:'data'};
  const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
  const bold=Object.fromEntries(Object.entries(labels).map(([k,v])=>[k,'<b>'+esc(T(v))+'</b>']));
  const say=s=>T(s,bold);
  const icon=n=>'<svg class="i" aria-hidden="true"><use href="#'+n+'"/></svg>';
  const box=(n,label)=>'<span><b dir="ltr">'+n+'</b><small>'+T(label)+'</small></span>';
  const art={
    welcome:()=>'<div class="artFlow">'+[['i-capsule','Count'],['i-list','Ledger'],['i-page','Paper']].map(([i,t])=>'<span>'+icon(i)+'<small>'+T(t)+'</small></span>').join('')+'</div>',
    sum:()=>'<div class="artSum">'+box(4,'Shipping cartons')+box(6,'Packs per carton')+box(20,'Tablets')+'</div><p class="artTotal">480 '+(L.ar?L.noun('tablet',480):'tablets')+'</p>',
    map:()=>'<div class="artMap" dir="ltr">'+Array.from({length:15},(_,i)=>i===3||i===4?'<i class="gone">×</i>':i===7?'<i class="part">14</i>':'<i></i>').join('')+'</div>',
    save:()=>'<div class="artSave"><div>'+icon('i-count')+'<span><b>'+T('Physical count')+'</b><small>'+T('The balance becomes the number you counted.')+'</small></span><em>'+L.change('120','96')+'</em></div><div>'+icon('i-in')+'<span><b>'+T('Received')+'</b><small>'+T('The delivery is added to the balance.')+'</small></span><em>'+L.change('120','170')+'</em></div></div>',
    tiles:()=>'<div class="artFlow">'+[['i-box','Cartons'],['i-grid','Shelf'],['i-count','One by one']].map(([i,t])=>'<span>'+icon(i)+'<small>'+T(t)+'</small></span>').join('')+'</div>',
    compare:()=>'<div class="artBars"><div><small>'+T('Balance')+'</small><i style="width:100%"></i><b dir="ltr">120</b></div><div><small>'+T('Counted')+'</small><i class="less" style="width:80%"></i><b dir="ltr">96</b></div><p><b dir="ltr">−24</b> '+T('Difference')+'</p></div>',
    paperLine:()=>'<div class="artSave"><div>'+icon('i-page')+'<span><b dir="ltr">#12</b><small>'+T('Physical count')+'</small></span><em dir="ltr">96</em></div><div class="artDone">'+icon('i-check')+'<span><b>'+T('Copied to paper')+'</b></span></div></div>',
    end:()=>'<div class="artFlow"><span>'+icon('i-list')+'<small>'+T('Ledger')+'</small></span><span class="artCheck">'+icon('i-page')+'<small>'+T('Paper')+'</small></span></div>'
  };
  const seen=()=>{try{return !!localStorage.getItem(key)}catch{return true}};
  const remember=()=>{try{localStorage.setItem(key,'1')}catch{}};
  let tour,guide,at=0,first=false;

  function drawTour(){
    const [name,title,text]=steps[at],last=at===steps.length-1;
    tour.innerHTML='<div class="tourTop"><span>'+T('{n} of {m}',{n:at+1,m:steps.length})+'</span>'+
      (first&&!at?'<button type="button" id="tourLang" lang="'+(L.ar?'en':'ar')+'">'+(L.ar?'English':'العربية')+'</button>':'')+
      (last?'':'<button type="button" id="tourSkip">'+T(first?'Skip':'Close')+'</button>')+'</div>'+
      '<div class="tourBar" aria-hidden="true"><i style="transform:scaleX('+(at+1)/steps.length+')"></i></div>'+
      '<div class="tourBody"><div class="tourArt"'+(name==='save'?'':' aria-hidden="true"')+'>'+art[name]()+'</div><h2 id="tourTitle" tabindex="-1">'+T(title)+'</h2><p>'+say(text)+'</p>'+
      (last?'<p class="tourMore">'+say('To read more, open the menu in {ledger} and choose {guide}.')+'</p>':'')+'</div>'+
      '<div class="tourActions">'+(at?'<button type="button" class="outline" id="tourBack">'+T('Back')+'</button>':'')+'<button type="button" class="primary" id="tourNext">'+T(last?(first?'Start counting':'Done'):'Next')+'</button></div>';
    tour.scrollTop=0;tour.querySelector('h2').focus({preventScroll:true});
  }
  function showTour(isFirst=false){
    if(!tour){
      tour=document.createElement('dialog');tour.id='tour';tour.setAttribute('aria-labelledby','tourTitle');document.body.append(tour);
      tour.addEventListener('click',e=>{
        const b=e.target.closest('button');if(!b)return;
        if(b.id==='tourLang'){L.set(L.ar?'en':'ar');return} // Not marked as seen: it starts again in the new language.
        if(b.id==='tourBack'){at--;drawTour();return}
        if(b.id==='tourNext'&&at<steps.length-1){at++;drawTour();return}
        remember();tour.close(); // Before closing: the close event comes later, and the app may be gone by then.
      });
      // Escape and Android Back go one step back, and leave from the first step.
      tour.addEventListener('cancel',e=>{if(at){e.preventDefault();at--;drawTour()}});
      tour.addEventListener('close',remember);
    }
    if(tour.open)return;
    at=0;first=isFirst;drawTour();tour.showModal();tour.querySelector('h2').focus({preventScroll:true});
  }
  function open(topic){
    if(!guide){
      guide=document.createElement('dialog');guide.id='guide';guide.setAttribute('aria-labelledby','guideTitle');
      guide.innerHTML='<div class="editHead"><h2 id="guideTitle" tabindex="-1">'+T('User guide')+'</h2><button type="button" class="iconBtn" id="guideClose" aria-label="'+T('Close')+'">'+icon('i-x')+'</button></div><div class="guideBody">'+
        topics.map(([id,i,title,lines,pics])=>'<details name="guide" data-topic="'+id+'"><summary>'+icon(i)+'<span>'+T(title)+'</span>'+icon('i-chev-d')+'</summary><ul'+(pics?' class="guideSteps"':'')+'>'+lines.map((s,n)=>'<li>'+(pics?.[n]?'<div class="tourArt guideArt" aria-hidden="true">'+art[pics[n]]()+'</div>':'')+(pics?'<p><b class="guideNo" dir="ltr">'+(n+1)+'</b><span>'+say(s)+'</span></p>':say(s))+'</li>').join('')+'</ul></details>').join('')+
        '<button type="button" class="outline" id="guideTour">'+T('Show the tutorial')+'</button>'+
        '<section class="guideLegal" aria-labelledby="guideLegalTitle"><h3 id="guideLegalTitle">'+T('Terms and privacy')+'</h3>'+
        '<button type="button" class="outline" id="guideTerms">'+icon('i-page')+T('Terms and conditions')+'</button>'+
        '<button type="button" class="outline" id="guidePrivacy">'+icon('i-lock')+T('Privacy policy')+'</button></section></div>';
      document.body.append(guide);
      guide.querySelector('#guideClose').onclick=()=>guide.close();
      guide.querySelector('#guideTour').onclick=()=>{guide.close();showTour()};
      // Open over the guide: closing them comes back here.
      guide.querySelector('#guideTerms').onclick=()=>PharmacyTerms.open();
      guide.querySelector('#guidePrivacy').onclick=()=>PharmacyPrivacy.open();
    }
    topic=alias[topic]||topic;
    if(guide.open)return;
    for(const d of guide.querySelectorAll('details'))d.open=d.dataset.topic===topic;
    guide.showModal();guide.scrollTop=0;guide.querySelector('h2').focus({preventScroll:true});
    if(topic)guide.querySelector('details[open]')?.scrollIntoView({block:'nearest'});
  }
  // Only on a quiet start: never over an unfinished count, a review or an unconfirmed save.
  const due=s=>!s.seen&&!s.review&&!s.pending&&!s.draft;
  function start(state){if(due({seen:seen(),...state}))showTour(true)}
  return {open,showTour,start,due,steps,topics,labels};
})();
