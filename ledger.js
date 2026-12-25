(()=>{
'use strict';
const $=id=>document.getElementById(id),{forms,key}=PharmacyUnits,L=PharmacyLang,T=L.T;
const each=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,T(v)]));
const units=each(PharmacyUnits.units);
const text=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>x.toLocaleString('en-US');
const clockOf=d=>d.toLocaleTimeString('en-GB',{timeZone:'Asia/Kuwait',hour:'2-digit',minute:'2-digit'});
const time=s=>L.ar?L.date(kuwaitDay(new Date(s)))+L.sep+clockOf(new Date(s)):new Date(s).toLocaleString('en-GB',{timeZone:'Asia/Kuwait',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
const own=r=>PharmacyUnits.own(r.unit);
// An own item has no dosage form: "Large, counted in boxes".
const description=(r,words=units,form=L.form)=>own(r)?words===units?T('Counted in {unit}',{unit:L.ar?L.the(r.unit):units[r.unit].toLowerCase()}):'own item '+words[r.unit]:r.form.toLowerCase()+'s'===PharmacyUnits.units[r.unit].toLowerCase()?words[r.unit]:form(r.form)+' ('+words[r.unit].toLowerCase()+')';
const lower=s=>s.charAt(0).toLowerCase()+s.slice(1);
const subtitle=r=>[L.iso(r.strength),lower(description(r))].filter(Boolean).join(own(r)?L.sep:' ');
const display=r=>L.product(r.name,r.strength)+(own(r)?L.sep:' ')+lower(description(r));
// Found by the saved English words and by the words on screen, with either kind of digits.
const searchText=r=>StockMath.digits([r.name,r.strength,lower(description(r,PharmacyUnits.units,f=>f))].join(' ')+(L.ar?' '+[r.name,r.strength,description(r)].join(' '):'')).toLowerCase();
// "Today, 13:51", "Yesterday, 09:30", "19 Dec, 14:04", "19 Dec 2025, 14:04" (Kuwait time)
const kuwaitDay=d=>new Date(d.getTime()+3*3600000).toISOString().slice(0,10);
function when(s){
 const d=new Date(s),now=new Date(),clock=clockOf(d);
 const day=kuwaitDay(d);
 if(day===kuwaitDay(now))return T('Today, {t}',{t:clock});
 if(day===kuwaitDay(new Date(now.getTime()-86400000)))return T('Yesterday, {t}',{t:clock});
 const sameYear=day.slice(0,4)===kuwaitDay(now).slice(0,4);
 if(L.ar)return L.date(day,!sameYear)+L.sep+clock;
 return d.toLocaleDateString('en-GB',{timeZone:'Asia/Kuwait',day:'numeric',month:'short',...(sameYear?{}:{year:'numeric'})})+', '+clock;
}
const icon=(n,label='')=>'<svg class="i"'+(label?' role="img" aria-label="'+label+'"':' aria-hidden="true"')+'><use href="#i-'+n+'"/></svg>';
const kindIcon={receipt:'in',opening:'opening',count:'count',issue:'out',reversal:'reversal'};
const unitIcon=r=>r.unit==='tablet'?(/caplet/i.test(r.form)?'caplet':'tablet'):({capsule:'capsule',pen:'pen',tube:'tube',drops:'drop',patch:'patch',piece:'box',box:'box',vial:'vial',ampoule:'ampoule',bottle:'bottle',sachet:'sachet',inhaler:'inhaler'}[r.unit]||'item');
const plural=(n,one,many)=>num(n)+' '+(n===1?one:many);
const movements=each({receipt:'Received',opening:'Opening balance',count:'Physical count',issue:'Used',reversal:'Reversal'});
// The form opened by a button carries that button's word.
const titles=each({receipt:'Receive',issue:'Used'});
// A line that stands for earlier lines now only on the paper register (see fold in the ledger code).
const isCarried=r=>r.actor==='Carried forward',moveOf=r=>isCarried(r)?T('Balance kept'):movements[r.kind];
const labels=each({receipt:'Save',opening:'Save',count:'Save',issue:'Save',reversal:'Confirm reversal'});
// Long lists are drawn in parts. Export and print always have every line.
const part=150;let shown=part,drawnDay='';
const more=(total,n)=>total>n?'<button class="textBtn showMore" data-more="1">'+T('Show more ({n} left)',{n:num(total-n)})+'</button>':'';
let rows=[],cards=new Map(),voids=new Map(),moved=new Set(),log=false,scope='',ready=false,loading=false,saving=false,draft=null,reverse=null,ticket='',version=0;
const U=PharmacyUnits,S=StockSession;
let coverage='',verifyKey='';
// Paper transcription status: separate dated events, never a stock movement.
let paperMarked=-1e9,paperMode=false,paperDoneTab=false,paperAll=false,focusAt=0,paperBusy=false,lastPaper=null,paperState=new Map(),toastTimer=0;
const paperTokens=new Map();
const signed=n=>L.ltr(n>0?'+'+num(n):n<0?'−'+num(-n):'0');
// Balance before the entry, also for counts that set the balance.
const before=r=>r.balance-r.delta;
// The first entry of a card, made by counting: nothing was expected, so nothing is "different".
const firstCount=r=>r.kind==='count'&&!r.prior;
const firstNote=()=>T('First count of this medicine. It starts the card.');
const labelFor=name=>{const m=meds.filter(d=>d.title===name);return m.length===1?StockMath.itemName(m[0]):name};
// Lines to copy, grouped by medicine: the medicine touched last comes first, and inside it the oldest line first,
// which is the order they are copied in.
const pendingRows=()=>{
 const list=rows.filter(r=>!paperState.get(r.seq)?.copied),last=new Map();
 for(const r of list)last.set(r.item,Math.max(last.get(r.item)||0,r.seq));
 return list.sort((a,b)=>last.get(b.item)-last.get(a.item)||a.seq-b.seq);
};
// Lines of one medicine are copied oldest first, as a paper stock card is written. A marked line is then always
// next to the lines already on paper, so it leaves the phone when its 10 seconds are over.
const firstWaiting=r=>rows.find(x=>x.item===r.item&&!paperState.get(x.seq)?.copied);
// The one exception: an entry and its reversal leave together. Gives the reversal a copied line is waiting for.
function heldBy(r){
 const list=rows.filter(x=>x.item===r.item);let n=0;while(n<list.length&&paperState.get(list[n].seq)?.copied)n++;
 for(let i=0;i<n;i++){const by=list.find(x=>x.reversed===list[i].seq);if(by&&list.indexOf(by)>=n)return list.indexOf(r)>=i?by:null}
 return null;
}
const catalogNames=new Map(meds.map(m=>[StockMath.itemName(m),m.title]));
const reviewFields=['batch','expiry','ref','comment'];
let rules=new Map(),stats=new Map(),watchMode='',selectedVariant='',ackKey='';
const equivalents=d=>[...cards.values()].filter(c=>key(c)===key(d));
// For the Count screen: own items already on a card, newest first.
window.PharmacyOwnItems=()=>[...cards.values()].filter(own).sort((a,b)=>b.seq-a.seq);
window.PharmacyCards=()=>[...cards.values()].filter(c=>!own(c)).sort((a,b)=>b.seq-a.seq);
const resolveCard=d=>{const found=equivalents(d);return found.length===1?found[0]:null};
// A count started on a stock card goes back to that card, whatever dosage form it carries.
const cardOf=d=>{const c=d?.cardItem&&cards.get(d.cardItem);return c&&c.unit===d.unit&&U.normText(c.name)===U.normText(d.name)?c:resolveCard(d)};
function options(id,map){for(const [v,n] of Object.entries(map))$(id).add(new Option(n,v))}
options('filter',movements);options('movement',movements);options('unit',units);
$('drugOptions').replaceChildren(...[...new Set([...meds.map(d=>d.title),...catalogNames.keys(),...(meds.length?['Concor COR']:[])])].sort().map(s=>new Option(s,s)));
$('formOptions').replaceChildren(...[...new Set([...Object.values(forms),'Ointment','Gel','Solution','Suspension','Patch','Spray','Eye ointment'])].map(s=>new Option(L.form(s),L.form(s))));
function notice(message,error=false){$('notice').textContent=message;$('notice').className=error?'error':'';$('nextStep').hidden=true}
// After a save: the next likely step, one tap away. It goes with the next message.
function nextStep(next){
 const box=$('nextStep');box.replaceChildren();box.hidden=!next;if(!next)return;
 const b=document.createElement('button');b.type='button';b.className='primary';b.textContent=next.label;b.onclick=()=>{box.hidden=true;next.go()};box.append(b);
}
async function reload(message=''){
 if(loading)return false;
 const pass=++version;loading=true;ready=false;
 $('receive').disabled=$('useStock').disabled=$('newEntry').disabled=$('refresh').disabled=true;
 notice(T('Loading stock cards…'));
 try{
   let all=[],after=0,ruleList=[],paperList=[];
   while(true){
    const {status,data}=await StockStore.list(after);if(status!==200||!Array.isArray(data.rows))throw Error(data.error||'Unable to read stock cards.');
    if(!after){ruleList=data.rules||[];paperList=data.paper||[]}all.push(...data.rows);if(data.rows.length<500)break;after=all.at(-1).seq;
   }
   if(pass!==version)return false;
   rows=all;rules=new Map(ruleList.map(x=>[x.item,x]));
   paperState=new Map();
   for(const e of paperList){const st=paperState.get(e.seq)||{history:[]};st.copied=!!e.copied;st.stamp=e.stamp;st.lastId=e.id;st.history.push(e);paperState.set(e.seq,st)}cards.clear();voids=new Map(rows.filter(r=>r.reversed).map(r=>[r.reversed,r]));moved.clear();
   for(const r of rows){
     let prev=cards.get(r.item);
     if(r.kind!=='reversal'&&!voids.has(r.seq)&&(r.kind!=='count'||r.delta))moved.add(r.item);
     cards.set(r.item,{...r,latest:r.kind==='receipt'&&!voids.has(r.seq)?r.quantity:prev?.latest});
   }
   ready=true;notice(message);render();return true;
 }catch(e){notice((message?message+' ':'')+T('Ledger not up to date.')+' '+(/^[A-Z].*\.$/.test(e.message)?L.error(e.message):'')+' '+T('Select Refresh.'),true);return false}
 finally{loading=false;$('refresh').disabled=false;$('receive').disabled=$('useStock').disabled=$('newEntry').disabled=!ready;}
}
const synonyms=new Map();
for(const d of meds) synonyms.set(U.normText(d.title),[synonyms.get(U.normText(d.title))||'',d.generic].join(' ').toLowerCase());
// Spaces do not matter: "10mg" finds "10 mg".
const bare=s=>s.replace(/\s+/g,'');
function matches(r){return (!scope||scope===r.item)&&bare(searchText(r)+' '+(synonyms.get(U.normText(r.name))||'')).includes(bare(StockMath.digits($('match').value).toLowerCase()))}
const filtered=()=>rows.filter(r=>matches(r)&&(!log||!$('filter').value||r.kind===$('filter').value));
const today=()=>kuwaitDay(new Date());
// A stock-take: which cards were counted in full today, and which one is next in the list.
const round=()=>{const list=cardList().filter(c=>!own(c)),done=list.filter(c=>S.counted(c)===today());return {list,done,next:list.find(c=>!done.includes(c))}};
const cardList=()=>[...cards.values()].sort((a,b)=>a.name.localeCompare(b.name)||a.strength.localeCompare(b.strength));
function showWatch(){
 $('watch').hidden=cards.size===0; if(!cards.size)return;
 const today=new Date(Date.now()+3*3600000).toISOString().slice(0,10);
 stats=stockWatch(rows,cards,voids,rules,Number($('expiryDays').value),today,key);
 const sets=[['variance',T('Count differences')],['low',T('Low stock')],['dates',T('Batch expiry')],['duplicate',T('Similar cards')]];
 const matchesRule=(s,id)=>id==='dates'?s.dates.length:!!s[id];
 $('watchButtons').innerHTML=sets.map(([id,label])=>{
   const count=Array.from(stats.values()).reduce((n,s)=>n+Number(matchesRule(s,id)),0);
   if(!count&&id!==watchMode&&(id!=='dates'||!rows.some(r=>r.expiry)))return '';
   const words={variance:['{n} count difference to check','{n} count differences to check'],low:['{n} card low on stock','{n} cards low on stock'],dates:['{n} batch expiring','{n} batches expiring'],duplicate:['{n} similar card','{n} similar cards']}[id];
   const say=count?T(words[count===1?0:1],{n:num(count)}):T('Expiry dates');
   return '<button data-watch="'+id+'" aria-pressed="'+(id===watchMode)+'" class="'+(count?'flagged':'quiet')+'">'+(count?'<span class="dot" aria-hidden="true"></span>':icon('bell'))+'<span>'+say+'</span></button>';
 }).join('');
 $('watchReview').hidden=!watchMode;$('watch').hidden=!$('watchButtons').childElementCount&&!watchMode;
 if(!watchMode)return;
 $('watchLabel').textContent=sets.find(([i])=>i===watchMode)[1];
 $('expiryDays').hidden=watchMode!=='dates';
 const found=cardList().filter(c=>matchesRule(stats.get(c.item),watchMode));
 if(watchMode==='dates')found.sort((a,b)=>stats.get(a.item).dates[0].left-stats.get(b.item).dates[0].left);
 const explanation={
  dates:T('Expired and upcoming dates from recorded deliveries and opening balances. Check batches on the shelf. Undated stock is not included.'),
  low:T('Only cards with stock alerts enabled are monitored. Set limits on a stock card.'),
  variance:T('Earlier counts that differed and did not update the balance. Recount to bring the balance up to date.'),
  duplicate:T('These separate cards have equivalent product details. Check both histories. No balances have been merged.')
 };
 $('watchList').innerHTML='<p>'+explanation[watchMode]+'</p>'+(found.map(c=>{
   const s=stats.get(c.item),v=s.variance;
   let detail='';
   if(watchMode==='variance')detail=T('Counted {a}, expected {b}',{a:num(v.count),b:num(v.balance)})+'<br>'+T('Difference')+' <span class="'+(v.diff?'neg':'')+'">'+signed(v.diff)+'</span>'+L.sep+when(v.stamp);
   if(watchMode==='low')detail=text(T(s.low))+'<br>'+T('Balance {a}, alert at {b}, reorder at {c}',{a:num(c.balance),b:num(s.rule.minimum),c:num(s.rule.reorder)});
   if(watchMode==='duplicate')detail=L.ar?T('Last entry #{n}, balance {a}',{n:L.ref(c.seq),a:num(c.balance)}):T('Last entry #{n}, balance {a}',{n:c.seq,a:num(c.balance)});
   if(watchMode==='dates')detail=s.dates.map(l=>text(T('{x}, expires {d} ({left})',{x:l.batch?T('Batch {x}',{x:L.iso(l.batch)}):T('No batch number'),d:L.ltr(l.expiry),left:l.left<0?T('expired'):l.left===0?T('today'):L.ar?num(l.left)+' '+L.noun('day',l.left):plural(l.left,'day','days')})+(s.uncertain?'. '+T('Check what is left on the shelf.'):L.sep+num(l.quantity)+' '+unitOf(c,l.quantity)))).join('<br>');
   return '<div class="watchRow"><div><b>'+text(c.name)+'</b> <span class="muted">'+text(subtitle(c))+'</span><br>'+detail+'</div><div>'+(watchMode==='variance'?'<button class="outline" data-recount="'+c.seq+'">'+T('Recount')+'</button>':watchMode==='low'?'<button class="outline" data-add="'+c.seq+'">'+T('Receive')+'</button>':'')+'<button class="outline" data-card="'+c.seq+'">'+T('History')+'</button></div></div>';
 }).join('')||'<p>'+T('No matching cards.')+'</p>');
}
$('watchButtons').onclick=e=>{const b=e.target.closest('[data-watch]');if(b){watchMode=watchMode===b.dataset.watch?'':b.dataset.watch;showWatch()}};
$('dismissWatch').onclick=()=>{watchMode='';showWatch()};
$('expiryDays').onchange=showWatch;
let editingLimit=null,setting=false;
function editLimit(c){
 editingLimit=c;
 const rule=rules.get(c.item);
 $('minimum').value=rule?.minimum??'';$('reorder').value=rule?.reorder??'';
 $('limitDrug').textContent=T('{card}. Balance {n}.',{card:display(c),n:num(c.balance)});
 $('limitHelp').textContent=T('Enter {unit}, not cartons. Set the reorder level at or above the minimum.',{unit:L.ar?L.the(c.unit):units[c.unit].toLowerCase()});
 $('limitError').textContent='';$('clearRule').hidden=!rule;$('limits').showModal();
}
async function saveRule(clear){
 if(setting)return;
 setting=true;$('limitForm').inert=true;
 try{
   const {status,data}=await StockStore.post({kind:'limits',seq:editingLimit.seq,stamp:editingLimit.stamp,minimum:Number(StockMath.digits($('minimum').value)),reorder:Number(StockMath.digits($('reorder').value)),clear});
   if(status!==200||!data.saved)throw Error(data.error||'Could not save.');
   $('limits').close();await reload(T(clear?'Stock limits turned off.':'Stock limits saved.'));
 }catch(e){$('limitError').textContent=L.error(e.message)}
 finally{setting=false;$('limitForm').inert=false}
}
$('limits').oncancel=e=>{if(setting)e.preventDefault()};
$('limitForm').onsubmit=e=>{e.preventDefault();saveRule(false)};
$('clearRule').onclick=()=>saveRule(true);
$('cancelRule').onclick=()=>$('limits').close();
function paperFlags(r){
 const out=[],by=voids.get(r.seq);
 if(r.reversed)out.push(paperState.get(r.reversed)?.copied?T('Entry {n} is already on paper. Write this correction on paper too.',{n:L.ref(r.reversed)}):T('Entry {n} is not on paper yet. Check both lines before copying.',{n:L.ref(r.reversed)}));
 if(by)out.push(T(paperState.get(r.seq)?.copied?'Reversed by {n} after this line was copied. Copy the correction too.':'Reversed by {n}. Check both lines before copying.',{n:L.ref(by.seq)}));
 return out;
}
const unitOf=(r,n)=>L.ar?L.noun(r.unit,n):n===1?units[r.unit].toLowerCase().replace(/(x)es$|s$/,'$1'):units[r.unit].toLowerCase();
const detailsOf=r=>[r.batch?[T('Batch'),L.iso(r.batch)]:null,r.expiry?[T('Expires'),L.iso(r.expiry)]:null,r.ref?[T('Reference'),L.iso(r.ref)]:null,r.note?[T('Note'),L.note(r.note,r.unit),true]:null].filter(Boolean);
// One line: "Batch 12. Expires 2027-01-31. 4 cartons of 6."
const detailLine=r=>detailsOf(r).map(([k,v,note])=>note?v:k+' '+v).join('. ');
// The next line to copy: everything needed to write it in the register.
function paperCard(r){
 const count=r.kind==='count',diff=r.quantity-before(r);
 const facts=firstCount(r)?[[T('Balance'),num(r.balance)],[T('Note'),text(firstNote())]]:count?[[T('Expected'),num(before(r))],[T('Difference'),'<span class="'+(diff?'neg':'')+'">'+signed(diff)+'</span>'],[T('Balance'),r.delta?L.change(num(before(r)),num(r.balance)):T('{n}, unchanged',{n:num(r.balance)})]]:[[T('Balance'),L.change(num(before(r)),num(r.balance))]];
 return '<article class="paperItem'+(count?' isCount':'')+'">'+
  '<div class="pHead"><span class="pRef">'+L.ref(r.seq)+'</span><span class="pKind">'+moveOf(r)+'</span><span class="pTime">'+when(r.stamp)+'</span></div>'+
  '<p class="pMed">'+icon(unitIcon(r))+'<b>'+text(labelFor(r.name))+'</b><span>'+text(subtitle(r))+'</span></p>'+
  '<p class="pBig num">'+(count?num(r.quantity):signed(r.delta))+'<small>'+text(count?T('{unit} counted',{unit:unitOf(r,r.quantity)}):unitOf(r,r.delta<0?-r.delta:r.delta))+'</small></p>'+
  '<dl class="pFacts">'+facts.map(([k,v])=>'<div><dt>'+k+'</dt><dd class="num">'+v+'</dd></div>').join('')+detailsOf(r).map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+text(v)+'</dd></div>').join('')+'</dl>'+
  paperFlags(r).map(f=>'<p class="pFlag">'+text(f)+'</p>').join('')+
  (firstWaiting(r).seq===r.seq?'<button class="primary pCopy" data-copy="'+r.seq+'" aria-label="'+T('Mark line {n} as copied to paper',{n:L.ref(r.seq)})+'">'+icon('check')+T('Copied to paper')+'</button>':
   '<button class="outline pCopy pFirst" data-first="'+firstWaiting(r).seq+'">'+T('Copy {n} first',{n:L.ref(firstWaiting(r).seq)})+'</button><p class="pWhy">'+T('Lines of one medicine are copied oldest first.')+'</p>')+'</article>';
}
function paperRow(r,attrs,extra=''){
 const count=r.kind==='count',diff=count&&!firstCount(r)?r.quantity-before(r):0;
 return '<'+(attrs?'button '+attrs:'div')+' class="pRow"><span class="eIco">'+icon(kindIcon[r.kind])+'</span><span class="grow"><b>'+L.ref(r.seq)+' '+moveOf(r)+'</b><span>'+text(L.product(labelFor(r.name),r.strength))+'</span>'+extra+'</span><span class="eQty num">'+(count?num(r.quantity):signed(r.delta))+(diff?'<small class="pDiff neg">'+signed(diff)+'</small>':'')+'</span>'+(attrs?icon('chev-d'):'')+'</'+(attrs?'button':'div')+'>';
}
function renderPaper(pending){
 // A balance kept from paper is not a line to copy: it is not listed or counted here.
 const done=rows.filter(r=>paperState.get(r.seq)?.copied&&!isCarried(r));
 const newest=r=>!rows.some(x=>x.item===r.item&&x.seq>r.seq&&paperState.get(x.seq)?.copied);
 $('paperTodo').textContent=T('To copy ({n})',{n:pending.length});$('paperCopied').textContent=T('Copied ({n})',{n:done.length});
 $('paperTodo').setAttribute('aria-pressed',String(!paperDoneTab));$('paperCopied').setAttribute('aria-pressed',String(paperDoneTab));
 $('paperItems').hidden=paperDoneTab;$('paperDoneList').hidden=!paperDoneTab;
 if(!pending.length)$('paperItems').innerHTML='<div class="paperEmpty"><h3>'+T('Nothing to copy')+'</h3><p>'+T(rows.length?'Every saved entry is marked as copied to paper.':'Saved entries appear here until you mark them as copied to paper.')+'</p></div>';
 else{
  focusAt=Math.max(0,Math.min(focusAt,pending.length-1));
  const upTo=Math.max(shown,focusAt+1);
  const groups=new Set(pending.map(r=>r.item)).size,head=(r,i)=>groups>1&&(!i||pending[i-1].item!==r.item)?'<h3 class="pGroup">'+text(L.product(labelFor(r.name),r.strength))+'<small>'+T(pending.filter(x=>x.item===r.item).length===1?'1 line':'{n} lines',{n:pending.filter(x=>x.item===r.item).length})+'</small></h3>':'';
  $('paperItems').innerHTML=pending.slice(0,upTo).map((r,i)=>head(r,i)+(paperAll||i===focusAt?paperCard(r):paperRow(r,'data-focus="'+i+'" aria-label="'+text(T('Line {n}, {kind}, {item}, {qty}. Show in full',{n:L.ref(r.seq),kind:lower(moveOf(r)),item:L.product(labelFor(r.name),r.strength),qty:r.kind==='count'?T('{n} counted',{n:num(r.quantity)})+(r.quantity-before(r)&&!firstCount(r)?L.sep+T('difference {d}',{d:signed(r.quantity-before(r))}):''):signed(r.delta)}))+'"'))).join('')+more(pending.length,upTo)+
   (pending.length>1?'<button class="textBtn paperAll" data-all="1">'+T(paperAll?'Show one line at a time':'Show all lines in full')+'</button>':'');
 }
 const recent=done.sort((a,b)=>paperState.get(b.seq).lastId-paperState.get(a.seq).lastId).slice(0,30);
 $('paperDoneList').innerHTML=recent.length?(done.length>30?'<p class="muted">'+T('Latest 30 lines.')+'</p>':'')+recent.map(r=>paperRow(r,'','<small>'+T('Copied {when}',{when:lower(when(paperState.get(r.seq).stamp))})+'</small>').replace('</div>',!newest(r)?'</div>':'<button class="textBtn" data-uncopy="'+r.seq+'" aria-label="'+T('Move line {n} back to To copy',{n:L.ref(r.seq)})+'">'+T('Move back')+'</button></div>')).join(''):'<div class="paperEmpty"><h3>'+T('No copied lines yet')+'</h3><p>'+T('Lines you mark as copied appear here. You can move a line back if you marked it by mistake.')+'</p></div>';
}
let toastTick=0;
function toast(message,undo=false,seconds=0){
 const box=$('paperUndo');$('paperUndoText').textContent=message;$('paperUndoBtn').hidden=!undo;box.hidden=false;
 // The seconds left are a number anyone can read. It is not read out every second: only the sentence is.
 clearInterval(toastTick);const left=$('paperSecs');left.hidden=!seconds;
 if(seconds){
  const end=Date.now()+seconds*1000,show=()=>{const n=Math.max(0,Math.ceil((end-Date.now())/1000));left.textContent=T('{n} s',{n});if(!n){clearInterval(toastTick);$('paperUndoBtn').hidden=true}};
  show();toastTick=setInterval(show,250);
 }
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>{$('paperUndo').hidden=true},10000);
}
// Lines on paper leave the phone once the 10 seconds to undo are over. The ledger code checks the time
// itself, so asking early or twice does nothing. Never while an entry or a deletion is open.
let tidyTimer=0,tidying=false;
function tidyLater(){clearTimeout(tidyTimer);tidyTimer=setTimeout(tidy,10600)}
async function tidy(){
 if(tidying||!ready)return;
 // A form open at the tenth second only delays it: it is tried again every 2 seconds until the form is closed.
 if(paperBusy||saving||$('editor').open||$('removing').open||S.read('pending')){clearTimeout(tidyTimer);tidyTimer=setTimeout(tidy,2000);return}
 tidying=true;
 try{
  const {status,data}=await StockStore.post({kind:'fold'});
  if(status===200&&data.folded){
   $('paperUndo').hidden=true;
   // Said at the bottom, not at the top: the button to mark the next line stays where it is.
   await reload();toast(T(data.folded===1?'1 line on paper was deleted from this phone. Balances unchanged.':'{n} lines on paper were deleted from this phone. Balances unchanged.',{n:num(data.folded)}));
  }
 }catch{}finally{tidying=false}
}
async function setPaper(seq,copied){
 if(paperBusy||!ready)return;
 // One action ID per intended change, reused if the result was not confirmed.
 const k=seq+':'+copied+':'+(paperState.get(seq)?.lastId||0);
 const token=paperTokens.get(k)||crypto.randomUUID();paperTokens.set(k,token);
 paperBusy=true;$('paperView').inert=true;
 try{
  const {status,data}=await StockStore.post({kind:'paper',seq,stamp:rows.find(r=>r.seq===seq)?.stamp,copied,token});
  if(status!==200||!data.saved){const err=Error(data.error||'Status not confirmed.');err.definite=status===409||status===400;throw err}
  paperTokens.delete(k);lastPaper={seq,copied};
  await reload();paperMarked=performance.now();
  // Only marking a line offers Undo. After an undo there is nothing to press, so nothing can mark the line again by accident.
  if(!copied)lastPaper=null;
  const line=rows.find(r=>r.seq===seq),held=copied&&line?heldBy(line):null;
  toast(held?T('{n} marked as copied. It stays until reversal {m} is copied too. They are deleted together.',{n:L.ref(seq),m:L.ref(held.seq)}):
   T(copied?'{n} marked as copied. It is deleted from this phone in 10 seconds.':'{n} moved back to To copy. Balance unchanged.',{n:L.ref(seq)}),copied,copied&&!held?10:0);
  if(copied)tidyLater();
  $('paperItems').querySelector('.pCopy')?.focus({preventScroll:true});
 }catch(err){
  if(err.definite)paperTokens.delete(k);
  notice(err.definite?L.error(err.message):T(StockStore.mode==='device'?'The phone did not confirm it. Check that it has free space, then tap again.':'Connection interrupted. Status not confirmed. Tap again to retry the same action.'),true);
 }finally{paperBusy=false;$('paperView').inert=false}
}
$('paperView').onclick=e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.id==='paperTodo'||b.id==='paperCopied'){paperDoneTab=b.id==='paperCopied';render();return}
 if(b.dataset.more){shown+=part;render();return}
 if(b.dataset.all){paperAll=!paperAll;render();return}
 if(b.dataset.first){focusAt=Math.max(0,pendingRows().findIndex(r=>r.seq===Number(b.dataset.first)));render();const to=$('paperItems').querySelector('[data-copy="'+b.dataset.first+'"]');to?.closest('.paperItem').scrollIntoView({block:'nearest'});to?.focus({preventScroll:true});return}
 if(b.dataset.focus){focusAt=Number(b.dataset.focus);render();$('paperItems').querySelector('.paperItem')?.scrollIntoView({block:'nearest'});return}
 if(b.id==='paperUndoBtn'){if(lastPaper?.copied&&!b.hidden){$('paperUndo').hidden=true;setPaper(lastPaper.seq,false)}return}
 // The next line appears under the finger: the second tap of a double tap must not mark it too.
 if(b.dataset.copy&&performance.now()-paperMarked>700)setPaper(Number(b.dataset.copy),true);
 if(b.dataset.uncopy)setPaper(Number(b.dataset.uncopy),false);
};
function go(paper){shown=part;paperMode=paper;if(paper)scope='';$('nextStep').hidden=true;if(!$('notice').className)$('notice').textContent='';$('paperUndo').hidden=true;$('moreMenu').open=false;render();scrollTo(0,0)}
$('paperTab').onclick=()=>go(true);
$('ledgerNav').onclick=()=>{if(!paperMode&&scope){heldSearch='';switchTo(false);scrollTo(0,0);return}go(false)};
const actorOf=r=>r.actor==='Pharmacist'||isCarried(r)?T('Pharmacist'):r.actor;
// One ledger entry: icon, movement name, signed quantity on the right, then the facts.
function entryRow(r,named){
 const count=r.kind==='count',diff=r.quantity-before(r),st=paperState.get(r.seq),by=voids.get(r.seq);
 const qty=count||isCarried(r)?num(count?r.quantity:r.balance):signed(r.delta),tone=count||isCarried(r)?'':r.delta>0&&r.kind!=='reversal'?' plus':'';
 const lines=[];
 if(firstCount(r))lines.push('<p class="eNote">'+firstNote()+'</p><p class="eNote num">'+T('Balance')+' '+num(r.balance)+'</p>');
 else if(count)lines.push('<dl class="eFacts"><div><dt>'+T('Expected')+'</dt><dd class="num">'+num(before(r))+'</dd></div><div><dt>'+T('Difference')+'</dt><dd class="num'+(diff?' neg':'')+'">'+signed(diff)+'</dd></div></dl><p class="eNote num">'+(r.delta?T('Balance')+' '+L.change(num(before(r)),num(r.balance)):T('Balance unchanged.'))+'</p>');
 else if(isCarried(r))lines.push('<p class="eNote">'+T('Balance carried forward. The earlier lines are on the paper register and were deleted from this phone.')+'</p>');
 else lines.push('<p class="eNote num">'+T('Balance')+' '+L.change(num(before(r)),num(r.balance))+'</p>');
 if(r.reversed)lines.push('<p class="eNote">'+T('Reverses {n}',{n:L.ref(r.reversed)})+'</p>');
 if(by)lines.push('<p class="eNote">'+T('Reversed by {n}',{n:L.ref(by.seq)})+'</p>');
 const extra=text(detailLine(r));
 if(extra)lines.push('<p class="eNote">'+extra+'</p>');
 lines.push('<p class="ePaper">'+(st?.copied?icon('check')+T('Copied to paper, {when}',{when:lower(when(st.stamp))}):'<span class="dot" aria-hidden="true"></span>'+T('Waiting for paper'))+'</p>');
 const action=!r.reversed&&!by&&!isCarried(r)?'<button class="textBtn eAct" data-reverse="'+r.seq+'" aria-label="'+T('Reverse entry {n}, {kind}',{n:L.ref(r.seq),kind:lower(moveOf(r))})+'">'+T('Reverse')+'</button>':'';
 const remove=isCarried(r)?'':'<button class="textBtn eAct del" data-remove="'+r.seq+'" aria-label="'+T('Delete entry {n}, {kind}',{n:L.ref(r.seq),kind:lower(moveOf(r))})+'">'+T('Delete')+'</button>';
 return '<div class="'+(isCarried(r)?'still':'swipe')+'" data-line="'+r.seq+'"><article class="entry'+(by?' isVoid':'')+'"><span class="eIco">'+icon(kindIcon[r.kind])+'</span><div class="eMain">'+
  '<p class="eTop"><b>'+moveOf(r)+'</b><span class="eQty num'+tone+'">'+qty+'</span></p>'+
  (named?'<p class="eName"><button class="openCard" data-card="'+r.seq+'">'+text(r.name)+'</button> '+text(subtitle(r))+'</p>':'')+
  '<p class="eSub"><span>'+L.ref(r.seq)+'</span><span>'+when(r.stamp)+'</span><span>'+text(actorOf(r))+'</span></p>'+lines.join('')+'<div class="eActs">'+action+remove+'</div></div></article></div>';
}
// Shown once a count is saved today: how far the stock-take is, and one tap to the next card.
function roundBar(){
 const r=round();if(!r.done.length||r.list.length<2)return '';
 const all=!r.next;
 return '<div class="roundBar'+(all?' all':'')+'"><div class="roundTop"><b>'+text(all?T('All {n} counted today',{n:num(r.list.length)}):T('Counted today: {a} of {b}',{a:num(r.done.length),b:num(r.list.length)}))+'</b>'+
  (all?icon('check'):'<button class="primary" data-round="'+r.next.seq+'">'+icon('capsule')+T('Count next')+'</button>')+'</div>'+
  '<i><u style="width:'+Math.round(r.done.length/r.list.length*100)+'%"></u></i>'+(all?'':'<small>'+text(T('Next: {x}',{x:display(r.next)}))+'</small>')+'</div>';
}
// A count that was started and not saved: which medicine it is, and whether it waits in the count or at the review.
function unfinished(){
 if(S.read('pending'))return null;
 const ta=S.read('tally'),dr=S.read('draft');
 if(ta)return {name:ta.name||'',strength:ta.strength||'',item:ta.cardItem||'',review:true};
 if(dr)return {name:(dr.medName||'').trim(),strength:(dr.medStrength||'').trim(),item:dr.startedFrom?.item||'',review:false};
 return null;
}
const waitsOn=(u,c)=>!!u&&(u.item?u.item===c.item:!!u.name&&U.normText(u.name)===U.normText(c.name)&&u.strength===c.strength);
let waiting=null;
function syncReturn(){
 waiting=unfinished();
 const x=waiting?.name?L.product(waiting.name,waiting.strength):'';
 $('returnReview').textContent=x?T('Resume review of {x}',{x}):T('Resume stock review');
 $('returnCount').hidden=!waiting||waiting.review||$('editor').open;
 $('returnCount').textContent=x?T('Resume count of {x}',{x}):T('Resume unfinished count');
}
function cardRow(c){
 return '<div class="swipe" data-line="'+c.seq+'"><button class="cardRow" data-card="'+c.seq+'" aria-label="'+text(T('{card}. Balance {n} {unit}. Last entry {when}',{card:L.iso(c.name)+L.sep+subtitle(c),n:num(c.balance),unit:unitOf(c,c.balance),when:lower(when(c.stamp))}))+'"><span class="eIco">'+icon(unitIcon(c))+'</span><span class="cMain"><b>'+text(c.name)+'</b><span>'+text(subtitle(c))+'</span>'+(waitsOn(waiting,c)?'<small><em class="waitTag">'+T(waiting.review?'Count not saved yet':'Unfinished count')+'</em></small>':!own(c)&&S.counted(c)===today()?'<small><em class="countedTag">'+icon('check')+T('Counted today')+'</em></small>':'')+'</span><span class="cBal num"><b>'+num(c.balance)+'</b><small>'+text(unitOf(c,c.balance))+'</small></span>'+icon('chev-r')+'</button></div>';
}
function scopeHead(c){
 const rule=rules.get(c.item);
 return '<div class="productHead"><span class="eIco">'+icon(unitIcon(c))+'</span><div><b>'+text(c.name)+'</b><span>'+text(subtitle(c))+'</span></div></div>'+
  '<div class="balancePanel"><div><p>'+T('Balance')+'</p><p class="big num">'+num(c.balance)+'<small>'+text(unitOf(c,c.balance))+'</small></p><p class="limitLine">'+(rule?T('Alert at {a}, reorder at {b}',{a:num(rule.minimum),b:num(rule.reorder)}):T('No stock alerts set'))+'</p></div>'+
  '<button class="textBtn" data-limit="'+c.seq+'">'+icon('bell')+T(rule?'Edit limits':'Set limits')+'</button></div>';
}
const cardFoot=c=>'<button class="textBtn del cardDel" data-drop="'+c.seq+'">'+T('Delete card')+'</button>';
// Printed logsheet: the full table, only on paper.
function printTable(list){
 const cols=['Medicine','Date','Entry','Received','Other change','Balance','Details'].map(c=>T(c));
 return '<table class="printOnly"><thead><tr>'+cols.map(c=>'<th scope="col">'+c+'</th>').join('')+'</tr></thead><tbody>'+list.map(r=>{
  const details=detailLine(r);
  const reason=firstCount(r)?firstNote():r.kind==='count'?T('Counted {a}, difference {b}',{a:num(r.quantity),b:signed(r.quantity-before(r))}):r.reversed?T('Reverses {n}',{n:L.ref(r.reversed)}):'';
  return '<tr><td><b>'+text(r.name)+'</b><small>'+text(subtitle(r))+'</small></td><td>'+time(r.stamp)+'<small>'+text(actorOf(r))+L.sep+L.ref(r.seq)+'</small></td><td><b>'+moveOf(r)+'</b><small>'+text(reason)+(voids.has(r.seq)?'. '+T('Reversed'):'')+'</small></td><td>'+(r.kind==='receipt'?signed(r.quantity):'')+'</td><td>'+(r.kind==='receipt'||r.kind==='count'&&(!r.delta||firstCount(r))?'':signed(r.delta))+'</td><td><b>'+num(r.balance)+'</b></td><td>'+text(details)+'</td></tr>';
 }).join('')+'</tbody></table>';
}
function render(){
 syncReturn();
 const pending=pendingRows();
 $('paperCount').hidden=!pending.length;$('paperCount').textContent=pending.length;
 $('paperTab').setAttribute('aria-label',T(pending.length===1?'Paper, {n} line to copy':'Paper, {n} lines to copy',{n:num(pending.length)}));
 $('paperTab').toggleAttribute('aria-current',paperMode);if(paperMode)$('paperTab').setAttribute('aria-current','page');
 $('ledgerNav').toggleAttribute('aria-current',!paperMode);if(!paperMode)$('ledgerNav').setAttribute('aria-current','page');
 $('pageTitle').textContent=T(paperMode?'Paper':'Ledger');
 $('paperView').hidden=!paperMode;$('ledgerView').hidden=$('ledgerDock').hidden=paperMode;
 drawnDay=kuwaitDay(new Date());
 if(paperMode){$('paper').disabled=$('csv').disabled=!rows.length;renderPaper(pending);return}
 showWatch();
 $('cards').setAttribute('aria-pressed',String(!log));$('historyBtn').setAttribute('aria-pressed',String(log));$('filter').hidden=!log;
 const card=scope&&cards.get(scope);
 $('scope').hidden=!card;$('scopeName').textContent=card?display(card):'';
 // A stock card is its own page: no tabs, search or alerts on it, and Count sits in the bottom bar.
 $('ledgerView').classList.toggle('cardPage',!!card);$('allText').textContent=T(backToCards?'Stock cards':'History');
 $('newEntry').hidden=!!card;$('countHere').hidden=!card;
 const list=log?filtered().reverse():cardList().filter(matches);
 // A name typed in History is usually a question about the balance: the card answers it before the entries.
 const found=log&&!card&&$('match').value.trim()?cardList().filter(matches).slice(0,3):[];
 $('paper').disabled=$('csv').disabled=!list.length;
 if(!list.length){
  $('sheet').innerHTML=(card?scopeHead(card)+cardFoot(card):'')+(rows.length&&!card?'<div id="empty"><h2>'+T('No matching entries')+'</h2><button class="outline" id="clearSearch">'+T('Clear search')+'</button></div>':'<div id="empty"><h2>'+T('No stock recorded yet')+'</h2><p>'+T('Count a medicine on the shelf. The count becomes its first balance.')+'</p><button class="primary" id="firstCount">'+icon('capsule')+T('Count your first medicine')+'</button><button class="textBtn" id="openBalance">'+T('Type a balance from the register')+'</button><button class="wordsLink" id="wordsLink">'+T('What do these words mean?')+'</button></div>');return;
 }
 $('sheet').innerHTML=(card?scopeHead(card):'')+(log?(found.length?'<div class="cards found">'+found.map(cardRow).join('')+'</div>':'')+'<div class="entries">'+list.slice(0,shown).map(r=>entryRow(r,!card)).join('')+'</div>'+more(list.length,shown):roundBar()+'<div class="cards">'+list.map(cardRow).join('')+'</div>')+'<p class="swipeHint">'+T(log?'Swipe an entry left to delete it.':'Swipe a card left to delete it.')+'</p>'+(card?cardFoot(card):'');
}
let keepNotice=false;
function switchTo(history,card=''){
 $('nextStep').hidden=true;
 if(keepNotice)keepNotice=false;else if(!$('notice').className)$('notice').textContent='';
 shown=part;paperMode=false;log=history;scope=card;$('match').value='';$('filter').value='';render()
}
let backToCards=false,listPlace=0,heldSearch='';
$('cards').onclick=()=>switchTo(false);$('historyBtn').onclick=()=>switchTo(true);
$('all').onclick=()=>{switchTo(!backToCards);if(heldSearch){$('match').value=heldSearch;heldSearch='';render()}scrollTo(0,listPlace)};
$('match').oninput=$('filter').onchange=()=>{shown=part;render()};
$('openPrivacy').onclick=()=>{$('moreMenu').open=false;PharmacyPrivacy.open()};
$('openFeedback').onclick=()=>{$('moreMenu').open=false;PharmacyContact.feedback()};
$('openContact').onclick=()=>{$('moreMenu').open=false;PharmacyContact.open()};
$('openTerms').onclick=()=>{$('moreMenu').open=false;PharmacyTerms.open()};
$('footTerms').onclick=()=>PharmacyTerms.open();
$('footPrivacy').onclick=()=>PharmacyPrivacy.open();
$('openGuide').onclick=()=>{$('moreMenu').open=false;PharmacyGuide.open()};
$('refresh').onclick=()=>{$('moreMenu').open=false;start()};
function showTheme(){for(const b of document.querySelectorAll('[data-theme-choice]'))b.setAttribute('aria-pressed',String(b.dataset.themeChoice===PharmacyTheme.choice))}
$('themeChoice').onclick=e=>{const b=e.target.closest('[data-theme-choice]');if(b){PharmacyTheme.set(b.dataset.themeChoice);showTheme()}};
showTheme();document.addEventListener('themechange',showTheme);
for(const b of document.querySelectorAll('[data-lang-choice]')){b.setAttribute('aria-pressed',String(b.dataset.langChoice===L.choice));b.onclick=()=>L.set(b.dataset.langChoice)}
document.addEventListener('click',e=>{if($('moreMenu').open&&!e.target.closest('#moreMenu'))$('moreMenu').open=false});
const menuButton=document.querySelector('#moreMenu summary');
$('moreMenu').addEventListener('keydown',e=>{if(/^Esc/.test(e.key)&&$('moreMenu').open){$('moreMenu').open=false;menuButton.focus()}});
// The chosen line disappears with the menu: give the sheet a button to return to.
$('ledgerTools').addEventListener('click',()=>menuButton.focus({preventScroll:true}),true);
$('receive').onclick=()=>open('receipt',cards.get(scope),null,null,true);
$('useStock').onclick=()=>open('issue',cards.get(scope),null,null,true);
$('newEntry').onclick=()=>open('count',cards.get(scope));
$('countHere').onclick=()=>{const c=cards.get(scope);if(c)window.countStockCard?.(c)};
$('sheet').onclick=$('watchList').onclick=e=>{
 const b=e.target.closest('button');if(!b||!ready)return;
 if(b.dataset.more){shown+=part;render();return}
 if(b.dataset.remove)return askRemove(Number(b.dataset.remove),false);
 if(b.dataset.drop)return askRemove(Number(b.dataset.drop),true);
 if(b.id==='openBalance')return open('opening');
 if(b.id==='firstCount')return $('countNav').click();
 if(b.id==='wordsLink')return PharmacyGuide.open('words');
 if(b.id==='clearSearch')return switchTo(log);
 const r=rows.find(x=>x.seq===Number(b.dataset.card||b.dataset.add||b.dataset.reverse||b.dataset.limit||b.dataset.recount||b.dataset.shelf||b.dataset.round));if(!r)return;
 if(b.dataset.shelf)return window.countStockCard?.(cards.get(r.item));
 if(b.dataset.round)return window.countStockCard?.(cards.get(r.item));
 if(b.dataset.limit)return editLimit(cards.get(r.item));
 if(b.dataset.recount)return open('count',cards.get(r.item));
 if(b.dataset.card){backToCards=!log||!!b.closest('#watchList')&&!log;watchMode='';listPlace=scrollY;heldSearch=$('match').value;switchTo(true,r.item);scrollTo(0,0);$('all').focus({preventScroll:true})}
 if(b.dataset.add)open('receipt',cards.get(r.item),null,null,true);
 if(b.dataset.reverse)open('reversal',cards.get(r.item),null,r);
};
// Delete one entry or a whole card. The rules are asked first what would change, so the
// question shows the real result, and a refusal is explained before anything is touched.
let removal=null,removing=false;
async function askRemove(seq,card){
 const r=rows.find(x=>x.seq===seq);if(!r||removing)return;
 if(saving||S.read('pending'))return notice(T('First check the entry that is not confirmed yet.'),true);
 removal={kind:'remove',seq,stamp:r.stamp,last:cards.get(r.item).seq,card};
 const own=rows.filter(x=>x.item===r.item),now=cards.get(r.item).balance,facts=[],onPaper=x=>paperState.get(x.seq)?.copied;
 let plan=null,problem='';
 try{const {status,data}=await StockStore.post({...removal,dry:true});if(status===200&&data.removed)plan=data;else problem=data.error||'Could not delete.'}catch{problem='Could not delete.'}
 const gone=own.filter(x=>plan?.removed.includes(x.seq));
 if(plan){
  if(plan.balance===null)facts.push(card?T('Entries on this card: {n}. All are deleted, with its stock alerts.',{n:num(own.length)}):T('This is all there is on the card, so the card goes too.'));
  else{
   for(const x of gone)if(x.seq!==seq)facts.push(T('Its reversal {n} is deleted too.',{n:L.ref(x.seq)}));
   if(r.reversed)facts.push(T('Entry {n} counts again.',{n:L.ref(r.reversed)}));
   facts.push(plan.balance===now?T('The balance stays {q}.',{q:amount(r,now)}):T('The balance changes from {a} to {q}.',{a:num(now),q:amount(r,plan.balance)}));
  }
  if(gone.some(onPaper))facts.push(T('Already marked as copied to paper. Correct the paper register too.'));
  const later=own.filter(x=>plan.changed.includes(x.seq)&&onPaper(x));
  if(later.length)facts.push(T('Later lines on paper change too: {x}. Correct them in the paper register.',{x:later.slice(0,6).map(x=>L.ref(x.seq)).join(L.sep)+(later.length>6?' +'+(later.length-6):'')}));
  facts.push(T('Nothing can bring it back.')+(!card&&!r.reversed&&!voids.has(seq)?' '+T('Reverse cancels an entry but keeps a record.'):''));
 }
 $('removeTitle').textContent=T(card?'Delete this card?':'Delete this entry?');
 $('removeWhat').textContent=card?display(r):L.ref(seq)+' '+moveOf(r)+L.sep+display(r)+L.sep+(r.kind==='count'?amount(r,r.quantity):signed(r.delta)+' '+unitOf(r,Math.abs(r.delta)));
 $('removeFacts').replaceChildren(...facts.map(f=>{const li=document.createElement('li');li.textContent=f;return li}));
 $('removeError').textContent=problem?L.error(problem):'';$('removeIt').hidden=!plan;
 $('removing').showModal();$('removeTitle').focus({preventScroll:true});
}
$('keepIt').onclick=()=>{if(!removing)$('removing').close()};
$('removing').oncancel=e=>{if(removing)e.preventDefault()};
$('removeIt').onclick=async()=>{
 if(removing||!removal)return;
 const r=rows.find(x=>x.seq===removal.seq),what=removal.card?display(r):L.ref(r.seq)+' '+moveOf(r);
 removing=true;$('removeIt').disabled=true;
 try{
  const {status,data}=await StockStore.post(removal);
  if(status!==200||!data.removed)throw Error(data.error||'Could not delete.');
  $('removing').close();
  if(data.balance===null){S.forget(r);scope=''}
  await reload(T('Deleted: {x}.',{x:what})+(data.balance===null?'':' '+T('Balance is now {q}.',{q:amount(r,data.balance)})));
 }catch(err){$('removeError').textContent=L.error(err.message)}
 finally{removing=false;$('removeIt').disabled=false}
};
PharmacySwipe($('sheet'),{label:T('Delete'),icon:icon('trash'),ask:el=>{if(ready)askRemove(Number(el.dataset.line),!log)}});
// Erase the whole notebook on this device. The page then starts again from nothing.
$('eraseAll').onclick=()=>{
 $('moreMenu').open=false;$('eraseOk').checked=false;$('eraseIt').disabled=true;$('eraseError').textContent='';
 $('eraseCount').textContent=T('Cards: {a}. Entries: {b}.',{a:num(cards.size),b:num(rows.length)});$('eraseExport').hidden=!rows.length;
 $('erasing').showModal();$('eraseTitle').focus({preventScroll:true});
};
$('eraseOk').onchange=()=>{$('eraseIt').disabled=!$('eraseOk').checked};
$('eraseExport').onclick=()=>exportRows(rows);
$('keepAll').onclick=()=>{if(!removing)$('erasing').close()};
$('erasing').oncancel=e=>{if(removing)e.preventDefault()};
$('eraseIt').onclick=async()=>{
 if(removing||saving||!$('eraseOk').checked)return;
 removing=true;$('eraseIt').disabled=true;
 try{
  const {status,data}=await StockStore.erase();
  if(status!==200||!data.erased)throw Error(data.error||'Could not erase.');
  S.wipe();await window.PharmacyPhone?.clean().catch(()=>{});
  try{sessionStorage.setItem('erased','1')}catch{}
  history.replaceState(null,'',location.pathname);location.reload();
 }catch(err){removing=false;$('eraseIt').disabled=false;$('eraseError').textContent=L.error(err.message)}
};
// An existing card keeps its saved wording; a typed or chosen form is saved in one language.
const identity=()=>{
 const c=$('known').value&&rows.find(r=>r.seq===Number($('known').value));
 if(c)return {name:c.name,strength:c.strength,form:c.form,unit:c.unit};
 if(U.own($('unit').value))return {name:$('drug').value.trim(),strength:$('strength').value.trim(),form:'Own item',unit:$('unit').value};
 return {name:$('drug').value.trim(),strength:$('strength').value.trim(),form:L.formValue($('formName').value.trim()),unit:$('unit').value};
};
function setItem(r){
 unitChoices(U.own(r?.unit),r?.unit||'tablet');
 $('drug').value=r?.name||'';$('strength').value=r?.strength||'';$('formName').value=r?.requireForm?'':L.form(r?.form||'Tablet');
 const vv=U.own($('unit').value)?[]:U.variants(meds,$('drug').value);
 selectedVariant=vv.find(v=>v.code===r?.variant)?.code||vv.find(v=>U.formOf(v,v.kind)===r?.form&&v.kind===r?.unit)?.code||'';
 suggest(false);
}
// What the form asks for: an own item has a name and an optional size, and no dosage form.
function unitChoices(mine,value=$('unit').value){
 $('unit').replaceChildren(...Object.entries(units).filter(([k])=>U.own(k)===mine).map(([k,n])=>new Option(n,k)));$('unit').value=value;
}
function itemFields(){
 const mine=U.own($('unit').value);
 $('drugLabel').textContent=T(mine?'Item name':'Medicine');$('drug').placeholder=T(mine?'e.g. Gloves':'Start typing a medicine name');
 $('strengthLabel').textContent=T(mine?'Size (optional)':'Strength');$('strength').placeholder=T(mine?'e.g. Large':'e.g. 10/160 mg');
 $('strength').required=!mine;$('formWrap').hidden=mine;$('strengthWrap').classList.toggle('wide',mine);
 $('ownChoice').hidden=!!draft;
 for(const b of document.querySelectorAll('[data-own]'))b.setAttribute('aria-pressed',String((b.dataset.own==='1')===mine));
 unitChoices(mine);
}
for(const b of document.querySelectorAll('[data-own]'))b.onclick=()=>{
 const mine=b.dataset.own==='1';if(mine===U.own($('unit').value))return;
 unitChoices(mine,mine?'piece':'tablet');$('formName').value=L.form(forms[$('unit').value]);$('strength').value='';
 suggest(true);preview();
};
function suggest(change){
 const vs=U.own($('unit').value)?[]:U.variants(meds,$('drug').value);
 if(vs.length===1)selectedVariant=vs[0].code;
 const v=vs.find(x=>x.code===selectedVariant);
 $('variantWrap').hidden=vs.length<2;
 $('variant').replaceChildren(new Option(T('Choose the form or brand'),''),...vs.map(x=>new Option(U.label(x),x.code)));
 $('variant').value=v?.code||'';
 $('strengthOptions').replaceChildren(...U.choices(v).map(s=>new Option(s,s)));
 if(change&&v){
   const k=v.kind;
   if(!draft)$('unit').value=k;
   $('formName').value=L.form(U.formOf(v,k));
 }
 itemFields();
}
$('variant').onchange=()=>{
 selectedVariant=$('variant').value;
 if(selectedVariant==='313c')$('drug').value='Concor COR';
 $('strength').value='';suggest(true);preview()
};
function lockCard(){
 const locked=!!$('known').value;for(const i of ['drug','strength','unit','formName'])$(i).disabled=locked;
 // What was named in the count is not retyped on the review. A wrong name is corrected with Edit, back in the count.
 if(draft?.name)$('drug').disabled=true;if(draft?.strength)$('strength').disabled=true;
 $('details').hidden=locked;
}
function open(type,card,transfer=null,orig=null,short=false){
 if(!ready||saving||S.read('pending'))return;
 coverage='';verifyKey='';
 // One count is one entry: its own ID is used, so the same count open in two windows is never saved twice.
 ackKey='';draft=transfer;reverse=orig;ticket=draft?.draftId||crypto.randomUUID();$('editForm').reset();
 $('known').replaceChildren(new Option(T('New medicine or item'),''));
 // One count, one medicine. A count started on a stock card stays on it: no menu of other medicines.
 // A named count from the Count tab is offered only the cards that are that medicine, never another one.
 const fixed=!!draft?.fromCard&&!!card&&!orig,same=(a,b)=>U.normText(a||'')===U.normText(b||'');
 const sameMedicine=c=>c.unit===draft.unit&&(!draft.name||same(c.name,draft.name))&&(!draft.strength||same(c.strength,draft.strength));
 const offered=fixed?[card]:draft?cardList().filter(sameMedicine):cardList();
 for(const c of offered)$('known').add(new Option(display(c),String(c.seq)));
 $('known').value=card?String(card.seq):'';
 $('knownWrap').hidden=!offered.length||fixed;$('known').disabled=!!reverse;
 $('cardLine').hidden=!fixed;$('cardLineText').textContent=fixed?T('Stock card: {x}',{x:display(card)}):'';$('cardLineChange').hidden=false;
 setItem(card||draft);lockCard();
 $('movement').disabled=!!reverse;$('movement').querySelector('[value="reversal"]').hidden=!reverse;$('movement').querySelector('[value="reversal"]').disabled=!reverse;
 $('movement').value=type; // Last, because Chrome picks the first option when one is disabled while nothing is chosen.
 // Started with Count on a stock card: it is a count. The question whether it is all of the stock stays.
 if(draft?.fromCard&&card&&!type)$('movement').value='count';
 $('quantity').value=reverse?.quantity??draft?.quantity??'';$('quantity').disabled=!!reverse||!!draft;
 // Opened for one card and one kind of entry: nothing to choose, only the quantity to type.
 const brief=short&&!!card&&!transfer&&!orig;
 $('typeWrap').hidden=!!draft||brief||short&&!transfer&&!orig;if(brief)$('knownWrap').hidden=true;$('calcIntent').hidden=!draft||fixed;
 $('unit').disabled=!!card||!!draft;
 if(draft){
   const last=S.read('review');
   if(last?.draftId===draft.draftId&&last?.draftId&&last.signature===JSON.stringify([draft.name,draft.strength,draft.form,draft.unit,draft.variant])){
     if(['receipt','count'].includes(last.action))$('movement').value=last.action;
     coverage=last.coverage==='full'&&last.quantity===draft.quantity?'full':'';
     for(const f of reviewFields)$(f).value=last[f]||'';
     if(last.product){
       const previous=draft.fromCard&&cardOf(draft)||resolveCard(last.product);
       $('known').value=previous?String(previous.seq):'';
       setItem(previous||last.product);
       if(!previous)$('formName').value=L.form(last.product.form);
       lockCard();$('unit').disabled=true;
     }
   }
   // After "No, only part" it is still a count. Whether it is all the stock is asked again.
   else if(last?.draftId===draft.draftId&&last?.draftId&&last.action==='count'&&last.coverage==='partial')$('movement').value='count';
 }
 $('reason').hidden=!reverse;$('note').required=!!reverse;
 $('optional').hidden=!!reverse;$('optional').open=false;$('problem').textContent='';
 const lines=Array.isArray(draft?.lines)?draft.lines:null;
 $('calcCard').hidden=!lines;$('unitRow').hidden=!!lines;$('editor').classList.toggle('fromCount',!!lines);
 if(lines){
   $('ccTitle').textContent=own(draft)?L.product(draft.name,draft.strength)||T('Own item'):[L.product(draft.name,draft.strength),L.form(draft.form)].filter(Boolean).join(' ');
   $('ccTotal').textContent=amount(draft,draft.quantity);
   $('ccLines').replaceChildren(...lines.map((x,i)=>{
     const row=document.createElement('div'),words=document.createElement('span'),what=document.createElement('small'),sum=document.createElement('b');
     if(lines.length>1){const name=document.createElement('b');name.textContent=T('Section {n}',{n:i+1});words.append(name);sum.textContent=num(x.total)}
     what.textContent=L.note(x.note,draft.unit);words.append(what);row.append(words,sum);return row;
   }));
 }
 $('fromCalc').hidden=!!lines||!draft&&!orig&&!brief;
 $('fromCalc').textContent=brief?display(card):draft?[L.product(draft.name,draft.strength),L.form(draft.form)].filter(Boolean).join(' ')+'\n'+amount(draft,draft.quantity)+'\n'+L.note(draft.note,draft.unit):orig?T('Reverse {n}, {kind} of {q}',{n:L.ref(orig.seq),kind:lower(movements[orig.kind]),q:amount(orig,orig.quantity)}):'';
 preview();$('editor').showModal();$('editor').scrollTop=0;
 if(brief)$('quantity').focus();
}
const amount=(r,n)=>(n<0?L.ltr(num(n)):num(n))+' '+unitOf(r,n);
// next: "No, only part" was answered, so the count opens on a new place and keeps the name typed here.
function editCalculation(next){
 if(!draft||saving||S.read('pending'))return;
 const opts=next===true?{next:true,name:$('drug').value.trim(),strength:$('strength').value.trim()}:undefined;
 $('editor').close();$('returnReview').hidden=true;window.editStockCalculation(opts);
}
$('editCalc').onclick=editCalculation;
// On a count from a card, Change only switches between a count and a delivery. It never offers another medicine.
$('cardLineChange').onclick=()=>{$('calcIntent').hidden=false;$('cardLineChange').hidden=true;$('calcIntent').scrollIntoView({block:'nearest'})};
$('recon').onclick=e=>{
 if(e.target.closest('#recount'))editCalculation();
 if(e.target.closest('#asReceipt')){$('movement').value='receipt';coverage='';$('calcIntent').hidden=false;$('cardLineChange').hidden=true;preview();toTick()}
};
// One tap writes the reason into the count note; a second tap takes it out again.
$('whyChips').onclick=e=>{const b=e.target.closest('[data-why]');if(!b)return;$('comment').value=$('comment').value.trim()===b.dataset.why?'':b.dataset.why;preview()};
for(const b of document.querySelectorAll('[data-intent]'))b.onclick=()=>{
 $('movement').value=b.dataset.intent;coverage='';preview();toTick();
};
// When the tick is all that is missing, show it: it can be below the screen while Record stays grey.
function toTick(){
 if(!$('post').disabled||$('verifyWrap').hidden||$('verifyProduct').checked)return;
 $('verifyProduct').checked=true;preview();const ready=!$('post').disabled;
 $('verifyProduct').checked=false;preview();
 if(ready)$('verifyWrap').scrollIntoView({block:'nearest'});
}
for(const b of document.querySelectorAll('[data-coverage]'))b.onclick=()=>{
 coverage=b.dataset.coverage;preview();toTick();
 // With a difference, the comparison moves to the top so the reasons and the tick are in view above the buttons.
 if(!$('whyWrap').hidden)$('scopeChoice').scrollIntoView({block:'start'});
};
function preview(){
 const d=identity(),selected=Number($('known').value),same=equivalents(d);
 const prev=selected?rows.find(r=>r.seq===selected):same.length===1?same[0]:null;
 const item=prev?.item||key(d),base=prev?.balance||0;
 const variants=own(d)?[]:U.variants(meds,d.name),v=variants.find(x=>x.code===selectedVariant);
 const invalidVariant=!selected&&variants.length>1&&!v;
 const wrongForm=!selected&&v&&['26','277','277s','96','323','258','401','313','313c'].includes(v.code)&&(d.unit!==v.kind||U.normText(d.form)!==U.normText(U.formOf(v,v.kind)));
 const raw=StockMath.digits($('quantity').value.trim()),q=/^\d+$/.test(raw)?Number(raw):NaN;
 const k=$('movement').value,say=n=>amount(d,n);
 $('scopeChoice').hidden=k!=='count';
 const partial=k==='count'&&coverage==='partial';
 $('partialHint').hidden=!partial;
 $('scopeAsk').textContent=d.name?T('Is this all your stock of {x}?',{x:L.product(d.name,d.strength)}):T('Is this all your stock of this medicine?');
 for(const b of document.querySelectorAll('[data-intent]'))b.setAttribute('aria-pressed',String(b.dataset.intent===k));
 for(const b of document.querySelectorAll('[data-coverage]'))b.setAttribute('aria-pressed',String(b.dataset.coverage===coverage));
 if(draft&&!saving&&draft.draftId&&S.read('draft')?.draftId===draft.draftId){
   S.write('review',{draftId:draft.draftId,action:k,coverage,quantity:draft.quantity,product:{...d,variant:selectedVariant},
     signature:JSON.stringify([draft.name,draft.strength,draft.form,draft.unit,draft.variant]),...Object.fromEntries(reviewFields.map(f=>[f,$(f).value]))});
 }
 const allowed=Number.isSafeInteger(q)&&(q>0||q===0&&['opening','count','reversal'].includes(k));
 const next=k==='count'?q:base+(reverse?-reverse.delta:k==='issue'?-q:q);
 const exists=k==='opening'&&moved.has(item);
 const clean=x=>x.trim().replace(/\s+/g,' ').replace(/[A-Z]/g,c=>c.toLowerCase()); // As the ledger rules compare them.
 const repeated=k==='receipt'&&clean($('ref').value)&&rows.findLast(r=>r.item===item&&r.kind==='receipt'&&!voids.has(r.seq)&&clean(r.ref)===clean($('ref').value)&&clean(r.batch)===clean($('batch').value));
 // Reversing an entry from before a count moves the balance away from what was counted.
 const counted=reverse&&reverse.kind!=='count'&&rows.findLast(r=>r.item===item&&r.kind==='count'&&r.seq>reverse.seq&&!voids.has(r.seq)&&r.quantity===r.balance);
 // Own items match without spaces, so "Glove S" finds the card "Gloves". Name that card and ask.
 const loose=s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase(),typed=draft?.name||d.name;
 const alike=prev&&own(d)&&!reverse&&U.normText(typed)===U.normText(prev.name)&&loose(typed)!==loose(prev.name);
 // The same delivery typed twice: no reference, same quantity, same card, same day. And a quantity far out of proportion.
 const again=k==='receipt'&&!reverse&&!clean($('ref').value)&&allowed&&rows.findLast(r=>r.item===item&&r.kind==='receipt'&&!voids.has(r.seq)&&r.quantity===q&&kuwaitDay(new Date(r.stamp))===today());
 const peak=k==='receipt'&&prev?rows.reduce((m,r)=>r.item===item&&!voids.has(r.seq)?Math.max(m,r.quantity||0,r.balance||0):m,0):0;
 const huge=allowed&&!reverse&&q>0&&(k==='receipt'&&prev?peak>0&&q>=peak*10:!prev&&q>=1000000);
 const approval=[alike?T('Add this to your card {x}. For a different item, change the name.',{x:display(prev)}):'',counted?T('Reverse {n} even though count {m} later confirmed {q}.',{n:L.ref(reverse.seq),m:L.ref(counted.seq),q:say(counted.quantity)}):'',repeated?T('Record a separate delivery despite matching receipt {n} ({q}).',{n:L.ref(repeated.seq),q:num(repeated.quantity)}):'',
   again&&!repeated?T('This card already has a delivery of {q} today ({n}). This one is a second delivery.',{q:say(q),n:L.ref(again.seq)}):'',
   huge?T(prev?'{q} is at least 10 times anything recorded on this card. The number is correct.':'{q} is a very large number. It is correct.',{q:say(q)}):''].filter(Boolean).join(' ');
 const check=JSON.stringify([approval,item,prev?.seq,q,k]);
 if(check!==ackKey){$('ack').checked=false;ackKey=check}
 $('ackWrap').hidden=!approval;$('ackText').textContent=approval;
 $('editTitle').textContent=titles[k]||movements[k]||T('Review stock');$('qLabel').textContent=reverse?T('Original quantity'):k==='count'?T('Quantity counted'):k==='receipt'?T('Quantity received'):k==='issue'?T('Quantity used'):movements[k]||T('Quantity');
 $('before').textContent=say(base);$('after').textContent=k&&!partial&&allowed&&Number.isSafeInteger(next)?say(next):'';
 const gap=k==='count'&&coverage&&!partial&&allowed&&prev?q-base:0;$('diff').hidden=!gap;$('diff').textContent=gap?signed(gap):'';
 // A full count against a card: the two numbers side by side, as bars, with the difference in words.
 const compare=k==='count'&&coverage==='full'&&allowed&&!!prev;
 // A difference of a tenth of the ledger balance or more is not saved without a reason.
 const big=compare&&!!gap&&Math.abs(gap)*10>=base,needWhy=big&&!$('comment').value.trim();
 $('countReason').hidden=k!=='count'||!!draft&&!coverage||compare&&!gap&&!$('comment').value.trim();
 $('whyAsk').textContent=T(big?'Why is it different? A reason is needed.':'Why is it different? (optional)');
 $('comment').placeholder=T(compare&&gap?'Or type the reason':'Reason for the difference or recount');
 $('recon').hidden=!compare;$('editor').classList.toggle('compared',compare);
 // Until the question is answered there is no balance to show and nothing to tick.
 $('editor').classList.toggle('unanswered',k==='count'&&!coverage&&!!draft);
 if(compare){
  const top=Math.max(base,q,1),w=n=>Math.max(n?3:0,Math.round(n/top*100)),off=Math.abs(gap),share=base?off/base*100:0;
  const pct=share&&share<0.1?'<0.1':String(Math.round(share*10)/10);
  $('recon').className=gap?gap<0?'short':'over':'match';
  $('recon').innerHTML='<div class="reconHead">'+icon(gap?'count':'check')+'<span><b>'+text(gap?T(gap<0?'{q} short':'{q} over',{q:say(off)}):T('Matches the ledger'))+'</b>'+
   '<small>'+text(gap?base?T('{p}% of the ledger balance',{p:L.ltr(pct)}):T('The ledger says none'):T('Nothing to correct.'))+'</small></span></div>'+
   '<div class="reconBars"><span>'+T('Ledger')+'</span><i><u style="width:'+w(base)+'%"></u></i><b class="num">'+num(base)+'</b>'+
   '<span>'+T('Counted')+'</span><i><u class="mine" style="width:'+w(q)+'%"></u></i><b class="num">'+num(q)+'</b></div>'+
   (gap&&draft?'<div class="reconActs"><button type="button" class="outline" id="recount">'+icon('undo')+T('Count again')+'</button>'+(big&&gap<0?'<button type="button" class="outline" id="asReceipt">'+icon('in')+T('It was a delivery')+'</button>':'')+'</div>':'');
 }
 $('whyWrap').hidden=!compare||!gap;
 if(compare&&gap){
  const reasons=[...(gap<0?['Used, not recorded','Expired or damaged','Earlier count was wrong']:['Delivery not recorded','Returned to stock','Earlier count was wrong']),'Not explained yet'];
  const now=$('comment').value.trim();
  $('whyChips').innerHTML=reasons.map(r=>'<button type="button" data-why="'+text(T(r))+'" aria-pressed="'+(now===T(r))+'">'+text(T(r))+'</button>').join('');
 }
 const movedDuring=draft&&k==='count'&&prev&&(draft.baseline==null||prev.seq>draft.baseline);
 const signature=JSON.stringify([key(d),k,q,prev?.seq,coverage,selectedVariant]);
 if(signature!==verifyKey){$('verifyProduct').checked=false;verifyKey=signature}
 const sizes=draft?.sizes?.reduce((a,b)=>a===''?String(b):T('{a} or {b}',{a,b}),'');
 const label=d.name?display(d):lower(description(d));
 $('confirmCard').hidden=!draft||!!prev&&!!$('known').value;
 $('confirmCard').textContent=T(prev?'Existing card: {x}':'New card: {x}',{x:label});
 $('verifyWrap').hidden=!draft||!k||partial||k==='count'&&!coverage;
 $('verifyText').textContent=(movedDuring?T('Stock changed or the starting balance is unknown. Recheck this count.')+' ':'')+
   (draft?.needsCheck?T('Product changed. Recheck the pack size and extras.')+' ':'')+
   (draft?.sizeChange?T('Pack size changed: {a} at the last count, {b} now.',draft.sizeChange)+' ':'')+
   (sizes?T('I verified the product and quantity, {sizes} per pack.',{sizes}):T('I verified the product and quantity.'));
 const msg=reverse&&!$('note').value.trim()?'Write the reason for the reversal.':!k?'Choose Physical count or Received.':k==='count'&&!coverage?'Answer whether this is all your stock.':partial?'Section subtotal only. No difference or balance change will be logged.':draft?.requireForm&&(!d.form||U.normText(d.form)==='other')?'Enter the dosage form printed on the pack.':!selected&&same.length>1?'Multiple matching cards. Select the correct stock card.':invalidVariant?'Select the product form or brand.':!selected&&U.conflict(v,d.strength)?'Check strength. This matches another product option.':wrongForm||(!selected&&v&&v.kind!=='unit'&&d.unit!==v.kind)?'The unit or dosage form does not match the selected product.':!reverse&&!own(d)&&U.placeholder(d.strength)?'Enter the strength on the pack.':exists?'This stock card already has movements. Choose Stock received for a delivery.':raw&&!allowed?'Enter a valid whole quantity.':next<0?'Insufficient stock. This would create a negative balance.':allowed&&!Number.isSafeInteger(next)?'Result exceeds the allowed quantity.':draft&&d.unit!==draft.unit?'The unit differs from the calculator. Check the stock card.':'';
 $('explanation').textContent=(msg?T(msg):k==='count'?!allowed?T('The balance will be set to what you counted.'):!prev?T('This starts the card at {q}.',{q:say(q)}):q===base?T('The count matches. The balance stays {q}.',{q:say(base)}):T('The balance will change from {a} to {q}. Difference: {d}.',{a:num(base),q:say(q),d:signed(q-base)+' '+unitOf(d,Math.abs(q-base))}):T(k==='receipt'?'Only enter newly delivered stock.':k==='opening'?'Enter existing stock once, before the first receipt.':reverse?'A correction is added. The original entry stays on the log.':'This quantity will be deducted from the balance.'))+(repeated?' '+T('This reference and batch already appear on this card. Check for a duplicate.'):'')+(draft&&!msg&&allowed&&!$('verifyProduct').checked&&(!approval||$('ack').checked)?' '+T('Tick the box below to save.'):'');
 $('post').textContent=saving?T('Saving…'):partial&&draft?T('Count the next place'):labels[k]||T('Choose an action');
 $('post').disabled=saving||!!msg||!allowed||!!approval&&!$('ack').checked||!!draft&&!$('verifyProduct').checked||needWhy;
 if(partial&&draft)$('post').disabled=saving;
 $('editForm').noValidate=!!(partial&&draft);
 return {...d,coverage:k==='count'?coverage:undefined,update:k==='count'?true:undefined,prior:prev?.seq||0,kind:k,quantity:q,ref:$('ref').value.trim(),batch:$('batch').value.trim(),expiry:$('expiry').value,note:reverse?$('note').value.trim():[draft&&draft.quantity===q?draft.note:'',k==='count'?$('comment').value.trim():''].filter(Boolean).join(' '),reversed:reverse?.seq,token:ticket,confirmReceipt:repeated?.seq};
}
$('known').onchange=()=>{const c=rows.find(r=>r.seq===Number($('known').value));setItem(c||draft);lockCard();if(draft)$('unit').disabled=true;preview()};
$('unit').onchange=()=>{$('formName').value=L.form(forms[$('unit').value]);preview()};
$('drug').oninput=()=>{const name=catalogNames.get($('drug').value);if(name)$('drug').value=name;$('strength').value='';selectedVariant='';suggest(true)};
$('editForm').oninput=()=>{$('problem').textContent='';preview()};
$('editForm').onchange=e=>{if(e.target===$('movement'))coverage='';preview()};
$('cancel').onclick=$('discard').onclick=()=>{if(!saving)$('editor').close()};
$('editor').oncancel=e=>{if(saving)e.preventDefault()};
$('editor').addEventListener('close',()=>{$('returnReview').hidden=!S.read('tally')||!!S.read('pending')});
$('paperWords').onclick=()=>PharmacyGuide.open('words');
$('returnCount').onclick=()=>window.editStockCalculation?.();
// The count sheet closes without a new page: the list then shows what is unfinished.
document.addEventListener('close',e=>{if(e.target.id==='stockDialog'&&ready&&!$('editor').open)render()},true);
$('returnReview').onclick=()=>{
 const transfer=S.read('tally');
 if(!transfer){$('returnReview').hidden=true;return}
 open('',cardOf(transfer),transfer);
};
// Keep the submitted payload immutable while the result is unknown. A retry
// always uses the original server token, never a fresh transaction.
async function request(payload){
 const {status,data:result}=await StockStore.post(payload);
 if(status!==200||!Object.hasOwn(result,'seq')){
   const error=new Error(result.error||'Save not confirmed.');
   error.definite=status===409||status===400;throw error;
 }
 return result.seq;
}
function pendingView(p){
 $('uncertain').hidden=!p;
 $('returnReview').hidden=!!p||!S.read('tally');
 if(p){
   const a=p.payload;
   $('pendingText').textContent=T('{kind}, {card}, {n}. Check this entry before making another. A retry sends the same entry only.',{kind:movements[a.kind],card:display(a),n:num(a.quantity)});
   $('uncertain').scrollIntoView({block:'nearest'});
 }
}
async function confirmed(p,seq){
 const d=p.payload;
 if(d.kind==='count'&&d.coverage==='full')S.counted(d,today());
 if(p.draftId&&S.read('draft')?.draftId===p.draftId){
   if(p.sizes?.length)S.pack(d,p.sizes);
   if(p.layout)S.shape(d,p.layout);
   if(p.strip)S.strip(d,p.strip);
   S.reset();
 }
 if(p.legacy)S.reset();
 S.clear('pending');pendingView(null);draft=null;
 $('editor').close();
 const ok=await reload(T({receipt:'Received, {n}.',opening:'Balance saved, {n}.',count:'Count saved, {n}.',reversal:'Reversal saved, {n}.',issue:'Used, {n}.'}[d.kind],{n:L.ref(seq)}));
 if(ok){
  backToCards=true;keepNotice=true;switchTo(true,rows.find(r=>r.seq===seq)?.item||key(d));scrollTo(0,0);$('notice').focus({preventScroll:true});
  const ref=d.ref||'';
  const saved=rows.find(x=>x.seq===seq);if(saved)$('notice').textContent+=' '+T('Balance {q}.',{q:amount(saved,saved.balance)});
  // While a stock-take is running, the next medicine to count follows every save, a delivery or a use too.
  const r=round(),after=r.done.length&&(p.draftId&&d.kind==='count'||['receipt','issue'].includes(d.kind))?r.next:null;
  nextStep(after?{label:T('Count next: {x}',{x:display(after)}),go:()=>window.countStockCard?.(after)}:p.draftId?{label:T('Count next'),go:()=>$('countNav').click()}:
   d.kind==='receipt'?{label:T('Receive another'),go:()=>{open('receipt',null);if($('editor').open&&ref){$('ref').value=ref;$('optional').open=true;preview()}}}:null);
 }
}
async function submitSaved(p,check=false,retry=false){
 if(saving)return;
 saving=true;$('retrySave').disabled=true;$('post').disabled=true;$('post').textContent=T('Saving…');$('entryContent').inert=true;
 try{
   if(check){
     const seq=await request({kind:'checkSave',token:p.payload.token});
     if(seq)return await confirmed(p,seq);
     if(!retry){pendingView(p);return}
   }
   const seq=await request(p.payload);
   if(!seq)throw Error('No entry number');
   await confirmed(p,seq);
 }catch(err){
   if(err.definite){
     S.clear('pending');pendingView(null);
     if($('editor').open){
       $('problem').textContent=L.error(err.message);$('problem').scrollIntoView({block:'nearest'});
     }else notice(L.error(err.message)+' '+T('Refresh and review your count.'),true);
   }else{
     $('editor').close();pendingView(p);
     notice(T(StockStore.mode==='device'?'The phone did not confirm the save. Check that it has free space, then tap Check and retry. Until it is saved, keep Habba open and write the entry on paper.':'Connection interrupted. Check the saved entry before retrying.'),true);
   }
 }finally{
   saving=false;$('retrySave').disabled=false;$('entryContent').inert=false;
   if($('editor').open)preview();
 }
}
$('retrySave').onclick=()=>{const p=S.read('pending');if(p)submitSaved(p,true,true)};
// Return on the phone keyboard goes to the next box. Only the button saves.
$('editForm').addEventListener('keydown',e=>{
 if(e.key!=='Enter'||e.isComposing||!e.target.matches('input:not([type=checkbox])'))return;
 e.preventDefault();
 const boxes=[...$('entryContent').querySelectorAll('input:not([type=checkbox]),select')].filter(x=>!x.disabled&&x.offsetParent),next=boxes[boxes.indexOf(e.target)+1];
 if(next)next.focus();else e.target.blur();
});
// Keep the keyboard where it is while a button below it is tapped, so the button cannot move away.
for(const id of ['editForm','limitForm'])$(id).querySelector('.editActions').addEventListener('mousedown',e=>e.preventDefault());
$('editForm').onsubmit=async e=>{
 e.preventDefault();if(saving||!ready||S.read('pending'))return;
 if(draft&&$('movement').value==='count'&&coverage==='partial'){editCalculation(true);return}
 const d=preview();if($('post').disabled)return;
 if(!d.name||!d.strength&&!own(d)||!d.form||reverse&&!d.note){$('problem').textContent=T('Complete all required fields.');return}
 if(draft&&draft.draftId!==S.read('draft')?.draftId){$('problem').textContent=T('Count changed. Reopen the calculator.');return}
 // The terms are accepted when Habba opens. Asked here only if that did not happen.
 if(!PharmacyTerms.accepted()&&!await PharmacyTerms.gate())return;
 const p={payload:d,draftId:draft?.draftId,sizes:draft?.sizes,strip:draft?.strip,layout:draft?.layout,legacy:!!draft&&!draft.draftId};
 if(!S.write('pending',p)){$('problem').textContent=T('Enable tab storage before saving.');return}
 await submitSaved(p);
};
$('paper').onclick=()=>{$('moreMenu').open=false;
 const phone=window.PharmacyPhone;if(!phone){window.print();return}
 preparePrint();
 // Let the full table be laid out first.
 requestAnimationFrame(()=>requestAnimationFrame(()=>phone.print('Habba').catch(()=>notice(T('Could not open the print screen.'),true))));
};
// The printed table is only made when it is needed.
function preparePrint(){
 document.querySelector('#ledgerMain>.printOnly')?.remove();
 const list=(paperMode?rows:filtered()).slice().reverse();if(list.length)$('ledgerMain').insertAdjacentHTML('beforeend',printTable(list));
}
addEventListener('beforeprint',preparePrint);
// The app can stay open for days: "Today" and the expiry dates must follow the calendar.
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(ready&&drawnDay!==kuwaitDay(new Date()))render();tidy()});
$('csv').onclick=()=>{$('moreMenu').open=false;exportRows(paperMode?rows:filtered())};
function exportRows(records){
 const cells=[['Entry','Kuwait time','Medication','Strength','Form','Unit','Transaction','Stock received','Other change','Physical count','Running balance','Batch','Expiry','Reference','Notes','Reversed entry','Profile','Paper status','Paper status time'].map(h=>T(h)),...records.map(r=>[r.seq,time(r.stamp),r.name,r.strength,L.form(r.form),units[r.unit],moveOf(r),r.kind==='receipt'?r.quantity:'',r.kind!=='receipt'&&(r.kind!=='count'||r.delta&&!firstCount(r))?r.delta:'',r.kind==='count'?r.quantity:'',r.balance,r.batch,r.expiry,r.ref,L.plain(L.note(r.note,r.unit)),r.reversed||'',actorOf(r),T(paperState.get(r.seq)?.copied?'Copied to paper':'Awaiting paper'),paperState.get(r.seq)?time(paperState.get(r.seq).stamp):''])];
 const quote=v=>'"'+(typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'":'')+String(v).replace(/"/g,'""')+'"';
 const file='\ufeff'+cells.map(row=>row.map(quote).join(',')).join('\r\n'),name='habba-stock-'+kuwaitDay(new Date())+'.csv';
 // A phone app has no downloads: hand the file to the phone's share screen.
 if(window.PharmacyPhone){PharmacyPhone.share(name,file).catch(()=>notice(T('Could not open the share screen. Nothing was exported.'),true));return}
 const url=URL.createObjectURL(new Blob([file],{type:'text/csv;charset=utf-8'}));
 const link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);
 notice(T(records.length===1?'1 entry exported to {file}.':'{n} entries exported to {file}.',{n:num(records.length),file:L.iso?L.iso(name):name}));
}
async function start(){
 let erased=false;try{erased=!!sessionStorage.getItem('erased');sessionStorage.removeItem('erased')}catch{}
 if(!await reload(erased?T('Everything was erased.'):''))return;
 tidy();
 const pending=S.read('pending');pendingView(pending);
 if(pending){await submitSaved(pending,true);return}
 if(new URL(location.href).searchParams.get('review')==='1'){
  const d=JSON.parse(sessionStorage.getItem('personal-tally')||'null');
  if(d&&Object.hasOwn(units,d.unit)&&Number.isSafeInteger(d.quantity)){
   open('',cardOf(d),d);
  }else notice(T('No pending calculator count. Start a new calculation.'),true);
  window.history.replaceState(null,'',location.pathname);
 }
}
$('reviewOnly').hidden=!meds.length;
// On the phone, unfinished work is first restored from the device database.
(S.ready?S.ready.then(start):start()).finally(async()=>{
 const splash=typeof PharmacySplash!=='undefined';
 if(PharmacyTerms.accepted())PharmacyGuide.start({review:$('editor').open,pending:!!S.read('pending'),draft:!!S.read('draft')});
 if(splash)PharmacySplash.ready(); // The splash leaves above whatever is open.
 if(PharmacyTerms.accepted())return;
 // First use: the terms come first, once the splash has gone, then the welcome tour.
 for(let i=0;splash&&PharmacySplash.active&&i<60;i++)await new Promise(r=>setTimeout(r,100));
 await PharmacyTerms.gate();
 PharmacyGuide.start({review:$('editor').open,pending:!!S.read('pending'),draft:!!S.read('draft')});
});
window.addEventListener('pageshow',e=>{if(e.persisted&&!document.documentElement.classList.contains('locked')){
  if($('editor').open&&draft)$('editor').close();
  if(!$('editor').open)start()
 }});
})();
