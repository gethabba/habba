/* Number fields: the first digit typed replaces the old value. On touch screens
   this is done without selecting the text, because a selection makes Android and
   iOS show a Cut / Copy / Select all bar over the controls above the field.
   The field is tinted while the next digit will replace its value. */
const TypeOver = (() => {
  const touch=()=>typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
  const replacing=new Set(['insertText','insertCompositionText','insertReplacementText','insertFromPaste','insertFromDrop']);
  function arm(field){
    if(!touch()){field.select();return}
    field.classList.add('typeOver');
    const end=field.value.length;try{field.setSelectionRange(end,end)}catch{}
    if(field.dataset.typeOver)return;
    field.dataset.typeOver='1';
    field.addEventListener('beforeinput',e=>{
      if(!field.classList.contains('typeOver'))return;
      field.classList.remove('typeOver');
      // The tap may have left the caret inside the number: Backspace removes the last digit.
      if(e.inputType==='deleteContentBackward'&&e.cancelable){
        e.preventDefault();field.value=field.value.slice(0,-1);
        field.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:e.inputType,data:null}));return;
      }
      if(!replacing.has(e.inputType))return;
      // Safari drops the digit if the value is cleared just before it lands, so
      // place it here. A composing keyboard cannot be cancelled and still inserts its own text.
      if(e.cancelable&&typeof e.data==='string'){
        e.preventDefault();
        field.value=field.maxLength>0?e.data.slice(0,field.maxLength):e.data;
        field.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:e.inputType,data:e.data}));
      }else field.value='';
    });
    // A second tap in the field means "edit what is there".
    field.addEventListener('pointerdown',()=>{if(field.ownerDocument?.activeElement===field)field.classList.remove('typeOver')});
    field.addEventListener('blur',()=>field.classList.remove('typeOver'));
  }
  // iPhone places the caret after the tap, sometimes before the first digit, where Backspace
  // does nothing. Keep it at the end until the first key.
  if(typeof document!=='undefined')document.addEventListener('selectionchange',()=>{
    const f=document.activeElement;
    if(!f?.classList?.contains('typeOver'))return;
    const end=f.value.length;
    if(f.selectionStart!==end||f.selectionEnd!==end)try{f.setSelectionRange(end,end)}catch{}
  });
  // An Arabic keyboard types ١٢٣. Show 0-9 in number fields, like the totals and the packs.
  function western(field,e){
    if(e?.isComposing||!/[٠-٩۰-۹]/.test(field.value))return;
    const at=field.selectionStart;field.value=StockMath.digits(field.value);
    try{field.setSelectionRange(at,at)}catch{}
  }
  if(typeof document!=='undefined')document.addEventListener('input',e=>{if(e.target.matches?.('input[inputmode=numeric]'))western(e.target,e)},true);
  return {arm,western};
})();

/* Quantity arithmetic is independent of the atlas and never interprets medicine strengths. */
const StockMath = (() => {
  const singles = ['tube','drops','unit','bottle','inhaler','box'];
  function digits(s){
    return String(s??'').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<'۰'?1632:1776)));
  }
  // The same physical position always has the same key. Whole rows, columns
  // and individual taps therefore share a single, deduplicated set of gaps.
  function toggle(removed,rows,cols,layers,layer,row,col){
    const cells=[];
    for(let z=layer||1;z<=(layer||layers);z++)
      for(let y=row||1;y<=(row||rows);y++)
        for(let x=col||1;x<=(col||cols);x++)cells.push((z-1)*rows*cols+(y-1)*cols+x-1);
    const fill=cells.every(i=>removed.has(i));
    for(const i of cells)if(fill)removed.delete(i);else removed.add(i);
  }
  function layout(n){return [n.groups,n.count,n.layers].map(String).join('x')}
  // Bound the number of buttons and the size of each undo snapshot.
  function canMap({groups,count,layers}){
    return groups>0n&&count>0n&&layers>0n&&groups<=500n&&count<=500n&&
      groups*count<=3600n&&layers<=120n&&groups*count*layers<=120000n;
  }
  function calculate(kind, values) {
    const single=singles.includes(kind), n={},errors={};
    let missing=false;
    for(const k of ['count','size','groups','layers','extra','loose']){
      if(single&&(k==='size'||k==='extra')){n[k]=k==='size'?1n:0n;continue}
      const s=digits(values[k]).trim();
      if(!s){
        if(k==='groups'||k==='layers')n[k]=1n;
        else if(k==='loose'||k==='extra')n[k]=0n;
        else missing=true;
      }else if(!/^[0-9]+$/.test(s))errors[k]='whole';
      else if(s.length>9)errors[k]='length';
      else if(k==='layers'&&BigInt(s)===0n)errors.layers='height';
      else if(k==='size'&&BigInt(s)===0n)errors[k]='positive';
      else n[k]=BigInt(s);
    }
    const capacity=n.count!==undefined&&n.groups!==undefined&&n.layers!==undefined
      ? n.count*n.groups*n.layers : undefined;
    n.gaps=BigInt(values.positions?.size??0);
    if(n.gaps<0n||capacity!==undefined&&(n.gaps>capacity||n.gaps&&values.shape&&values.shape!==layout(n)))errors.gaps='capacity';
    const boxes=capacity!==undefined&&n.extra!==undefined&&!errors.gaps?capacity-n.gaps+n.extra:undefined;
    n.open=BigInt(values.open?.size||0);n.remaining=0n;
    if(n.open){
      if(values.shape!==layout(n)||!canMap(n))errors.gaps='capacity';
      if(single||!n.size||String(n.size)!==values.openSize)errors.open='size';
      for(const [id,left] of values.open){
        if(!Number.isInteger(id)||id<0||id>=capacity||values.positions?.has(id))errors.gaps='capacity';
        if(!Number.isSafeInteger(left)||left<1||left>=n.size)errors.open='size';
        else n.remaining+=BigInt(left);
      }
    }
    // Opened boxes counted outside the shelf map (Boxes, Cartons). Each one replaces one of the boxes typed
    // and is never added on top: it leaves the full boxes and adds only what is left in it.
    const loose=Array.isArray(values.openBoxes)?values.openBoxes:[];
    if(loose.length&&!n.open){
      if(single||!n.size)errors.boxes='size';
      for(const b of loose){
        if(!Number.isSafeInteger(b?.left)||b.left<1||n.size&&b.left>=n.size)errors.boxes='size';
        else n.remaining+=BigInt(b.left);
      }
      n.open=BigInt(loose.length);
      if(boxes!==undefined&&n.open>boxes)errors.boxes??='count';
    }
    const result={errors,missing,boxes,n,capacity};
    if(!missing&&!Object.keys(errors).length)result.total=(boxes-n.open)*n.size+n.remaining+n.loose;
    return result;
  }
  function suggest(form){
    const f=String(form||'').toLowerCase();
    if(/;| or |\//.test(f))return 'unit';
    if(/eye drop|ophthalmic solution/.test(f))return 'drops';
    if(/cream|ointment/.test(f))return 'tube';
    if(/\bpens?\b/.test(f))return 'pen';
    if(/patch|transdermal/.test(f))return 'patch';
    if(/tablet/.test(f))return 'tablet';
    if(/capsule/.test(f))return 'capsule';
    if(/inhaler/.test(f))return 'inhaler';
    if(/sachet/.test(f))return 'sachet';
    if(/syrup|shampoo/.test(f))return 'bottle';
    return 'unit';
  }
  // Use the selected card title, not its list of alternative brands or shelf notes.
  function itemName(item,brand=item?.title){
    const generic=String(item?.generic||'').trim(),title=String(brand||'').trim();
    if(!generic)return title;
    if(!title||item.genericLabel||generic.toLowerCase()===title.toLowerCase())return generic;
    return generic+' ('+title+')';
  }
  // Section-local drafts. Only the visible fields participate in calculate().
  // Pack sizes and loose stock are not interchangeable across counting units.
  function switchUnit(values,from,to){
    if(from===to)return;
    const {size,extra,loose}=values;
    const saved=values.unitDrafts??=new Map();
    if(size||extra||loose)saved.set(from,{size,extra,loose});
    else saved.delete(from);
    Object.assign(values,saved.get(to)??{size:'',extra:'',loose:''});
    saved.delete(to);
    for(const shelf of [values,...Object.values(values.layouts??{})]){
      const cache=shelf.openDrafts??=new Map();
      if(shelf.open?.size||shelf.openBoxes?.length)cache.set(from,{open:shelf.open,openSize:shelf.openSize,shape:shelf.shape,openBoxes:shelf.openBoxes});
      const old=cache.get(to);
      shelf.open=old?.open??new Map();shelf.openSize=old?.openSize;shelf.openBoxes=old?.openBoxes??[];
      if(old&&old.shape!==shelf.shape)shelf.openSize='recheck';
      if(old&&shelf.positions.size)for(const id of shelf.positions)shelf.open.delete(id);
      cache.delete(to);
    }
  }
  // How the stock is packed: 'cartons' (cartons x boxes x units), 'boxes' (boxes x units, no
  // carton level) or 'rows' (rows x columns x layers). Each keeps its own numbers, so switching
  // back and forth never loses what was typed. A layout seen for the first time starts from the
  // same quantity when that is certain; a layered or incomplete shelf never is.
  const shelfKeys=['groups','count','layers','showLayers','positions','shape','mapView','open','openSize','openDrafts','openBoxes'];
  function switchLayout(values,from,to){
    if(from===to)return;
    const now=Object.fromEntries(shelfKeys.map(k=>[k,values[k]]));
    const stash=values.layouts??={};
    stash[from]=now;
    let next=stash[to];delete stash[to];
    if(!next){
      next={groups:'1',count:'',layers:'1',positions:new Set(),shape:'',mapView:undefined,open:new Map(),openSize:undefined,openDrafts:undefined,openBoxes:[]};
      const simple=!now.positions?.size&&!now.open?.size&&/^0*1$/.test(digits(now.layers).trim()||'1');
      const g=digits(now.groups).trim()||'1',c=digits(now.count).trim();
      const product=/^[0-9]{1,9}$/.test(g)&&/^[0-9]{1,9}$/.test(c)?String(BigInt(g)*BigInt(c)):'';
      if(to==='rows'){next.groups=from==='boxes'?'1':now.groups;next.count=now.count}
      else if(to==='cartons'){if(from==='boxes'||simple){next.groups=from==='boxes'?'1':now.groups;next.count=now.count}}
      else if(simple&&product.length<=9)next.count=product==='0'?'':product;
    }
    Object.assign(values,next);
  }
  // Units left in one open pack, counted by full blister strips. Strips are never split,
  // and each group has its own strip size. Returns an integer, or null when a field is
  // not a whole number.
  // The result replaces the direct entry; the two methods are never added together.
  function stripTotal({groups=[]}={}){
    const whole=s=>{const t=digits(s).trim();return !t?0:/^[0-9]{1,9}$/.test(t)?Number(t):null};
    let sum=0;
    for(const g of groups){
      const strips=whole(g.strips),per=whole(g.per);
      if(strips===null||per===null)return null;
      if(strips&&!per)return null; // Strips without a strip size are not countable.
      sum+=strips*per;
    }
    return Number.isSafeInteger(sum)?sum:null;
  }
  // Classify a remainder for a pack of `size` units. Only 'ok' is a valid open pack.
  function openState(left,size){
    if(!Number.isSafeInteger(left)||left<0)return 'invalid';
    if(left===0)return 'empty';
    if(left===size)return 'full';
    if(left>size)return 'over';
    return 'ok';
  }
  // Fractions of a pack are offered only when they come out as whole units.
  function fractions(size){
    return [[1,4,'¼'],[1,2,'½'],[3,4,'¾']].filter(([a,b])=>size*a%b===0&&size*a/b>0&&size*a/b<size).map(([a,b,label])=>({label,left:size*a/b}));
  }
  return {itemName,calculate,canMap,digits,suggest,toggle,switchUnit,switchLayout,stripTotal,openState,fractions,single:k=>singles.includes(k)};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=StockMath;
// One editable count per tab. Store Maps/Sets losslessly, never an inferred balance.
// In the phone app every write is also copied to the device database, because the
// system may close the app (and its tab storage) while it is in the background.
// On the next start that copy is put back before either page reads a draft.
const StockSession=(()=>{
  const encode=v=>JSON.stringify(v,(_,x)=>x instanceof Map?{pairs:[...x]}:x instanceof Set?{indices:[...x]}:x);
  const decode=s=>JSON.parse(s,(_,x)=>Array.isArray(x?.pairs)?new Map(x.pairs):Array.isArray(x?.indices)?new Set(x.indices):x);
  const kept=['draft','review','tally','pending'];
  const device=typeof StockStore!=='undefined'?StockStore.drafts:null;
  let durable=!!device;
  const keep=(key,text)=>{if(device&&kept.includes(key))device.save(key,text).then(()=>{},()=>{durable=false})};
  // Which unfinished work is this window's own. Another window's copy is not this window's to remove.
  const idOf=text=>{try{const x=JSON.parse(text);return x?.draftId||x?.payload?.token}catch{}};
  const mine=()=>{try{return JSON.parse(sessionStorage.getItem('personal-mine'))||[]}catch{return []}};
  const claim=text=>{const id=idOf(text),list=mine();if(id&&!list.includes(id))sessionStorage.setItem('personal-mine',JSON.stringify([id,...list].slice(0,20)))};
  // Tab storage is current while the app runs. The device copy is used only when the
  // tab storage was lost (marker missing), and is otherwise brought up to date.
  const ready=device?(async()=>{
    try{
      const saved=await device.load(),restore=sessionStorage.getItem('personal-device')!=='1';
      for(const key of kept){
        const tab=sessionStorage.getItem('personal-'+key),copy=saved[key]??null;
        if(tab!==null){if(tab!==copy)keep(key,tab)}
        else if(copy!==null){if(restore){sessionStorage.setItem('personal-'+key,copy);claim(copy)}else if(!idOf(copy)||mine().includes(idOf(copy)))keep(key,null)}
      }
      sessionStorage.setItem('personal-device','1');
    }catch{durable=false}
  })():null;
  function read(key){try{return decode(sessionStorage.getItem('personal-'+key))}catch{return null}}
  let wiped=false;
  function write(key,data){if(wiped)return false;try{const text=encode(data);sessionStorage.setItem('personal-'+key,text);claim(text);keep(key,text);return true}catch{return false}}
  function clear(...keys){try{for(const k of keys){sessionStorage.removeItem('personal-'+k);keep(k,null)}}catch{}}
  function reset(){clear('draft','review','tally')}
  // After everything was erased: forget unfinished work and remembered pack sizes, and write
  // nothing more from this page. Language, appearance and the tutorial mark stay.
  function wipe(){
    wiped=true;
    try{for(const k of kept)sessionStorage.removeItem('personal-'+k);for(const k of Object.keys(localStorage))if(k.startsWith('personal-pack:')||k.startsWith('personal-shape:')||k.startsWith('personal-counted:')||k.startsWith('personal-strip:'))localStorage.removeItem(k)}catch{}
  }
  function pack(product,sizes){
    if(!product.name||!product.strength&&!PharmacyUnits.own(product.unit)||!product.form)return [];
    try{
      const key='personal-pack:'+PharmacyUnits.key(product);
      const list=JSON.parse(localStorage.getItem(key));
      if(sizes?.length)localStorage.setItem(key,JSON.stringify([...new Set([...sizes,...(Array.isArray(list)?list:[])])].slice(0,5)));
      if(Array.isArray(list))return list.filter(n=>Number.isInteger(n)&&n>0&&n<=999999999).slice(0,5);
    }catch{}
    return [];
  }
  // A deleted card leaves no remembered pack size behind.
  function forget(product){try{for(const k of ['pack','shape','counted','strip'])localStorage.removeItem('personal-'+k+':'+PharmacyUnits.key(product))}catch{}}
  // How a medicine was packed at its last saved count: cartons, boxes, rows or each. Never the numbers counted.
  function shape(product,layout){
    if(!product.name||!product.strength&&!PharmacyUnits.own(product.unit)||!product.form)return '';
    try{
      const key='personal-shape:'+PharmacyUnits.key(product);
      if(layout){if(['cartons','boxes','rows','each'].includes(layout))localStorage.setItem(key,layout);return layout}
      const v=localStorage.getItem(key);return ['cartons','boxes','rows','each'].includes(v)?v:'';
    }catch{}
    return '';
  }
  // The strip size of a medicine at its last saved count. Never how many strips were there.
  function strip(product,per){
    if(!product.name||!product.strength&&!PharmacyUnits.own(product.unit)||!product.form)return 0;
    try{
      const key='personal-strip:'+PharmacyUnits.key(product);
      if(per){if(Number.isInteger(per)&&per>0&&per<=9999)localStorage.setItem(key,String(per));return per}
      const v=Number(localStorage.getItem(key));return Number.isInteger(v)&&v>0&&v<=9999?v:0;
    }catch{}
    return 0;
  }
  // The day a medicine was last counted in full, for the progress of a stock-take. Never what was counted.
  function counted(product,day){
    try{
      const key='personal-counted:'+PharmacyUnits.key(product);
      if(day){if(/^\d{4}-\d\d-\d\d$/.test(day))localStorage.setItem(key,day);return day}
      const v=localStorage.getItem(key);return /^\d{4}-\d\d-\d\d$/.test(v||'')?v:'';
    }catch{}
    return '';
  }
  return {shape,counted,strip,forget,encode,decode,read,write,clear,reset,wipe,pack,ready,get durable(){return durable}};
})();
if(typeof document!=='undefined') (()=>{
  const panel=document.createElement('dialog');
  panel.id='stockDialog';panel.setAttribute('aria-labelledby','scTitle');document.body.append(panel);
  const el=id=>panel.querySelector('#sc'+id);
  const L=PharmacyLang,T=L.T;
  // Plural and singular. Arabic counts come from PharmacyLang.noun.
  const units={
    tablet:['Tablets','tablet'],pen:['Pens','pen'],tube:['Tubes','tube'],drops:['Eye drops','bottle'],unit:['Items','item'],
    capsule:['Capsules','capsule'],vial:['Vials','vial'],ampoule:['Ampoules','ampoule'],sachet:['Sachets','sachet'],
    bottle:['Bottles','bottle'],inhaler:['Inhalers','inhaler'],patch:['Patches','patch'],piece:['Pieces','piece'],box:['Boxes','box']
  };
  // What is being counted, as one menu. Caplets are counted in tablets; only the dosage form
  // changes. Own item (gloves and so on) is then counted in pieces or in boxes.
  const kinds=[['tablet','Tablets'],['capsule','Capsules'],['caplet','Caplets'],['pen','Pens'],['patch','Patches'],['tube','Tubes'],['drops','Eye drops'],
    ['vial','Vials'],['ampoule','Ampoules'],['sachet','Sachets'],['bottle','Bottles'],['inhaler','Inhalers'],['unit','Other medicine'],['own','Own item']];
  const icons={tablet:'tablet',capsule:'capsule',pen:'pen',tube:'tube',drops:'drop',patch:'patch',piece:'box',box:'box',vial:'vial',ampoule:'ampoule',bottle:'bottle',sachet:'sachet',inhaler:'inhaler'};
  const own=()=>U.own(kind);
  const choice=()=>!kindSet?'':kind==='tablet'&&caplet?'caplet':own()?'own':kind;
  const kindIcon=()=>!kindSet?'count':kind==='tablet'&&caplet?'caplet':icons[kind]||'item';
  // The packing menu. Single items (tubes, bottles) have no units inside, so their carton holds them directly.
  // 'each' is for medicines that do come in boxes but are counted one at a time (single ampoules, pens).
  const layoutOf=(row,isFlat,v)=>row?'rows':isFlat?(v.each&&!single()?'each':'boxes'):'cartons';
  const layout=()=>layoutOf(byRow,flat,values);
  // Counted directly: nothing inside to multiply by.
  const solo=()=>single()||flat&&!!values.each;
  const fmt=n=>n.toLocaleString('en-US');
  const fresh=()=>({count:'',size:'',groups:'1',layers:'1',extra:'',loose:'',shape:'',positions:new Set()});
  let kind='tablet',caplet=false,values=fresh(),medicine=null,expanded=false,copyText='',timer;
  // Nothing is chosen for the person: what is counted and how it is packed both start empty.
  let kindSet=false,layoutSet=false;
  // Opened from a stock card: what it started with, so an untouched count leaves nothing behind.
  let sameAsLast=false,given='',startedFrom=null;
  let latestNote='',byRow=false,flat=false,medName='',medStrength='',latest=null;
  const catalog=typeof meds!=='undefined'?meds:data;
  const U=PharmacyUnits,S=StockSession;
  let draftId='',baseline=null,needsCheck=false,priorProduct='',working=false,storageOK=true,started=0;
  // A count opened from a stock card belongs to that card for as long as its name, strength and unit are unchanged:
  // it keeps the card's own dosage form and unit, so it is compared with that card and never starts a second one.
  const onCard=()=>startedFrom&&medName===startedFrom.name&&medStrength===startedFrom.strength&&kind===startedFrom.kind?startedFrom:null;
  const identity=()=>onCard()?{name:medName.trim(),strength:medStrength.trim(),form:startedFrom.form,unit:startedFrom.unit}:({name:chosen()?.title||medName.trim(),strength:medStrength.trim(),form:kind==='tablet'&&caplet?'Caplet':U.formOf(chosen(),kind),unit:kind});
  const stockNames=new Map(),ambiguous=new Set();
  for(const d of catalog){
    const label=StockMath.itemName(d);
    if(stockNames.has(label))ambiguous.add(label);
    stockNames.set(label,d);
  }
  function keep(){
    if(!working||!draftId||S.read('pending'))return;
    const untouched=!!onCard();
    if(!hasWork()&&(untouched||!medStrength)&&(untouched||!medName.trim()||!byRow&&!flat&&medicine&&medName===medicine.title&&kind===StockMath.suggest(medicine.form))){
      if(S.read('draft')?.draftId===draftId)S.reset();
      return;
    }
    storageOK=S.write('draft',{draftId,started,baseline,needsCheck,priorProduct,startedFrom,sameAsLast,given,stamp:Date.now(),kind,kindSet,layoutSet,caplet,sections,currentSection,expanded,variant,medName,medStrength,originalName,medicineId:medicine?.id,
      grid:gaps.open?{empty:draft,opened,view,info}:null});
    if(el('SaveWarning'))el('SaveWarning').hidden=storageOK;
  }
  // Compared when the product row is closed, not at every letter. Filling in a name, strength
  // or form that was empty is not a change of product.
  function trackProduct(){
    const p=identity(),now=[p.name,p.strength,p.form].map(x=>U.normText(x)),before=priorProduct.split('|');
    if(priorProduct&&now.some((x,i)=>before[i]&&before[i]!==x)&&(before[0]||before[1])&&sections.some(s=>s.values.size||s.values.extra||s.values.loose||s.values.openBoxes?.length||s.values.open?.size||s.values.unitDrafts?.size))needsCheck=true;
    priorProduct=now.join('|');
  }
  function captureStart(){
    const id=draftId;
    StockStore.revision().then(({data:d})=>{
      if(draftId===id&&working&&Number.isSafeInteger(d.revision)){baseline=d.revision;keep()}
    }).catch(()=>{});
  }
  function restore(s,opts=null){
    ({draftId,started,baseline,needsCheck,priorProduct,kind,sections,currentSection,expanded,variant,medName,medStrength,originalName}=s);caplet=kind==='tablet'&&!!s.caplet;
    medicine=catalog.find(d=>d.id===s.medicineId)||null;
    startedFrom=s.startedFrom?.item?s.startedFrom:null;sameAsLast=!!s.sameAsLast;given=s.given||'';
    kindSet=s.kindSet??true;layoutSet=s.layoutSet??true;
    // A draft from before the packing menu kept one other layout instead of one per layout.
    for(const s of sections)if(s.values.otherLayout){s.values.layouts={[s.byRow?'cartons':'rows']:s.values.otherLayout};delete s.values.otherLayout}
    ({values,byRow}=sections[currentSection]);flat=!byRow&&!!sections[currentSection].flat;
    S.clear('tally');working=true;draw();panel.scrollTop=0;
    if(s.grid)editGaps(s.grid);
    if(opts?.next)nextPlace(opts);
  }
  // A section in which nothing was typed. Only such a section may ever be dropped without asking.
  const untouched=s=>{const v=s.values;return totalFor(s)===undefined&&!v.count&&!v.extra&&!v.loose&&!v.positions?.size&&!v.open?.size&&!v.openBoxes?.length&&v.groups==='1'&&v.layers==='1'};
  const counted=()=>sections.length>1?sections.filter(s=>!untouched(s)):sections;
  // After "No, only part": what is counted stays, and a new empty section is ready for the next place.
  function nextPlace(opts){
    if(!medName.trim()&&opts.name){medName=opts.name;medStrength=opts.strength||'';originalName=U.normText(medName)}
    const empty=sections.findIndex(untouched);
    if(empty>=0&&sections.length>1)navigate(empty);
    else if(incomplete()<0&&sections.length<12){const last=sections[sections.length-1];sections.push({values:{...fresh(),size:last.values.each?'':last.values.size},byRow:last.byRow,flat:last.flat});navigate(sections.length-1)}
    else{draw();return}
    el('Message').textContent=T('Section {n} is kept. Count the next place here.',{n:sections.length-1});
    firstField()?.focus({preventScroll:true});
  }
  let sections=[],currentSection=0,variant='',originalName='';
  const totalFor=section=>StockMath.calculate(kind,section.values).total;
  function saveSection(){
    sections[currentSection]={values,byRow,flat};
  }
  function hasWork(){
    const filled=v=>v&&(v.count||v.positions.size||v.groups!=='1'||v.layers!=='1');
    return sections.length>1||!!(values.size&&!values.each&&values.size!==given||values.extra||values.loose||values.openBoxes?.length||values.unitDrafts?.size||filled(values)||Object.values(values.layouts??{}).some(filled));
  }
  // Use an in-app confirmation only for destructive operations.
  function ask(question,action){
    const box=document.createElement('dialog');
    box.id='scConfirm';box.setAttribute('aria-labelledby','scQuestion');
    box.innerHTML='<form method="dialog"><p id="scQuestion"></p><button value="cancel" autofocus>'+T('Cancel')+'</button><button value="ok"></button></form>';
    box.querySelector('p').textContent=question;
    box.querySelector('[value="ok"]').textContent=action;
    panel.append(box);
    return new Promise(resolve=>{
      box.onclose=()=>{box.remove();resolve(box.returnValue==='ok'&&panel.open)};
      box.showModal();
    });
  }
  const available=()=>{
    if(own())return [];
    const list=U.variants(catalog,medName);
    return medicine&&U.normText(medName)===U.normText(medicine.title)?list.filter(v=>v.id===medicine.id):list;
  };
  const chosen=()=>available().find(v=>v.code===variant);
  // The displayed name is not a new inventory key. Lookups, checks and ledger
  // transfers continue to use the original catalogue title and variant code.
  function displayName(v){
    const title=v?.title||medName.trim();
    return medicine&&U.normText(medName)===U.normText(medicine.title)
      ?StockMath.itemName(medicine,title):title;
  }
  // Always in English: this becomes the saved note. PharmacyLang.note shows it in Arabic.
  function describe(s){
    const {n,boxes,total}=StockMath.calculate(kind,s.values);
    if(total===undefined)return 'Incomplete';
    // Plain words for the saved note, e.g. "4 rows × 6 columns × 20 layers, 2 missing, 1 open with 17 tablets left. 117 full packs of 28."
    // Boxes alone need no first part: "96 packs of 28." Notes saved earlier began "Shelf 4 × 6 × 20".
    const many=(x,one)=>fmt(x)+' '+one+(x===1n?'':'s');
    let shape=s.byRow?many(n.groups,'row')+' × '+many(n.count,'column')+' × '+many(n.layers,'layer'):s.flat?(n.extra||n.open?fmt(n.count)+' boxes':''):fmt(n.groups)+(n.groups===1n||n.groups===1?' carton of ':' cartons of ')+fmt(n.count);
    if(n.gaps)shape+=', '+fmt(n.gaps)+' missing';
    if(n.extra)shape+=', '+fmt(n.extra)+' extra';
    if(n.open)shape+=', '+fmt(n.open)+' open with '+fmt(n.remaining)+' '+unitEnglish(n.remaining)+' left';
    const full=boxes-n.open;
    return (shape?shape+'. ':'')+fmt(full)+(single()||s.flat&&s.values.each?' '+unitEnglish(full):(n.open?' full':'')+(String(full)==='1'?' pack of ':' packs of ')+fmt(n.size))+(n.loose?', plus '+fmt(n.loose)+' loose':'')+'.';
  }
  function navigate(i){
    currentSection=i;({values,byRow}=sections[i]);flat=!byRow&&!!sections[i].flat;expanded=!!(values.loose||values.extra);
    draw();
    panel.scrollTop=0;
  }
  const incomplete=()=>sections.findIndex(s=>totalFor(s)===undefined);
  function renderList(){
    const many=sections.length>1;
    el('Place').hidden=!many;
    el('Add').hidden=sections.length>=12||!chosen2();el('Add').disabled=totalFor(sections[currentSection])===undefined;
    el('RemoveMenu').hidden=!many;el('RemoveMenu').lastChild.textContent=T('Remove section {n}',{n:currentSection+1});
    if(!many)return;
    const total=totalFor(sections[currentSection]);
    el('PlaceName').textContent=T('Section {n} of {m}',{n:currentSection+1,m:sections.length});
    el('PlaceSum').textContent=total===undefined?T('Incomplete'):amount(total);
    el('PlaceSum').classList.toggle('scOpenEnd',total===undefined);
    // The arrows stop at the ends, so nobody edits section 1 believing it is a new one.
    el('Prev').disabled=!currentSection;el('After').disabled=currentSection===sections.length-1;
  }
  function showList(){
    const box=document.createElement('dialog');box.id='scSectionList';box.setAttribute('aria-labelledby','scListTitle');
    box.innerHTML='<div class="scHead"><h2 id="scListTitle">'+T('Sections')+'</h2><button class="scX" data-shut aria-label="'+T('Close')+'"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button></div><div class="scListRows"></div>';
    sections.forEach((part,i)=>{
      const button=document.createElement('button'),total=totalFor(part);
      button.dataset.section=i;button.setAttribute('aria-pressed',String(i===currentSection));
      const words=document.createElement('span'),name=document.createElement('b'),what=document.createElement('small'),sum=document.createElement('strong');
      name.textContent=T('Section {n}',{n:i+1});what.textContent=total===undefined?T('Incomplete'):L.note(describe(part),kind);
      sum.textContent=total===undefined?'':fmt(total);if(total===undefined)what.className='scOpenEnd';
      words.append(name,what);button.append(words,sum);box.lastChild.append(button);
    });
    box.onclose=()=>box.remove();
    panel.append(box);box.showModal();
    box.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest'});
  }
  const single=()=>StockMath.single(kind);
  const unitEnglish=n=>n===1n?units[kind][1]:kind==='drops'?'bottles':units[kind][0].toLowerCase();
  const unitName=n=>L.ar?L.noun(kind,n):unitEnglish(n);
  // "480 tablets", and the unit as a name in a label: "Tablets per pack".
  const amount=n=>fmt(n)+' '+unitName(BigInt(n));
  const named=(capital=true)=>L.ar?L.the(kind):capital?packUnit():packUnit().toLowerCase();
  const packUnit=()=>kind==='drops'?'Bottles':units[kind][0];
  const gaps=document.createElement('dialog');
  gaps.id='gapEditor';gaps.setAttribute('aria-labelledby','gapTitle');document.body.append(gaps);
  const ge=id=>gaps.querySelector('#gap'+id);
  let opened,info=new Map(),opening=false,openLimit=0,draft,view,gridRows,gridCols,height,capacity,historyMaps,redoMaps;
  const itemWord=n=>single()?unitName(n):L.ar?L.noun('pack',n):n===1n?'pack':'packs';
  function gapTitle(){
    return single()?T('Missing {unit}',{unit:named(false)}):T('Missing or opened packs');
  }
  function layerLabel(z){
    return !z?T('All layers'):T(z===1?'Layer {z}, bottom':z===height?'Layer {z}, top':'Layer {z}',{z});
  }
  let disposeStack=null,gridOffset=0;
  function leaveStack(){
    if(!disposeStack)return;
    disposeStack();disposeStack=null;
    ge('Stack').hidden=true;ge('Map').hidden=false;
    ge('Flat').setAttribute('aria-pressed','true');
    ge('Depth').setAttribute('aria-pressed','false');
    ge('Done').textContent=T('Apply');
    ge('Cancel').textContent=T('Cancel');
    gaps.scrollTop=gridOffset;refreshGaps();fitGrid();
  }
  function showStack(){
    if(disposeStack)return;
    gridOffset=gaps.scrollTop;
    // Snapshot only. The 2D editor (including selection, history and scroll) stays mounted.
    disposeStack=window.PharmacyStack.mount(ge('Stack'),gridRows,gridCols,height,new Set(draft),new Map(opened));
    ge('Stack').hidden=false;ge('Map').hidden=true;
    ge('Flat').setAttribute('aria-pressed','false');
    ge('Depth').setAttribute('aria-pressed','true');
    ge('Done').textContent=T(fromLive?'Edit in 2D':'Apply');ge('Cancel').textContent=T('Back');
    gaps.scrollTop=0;
  }
  gaps.addEventListener('cancel',e=>{if(disposeStack){e.preventDefault();leaveStack()}});
  gaps.addEventListener('close',()=>{fromLive=false;leaveStack();keep()});
  const gridState=()=>({empty:new Set(draft),opened:new Map(opened),info:new Map(info)});
  function rememberGrid(){
    redoMaps=[];if(historyMaps.length>=20)historyMaps.shift();
    historyMaps.push(gridState());
  }
  // Open-pack sheet. The integer remainder in `opened` is the only arithmetic input.
  // Strip details in `info` only explain that number and are reused for re-editing
  // when they still add up to it.
  let lastStrip='';
  const stripKinds=['tablet','capsule'];
  const shapeKey=()=>[gridRows,gridCols,height].join('x');
  function stepper(id,label,value,hint){
    return '<div class="packRow"><label for="'+id+'">'+label+(hint?'<small>'+hint+'</small>':'')+'</label><div class="packSteps" dir="ltr">'+
      '<button type="button" data-step="-1" aria-label="'+T('Decrease {x}',{x:label})+'">−</button>'+
      '<input id="'+id+'" inputmode="numeric" pattern="[0-9٠-٩۰-۹]*" autocomplete="off" maxlength="9" enterkeyhint="next" value="'+value+'">'+
      '<button type="button" data-step="1" aria-label="'+T('Increase {x}',{x:label})+'">+</button></div></div>';
  }
  function setOpen(id,y,x,host=null){
    const size=host?host.size:openLimit,many=L.ar?L.the(kind):unitName(2n),one=L.ar?L.the(kind):unitName(1n),strips=stripKinds.includes(kind);
    const saved=host?host.saved:info.get(id),current=host?host.current:opened.get(id);
    const shape=()=>host?'box':shapeKey();
    // An older entry that also had single units no longer adds up here, so it opens by unit with the same number.
    // Strips are asked as "taken out", so the saved strips must be of one size that fits the pack exactly.
    const whole=v=>{const t=StockMath.digits(String(v??'')).trim();return !t?0:/^[0-9]{1,9}$/.test(t)?Number(t):null};
    const fits=per=>per>0&&per<size&&size%per===0;
    const kept=(saved?.groups||[]).filter(g=>whole(g.strips));
    const usable=saved&&saved.unit===kind&&saved.shape===shape()&&saved.method==='strip'&&StockMath.stripTotal(saved)===current&&kept.length===1&&fits(whole(kept[0].per));
    let method=usable||(strips&&current===undefined)?'strip':'direct';
    if(!strips)method='direct';
    const TILES=20; // More strips than this are typed, not tapped.
    const known=lastStrip||String(S.strip(identity())||'');
    const firstPer=usable?String(whole(kept[0].per)):fits(whole(known))?String(whole(known)):'';
    const sizes=[10,7,14,15,5,6,8,12,20,21,4].filter(fits).slice(0,4).sort((a,b)=>a-b);
    const box=document.createElement('dialog');box.id='packDialog';
    box.setAttribute('aria-labelledby','packTitle');
    const chips=sizes.map(n=>'<button type="button" data-per="'+n+'" aria-label="'+T('{n} per strip',{n})+'">'+n+'</button>').join('')+(sizes.length?'<button type="button" data-other>'+T('Other')+'</button>':'');
    box.innerHTML='<form novalidate><div class="packHead"><h2 id="packTitle" tabindex="-1">'+T(host?'Opened box':'Open pack')+'</h2><p>'+(host?T('It replaces one of the boxes you typed. It is not added on top.'):(height>1?layerLabel(view)+L.sep:'')+T('row {y}, column {x}',{y,x}))+'</p></div>'+
      '<p class="packFull">'+T('Full pack: {q}',{q:'<b>'+amount(size)+'</b>'})+'</p>'+
      '<div id="packStrip">'+
      '<p class="packAsk" id="packPerAsk"><b class="packNo">1</b>'+T('{unit} in one strip',{unit:named()})+'</p>'+
      '<div class="packChips" role="group" aria-labelledby="packPerAsk"'+(sizes.length?'':' hidden')+'>'+chips+'</div>'+
      '<div id="packPerRow">'+stepper('packPer0',T('Strip size'),firstPer,T('Type any size'))+'</div>'+
      '<div id="packTake" hidden><p class="packAsk" id="packTakeAsk"><b class="packNo">2</b><span id="packTakeText"></span></p>'+
      '<div id="packTiles" role="group" aria-labelledby="packTakeAsk"></div>'+
      '<div id="packTakenRow" hidden>'+stepper('packTaken',T('Strips taken out'),'')+'</div></div>'+
      '<button type="button" class="scLink packWay" data-method="direct">'+T('No strips? It is a bottle or a jar')+'</button>'+
      '</div>'+
      '<div id="packDirect"><p class="packAsk" id="packAsk">'+T('How many {unit} are left?',{unit:many})+'</p>'+stepper('packLeft',T('{unit} left',{unit:named()}),current??'')+
      '<button type="button" class="scLink packWay" data-method="strip"'+(strips?'':' hidden')+'>'+T('It has strips. Tap them off instead')+'</button></div>'+
      '<div class="packFoot"><div class="packSum" role="status" aria-live="polite"><strong id="packFormula"></strong><span id="packOf"></span><small id="packNext"></small></div>'+
      '<p class="packError" role="alert" id="packError"></p>'+
      '<div class="packActions"><button type="button" data-act="cancel">'+T('Cancel')+'</button><button type="button" data-act="missing" hidden>'+T('Mark missing')+'</button><button type="button" data-act="full" hidden>'+T('Mark full')+'</button><button type="submit" id="packSet">'+T('Set')+'</button></div></div></form>';
    const q=s=>box.querySelector(s),form=q('form');
    const wasMarked=host?current!==undefined:opened.has(id)||draft.has(id);
    const sectionTotal=(e,o)=>StockMath.calculate(kind,{...values,positions:e,open:o,openSize:String(size),shape:e.size||o.size?shapeKey():''}).total;
    const now=host?host.total(current):sectionTotal(draft,opened);
    // Which strips are out of the pack. They are tapped off, like missing packs on the shelf.
    let out=new Set(),drawn=0,other=!sizes.length||!!firstPer&&!sizes.includes(+firstPer);
    if(usable){
      const n=size/whole(kept[0].per),gone=n-whole(kept[0].strips);
      if(n<=TILES)for(let i=n-gone;i<n;i++)out.add(i);else q('#packTaken').value=gone;
      drawn=n;
    }
    function read(){
      if(method==='direct'){
        const raw=StockMath.digits(q('#packLeft').value).trim();
        return {left:/^[0-9]{1,9}$/.test(raw)?Number(raw):raw?null:0,blank:!raw};
      }
      const per=whole(q('#packPer0').value),n=fits(per)?size/per:0,tiles=n>0&&n<=TILES;
      const taken=!n?0:tiles?out.size:whole(q('#packTaken').value);
      return {per,n,tiles,taken,left:per===null||taken===null?null:n?size-taken*per:0,blank:!n||!taken};
    }
    function render(){
      q('#packStrip').hidden=method!=='strip';q('#packDirect').hidden=method!=='direct';
      const r=read(),{left,blank}=r,strip=method==='strip';
      if(strip){
        const typed=StockMath.digits(q('#packPer0').value).trim();
        for(const c of box.querySelectorAll('[data-per]'))c.setAttribute('aria-pressed',String(!other&&c.dataset.per===typed));
        q('[data-other]')?.setAttribute('aria-pressed',String(other));
        q('#packPerRow').hidden=!other;
        // A new strip size is a new set of strips: none of them is taken out yet.
        if(r.n!==drawn){out=new Set();q('#packTaken').value='';drawn=r.n;return render()}
        q('#packTake').hidden=!r.n;q('#packTiles').hidden=!r.tiles;q('#packTakenRow').hidden=!r.n||r.tiles;
        q('#packTakeText').textContent=r.tiles?T('Tap each strip that was taken out'):T('How many strips were taken out?');
        // Each strip is drawn with as many tablets as it holds; a very long strip shows the number.
        if(r.tiles&&(q('#packTiles').childElementCount!==r.n||q('#packTiles').dataset.per!==String(r.per))){
          q('#packTiles').dataset.per=String(r.per);
          q('#packTiles').innerHTML=Array.from({length:r.n},(_,i)=>'<button type="button" class="packTile" data-tile="'+i+'"><i aria-hidden="true" class="'+(r.per>20?'packNum':r.per>10?'packSmall':'')+'">'+(r.per>20?fmt(r.per):'<s></s>'.repeat(r.per))+'</i></button>').join('');
        }
        if(r.tiles)for(const t of q('#packTiles').children){
          const gone=out.has(+t.dataset.tile);t.setAttribute('aria-pressed',String(gone));
          t.setAttribute('aria-label',T(gone?'Strip {n}, taken out':'Strip {n}, in the pack',{n:+t.dataset.tile+1}));
        }
      }
      const badFit=strip&&r.per>0&&!r.n,tooMany=strip&&r.n>0&&r.taken>r.n;
      const state=blank||badFit||tooMany?'blank':StockMath.openState(left,size);
      const formula=left===null||blank||badFit||tooMany?'':strip?fmt(size)+' − '+fmt(r.taken)+' × '+fmt(r.per)+' = '+fmt(left):fmt(left);
      q('#packFormula').textContent=formula&&L.ltr(formula);
      q('#packOf').textContent=formula&&left<=size?T('of {q} left, {n} used',{q:amount(size),n:fmt(size-left)}):'';
      const noStrip=strip&&r.per===0&&/^0+$/.test(StockMath.digits(q('#packPer0').value).trim());
      q('#packError').textContent=left===null?T('Use whole numbers only, 0–9.'):
        noStrip?T('A strip holds at least 1. Type the number printed on one strip.'):
        badFit?T('A full pack of {q} is not made of strips of {n}. Check the strip size.',{q:amount(size),n:fmt(r.per)}):
        tooMany?T('More strips than a full pack holds ({n}).',{n:fmt(r.n)}):
        state==='empty'?T(host?'Nothing left means this box is empty. Take it off the number of boxes.':'Nothing left means this pack is empty. Mark it missing instead.'):
        state==='full'?T(host?'That is a full box. It is already in the number of boxes.':'That is a full pack. Mark it full instead.'):
        state==='over'?T(host?'More than a full box ({n}). Check the strip size.':'More than a full pack ({n}). A pack cannot hold more than that. Check the strip size.',{n:fmt(size)}):'';
      q('[data-act="missing"]').hidden=!!host||state!=='empty';
      if(host){q('[data-act="full"]').textContent=T('Remove');q('[data-act="full"]').hidden=!wasMarked}else
      q('[data-act="full"]').hidden=!(state==='full'||wasMarked);
      const ok=state==='ok';
      q('#packSet').disabled=!ok;
      q('#packSet').textContent=ok?T('Set {n} left',{n:fmt(left)}):T('Set');
      let next='';
      if(ok&&host){const after=host.total(left);if(after!==undefined)next=T(sections.length>1?'This section with this box: {q}':'Total with this box: {q}',{q:amount(after)})+(now!==undefined&&now!==after?' '+T('(now {n})',{n:fmt(now)}):'')}
      else if(ok){
        const e=new Set(draft);e.delete(id);const o=new Map(opened);o.set(id,left);
        const after=sectionTotal(e,o);
        if(after!==undefined)next=T(sections.length>1?'This section after Apply: {q}':'Total after Apply: {q}',{q:amount(after)})+(now!==undefined&&now!==after?' '+T('(now {n})',{n:fmt(now)}):'');
      }
      q('#packNext').textContent=next;
    }
    function commit(left,missing=false){
      if(host){
        let meta=null;if(left&&method==='strip'){const {per,n,taken}=read();meta={unit:kind,shape:'box',method,groups:[{strips:String(n-taken),per:String(per)}]};lastStrip=String(per)}
        box.close();host.commit(left,meta);return;
      }
      rememberGrid();
      draft.delete(id);opened.delete(id);info.delete(id);
      if(missing)draft.add(id);
      else if(left){
        opened.set(id,left);
        if(method==='strip'){
          // Kept as strips left of one size, the form the calculator and older drafts already use.
          const {per,n,taken}=read();
          info.set(id,{unit:kind,shape:shapeKey(),method,groups:[{strips:String(n-taken),per:String(per)}]});
          lastStrip=String(per);
        }
      }
      box.close();refreshGaps();
    }
    box.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      if(b.dataset.method){
        // The methods replace one another. Carry a valid strip result into the direct field.
        const {left,blank}=read();
        if(b.dataset.method==='direct'&&method==='strip'&&left!==null&&!blank)q('#packLeft').value=left;
        method=b.dataset.method;render();(method==='strip'?other?q('#packPer0'):null:q('#packLeft'))?.focus();return;
      }
      if(b.dataset.per){other=false;q('#packPer0').value=b.dataset.per;render();return}
      if(b.dataset.other!==undefined){other=true;render();q('#packPer0').focus();return}
      if(b.dataset.tile){const i=+b.dataset.tile;out.has(i)?out.delete(i):out.add(i);render();return}
      if(b.dataset.left){q('#packLeft').value=b.dataset.left;render();return}
      if(b.dataset.step){
        const input=b.parentElement.querySelector('input'),raw=StockMath.digits(input.value).trim();
        if(raw&&!/^[0-9]+$/.test(raw))return;
        const most=input.id==='packTaken'?read().n:999999999;
        input.value=String(Math.max(0,Math.min(most,Number(raw||0)+Number(b.dataset.step))));render();return;
      }
      if(b.dataset.act==='cancel'){box.close();return}
      if(b.dataset.act==='missing'){commit(0,true);return}
      if(b.dataset.act==='full'){commit(0);return}
    });
    box.addEventListener('input',render);
    // Keep the focused field visible above the sticky subtotal and buttons, also
    // while an on-screen keyboard opens or resizes.
    function reveal(){
      const f=box.querySelector('input:focus');if(!f)return;
      const row=(f.closest('.packRow')||f).getBoundingClientRect(),foot=q('.packFoot').getBoundingClientRect(),top=box.getBoundingClientRect().top+8;
      if(row.bottom>foot.top-8)box.scrollTop+=row.bottom-foot.top+8;
      else if(row.top<top)box.scrollTop-=top-row.top;
    }
    box.addEventListener('focusin',e=>{if(!e.target.matches('input'))return;TypeOver.arm(e.target);requestAnimationFrame(reveal);setTimeout(reveal,350)});
    // The result box grows with the first valid number; keep the field above it.
    box.addEventListener('input',()=>requestAnimationFrame(reveal));
    box.addEventListener('keydown',e=>{
      if(e.key!=='Enter'||e.isComposing||!e.target.matches('input'))return;
      e.preventDefault();
      const fields=[...box.querySelectorAll('input')].filter(i=>!i.closest('[hidden]')),i=fields.indexOf(e.target);
      if(fields[i+1])fields[i+1].focus();else form.requestSubmit();
    });
    form.onsubmit=e=>{e.preventDefault();const {left,blank}=read();if(!q('#packSet').disabled&&!blank&&StockMath.openState(left,size)==='ok')commit(left)};
    // Keep the sheet and its buttons above an on-screen keyboard.
    const fit=()=>{const v=window.visualViewport;if(v)box.style.setProperty('--visible',Math.floor(v.height)+'px');requestAnimationFrame(reveal)};
    window.visualViewport?.addEventListener('resize',fit);fit();
    box.onclose=()=>{window.visualViewport?.removeEventListener('resize',fit);box.remove()};
    document.body.append(box);box.showModal();render();
    // No keyboard unless a number has to be typed: the strip sizes and the strips are tapped.
    (method==='direct'?q('#packLeft'):other?q('#packPer0'):q('#packTitle')).focus();
  }
  // An opened box in Boxes or Cartons, counted on the same sheet as an opened pack on the shelf map.
  function openBox(i){
    const size=Number(StockMath.calculate(kind,{...values,openBoxes:[]}).n.size||0),hint=el('OpenHint');
    if(!size||size<2){if(hint){hint.hidden=false;hint.textContent=T('First type how many {unit} a full box holds.',{unit:named(false)})}panel.querySelector('#scsize')?.focus();return}
    const list=values.openBoxes??=[],cur=i>=0?list[i]:undefined;
    const withLeft=left=>{const l=list.slice();if(cur)left?l[i]={left}:l.splice(i,1);else if(left)l.push({left});return StockMath.calculate(kind,{...values,openBoxes:l}).total};
    setOpen(-1,0,0,{size,saved:cur?.info,current:cur?.left,total:withLeft,commit(left,meta){
      if(cur)left?list[i]={left,info:meta}:list.splice(i,1);else if(left)list.push({left,info:meta});
      saveSection();draw();keep();panel.querySelector('#scOpenBox')?.focus({preventScroll:true});
    }});
  }
  function editGaps(resume){
    const result=StockMath.calculate(kind,values);
    if(!result.capacity||result.errors.gaps||!StockMath.canMap(result.n))return;
    gridRows=Number(result.n.groups);gridCols=Number(result.n.count);height=Number(result.n.layers);
    capacity=result.capacity;
    draft=new Set(resume?.empty??values.positions);
    opened=new Map(resume?.opened??values.open);
    info=new Map(resume?.info??values.openInfo??[]);
    opening=false;openLimit=Number(result.n.size||0);
    view=values.shape&&values.mapView!=null?values.mapView:height;
    if(resume)view=resume.view;
    historyMaps=[];redoMaps=[];
        gaps.innerHTML='<div class="gapHeader"><h2 id="gapTitle">'+gapTitle()+'</h2><button id="gapCancel">'+T('Cancel')+'</button></div>'+
      '<div class="gapBody">'+
      '<div id="gapModes" role="group" aria-label="'+T('Shelf view')+'" '+(window.PharmacyStack?'':'hidden')+'>'+
      '<button id="gapFlat" aria-controls="gapMap" aria-pressed="true"><svg class="i" aria-hidden="true"><use href="#i-grid"/></svg>'+T('2D grid')+'</button>'+
      '<button id="gapDepth" aria-controls="gapStack" aria-pressed="false"><svg class="i" aria-hidden="true"><use href="#i-cube"/></svg>'+T('3D view')+'</button></div>'+
      '<div id="gapStack" hidden></div>'+
      '<div id="gapMap"><div id="gapLevels" role="group" aria-label="'+T('Choose a layer')+'" '+(height>1?'':'hidden')+'></div>'+
      '<div class="gapBar"><div id="gapAction" role="group" aria-label="'+T('Edit positions')+'" '+(single()?'hidden':'')+'><button id="gapMissing">'+T('Missing pack')+'</button><button id="gapOpen">'+T('Open pack')+'</button></div>'+
      '<div class="gapBack"><button id="gapUndo" aria-label="'+T('Undo')+'" title="'+T('Undo')+'"><svg class="i" aria-hidden="true"><use href="#i-undo"/></svg></button><button id="gapRedo" aria-label="'+T('Redo')+'" title="'+T('Redo')+'"><svg class="i" aria-hidden="true"><use href="#i-redo"/></svg></button></div></div>'+
      '<p id="gapHelp">'+T('Tap each space that is empty. Tap it again to put it back. Tap a number for a whole row or column.')+'</p>'+
      '<div class="gapWrap" id="gapWrap"><div id="gapScroll" dir="ltr"><div class="gapSide" dir="auto">'+T('Back of the shelf')+'</div><div id="gapGrid"></div><div class="gapSide" dir="auto">'+T('Front of the shelf')+'</div></div><i class="gapFade l"></i><i class="gapFade r"></i><i class="gapFade u"></i><i class="gapFade d"></i></div>'+
      '<p id="gapSpan" role="status" hidden></p>'+
      '<div class="gapKey"><span>'+T('Full')+'</span><span>'+T('Missing')+'</span><span id="gapMixed">'+T('Some layers')+'</span></div>'+
      '<div class="gapTools"><button id="gapClear">'+T('Restore all layers')+'</button></div></div></div>'+
      '<div class="gapFoot"><div role="status"><strong id="gapResult"></strong><div id="gapInfo"></div></div><button id="gapDone">'+T('Apply')+'</button></div>';
    ge('Help').dataset.default=ge('Help').textContent;
    const levels=ge('Levels');
    if(height>1)for(let z=height;z>=0;z--){
      const button=document.createElement('button');button.dataset.level=z;button.textContent=layerLabel(z);levels.append(button);
    }
    const grid=ge('Grid');grid.style.setProperty('--cols',gridCols);
    const pieces=['<button class="gapEdge" id="gapWhole" data-y="0" data-x="0" aria-label="'+T('Toggle entire layer')+'">'+T('All')+'</button>'];
    for(let y=0;y<=gridRows;y++)for(let x=0;x<=gridCols;x++){
      if(!y&&!x)continue;
      const label=[y?T('Row {y}',{y}):'',x?T('Column {x}',{x}):''].filter(Boolean).join(L.sep);
      pieces.push('<button class="'+(x&&y?'gapCell':'gapEdge')+'" data-y="'+y+'" data-x="'+x+'" aria-label="'+label+'">'+(x&&y?'':y||x)+'</button>');
    }
    grid.innerHTML=pieces.join('');
    levels.classList.toggle('few',height<6);
    ge('Scroll').addEventListener('scroll',()=>{if(!spanFrame)spanFrame=requestAnimationFrame(()=>{spanFrame=0;gridSpan()})},{passive:true});
    refreshGaps();gaps.showModal();gaps.scrollTop=0;fitGrid();keep();
  }
  // A shelf wider or deeper than the screen ends on half a space, so it never looks finished,
  // and one line says which columns and rows are in view.
  let spanFrame=0;
  function fitGrid(){
    const box=ge('Scroll'),grid=ge('Grid');if(!box||!grid||!gaps.open||!box.clientWidth)return;
    grid.classList.remove('wide');grid.style.removeProperty('--cell');box.style.maxHeight='';
    const g=parseFloat(getComputedStyle(grid).columnGap)||5,W=box.clientWidth;
    if(42+gridCols*(42+g)>W+1){
      const whole=Math.max(1,Math.floor((W-42)/(44+g)));
      grid.style.setProperty('--cell',Math.max(34,(W-42-g)/(whole>1?whole-.5:whole)-g).toFixed(2)+'px');grid.classList.add('wide');
    }
    const H=box.clientHeight,pitch=44+g;
    if(box.scrollHeight>H+1){const rows=Math.max(1,Math.floor((H-pitch)/pitch));box.style.maxHeight=(pitch+(rows>1?rows-.5:rows)*pitch)+'px'}
    gridSpan();
  }
  function gridSpan(){
    const box=ge('Scroll'),grid=ge('Grid'),line=ge('Span');if(!box||!grid||!line)return;
    const g=parseFloat(getComputedStyle(grid).columnGap)||5,cell=grid.querySelector('.gapCell');if(!cell)return;
    const cw=cell.getBoundingClientRect().width,ch=cell.getBoundingClientRect().height,px=cw+g,py=ch+g;
    const wide=box.scrollWidth>box.clientWidth+1,deep=box.scrollHeight>box.clientHeight+1;
    const firstX=Math.min(gridCols,Math.max(1,Math.ceil((box.scrollLeft-1)/px)+1)),lastX=Math.max(firstX,Math.min(gridCols,Math.floor((box.scrollLeft+box.clientWidth+1-42-g-cw)/px)+1));
    const firstY=Math.min(gridRows,Math.max(1,Math.ceil((box.scrollTop-1)/py)+1)),lastY=Math.max(firstY,Math.min(gridRows,Math.floor((box.scrollTop+box.clientHeight+1-ch-g-ch)/py)+1));
    const wrap=ge('Wrap');
    wrap.classList.toggle('moreL',wide&&box.scrollLeft>2);wrap.classList.toggle('moreR',wide&&box.scrollLeft+box.clientWidth<box.scrollWidth-2);
    wrap.classList.toggle('moreU',deep&&box.scrollTop>2);wrap.classList.toggle('moreD',deep&&box.scrollTop+box.clientHeight<box.scrollHeight-2);
    const parts=[];
    if(wide)parts.push(T('Columns {a} to {b} of {n}',{a:firstX,b:lastX,n:gridCols}));
    if(deep)parts.push(T(wide?'rows {a} to {b} of {n}':'Rows {a} to {b} of {n}',{a:firstY,b:lastY,n:gridRows}));
    const text=parts.length?parts.join(L.sep)+'. '+T('Slide to see the rest.'):'';
    line.hidden=!text;if(line.textContent!==text)line.textContent=text;
  }
  addEventListener('resize',()=>{if(gaps.open)fitGrid()});
  function refreshGaps(){
    if(gaps.open)keep();
    const loss=BigInt(draft.size);
    const eligible=openLimit>1&&!single();
    const bad=[...opened.values()].some(left=>left>=openLimit)||opened.size&&!eligible;
    ge('Done').disabled=!!bad;
    ge('Open').disabled=!eligible||!view;
    if(!view)opening=false;
    ge('Open').setAttribute('aria-pressed',String(opening));
    ge('Missing').setAttribute('aria-pressed',String(!opening));
    ge('Help').textContent=bad?T('Check open packs against the new pack size or restore all layers.'):
      opening?T('Tap the opened pack, then tap the strips that were taken out. It replaces that full pack; do not also count it as extra stock.'):
      ge('Help').dataset.default+(single()?'':!eligible?' '+T('Enter a pack size above 1 to mark open packs.'):!view?' '+T('Choose a single layer to edit open packs.'):'')+(!view&&height>1?' '+T('In All layers a tap changes that space in every layer.'):'');
    const openByCell=new Map();
    for(const [i,left] of opened)if(!view||Math.floor(i/(gridCols*gridRows))+1===view)openByCell.set(i%(gridCols*gridRows),left);
    const whole=capacity-loss-BigInt(opened.size);ge('Result').textContent=fmt(whole)+' '+(opened.size?L.ar?itemWord(whole)+' ممتلئة':'full '+itemWord(whole):itemWord(whole));
    const left=[...opened.values()].reduce((a,b)=>a+b,0);
    ge('Info').textContent=T('{a} of {b} missing',{a:fmt(loss),b:fmt(capacity)})+(opened.size?'\n'+T('{n} open with {q} left',{n:opened.size,q:L.ar?amount(left):fmt(left)+' '+unitName(2n)}):'');
    ge('Whole').setAttribute('aria-label',view?T('Toggle entire layer {z}',{z:view}):T('Toggle all layers'));
    ge('Redo').disabled=!redoMaps.length;
    ge('Mixed').hidden=!!view;ge('Undo').disabled=!historyMaps.length;ge('Clear').disabled=!draft.size&&!opened.size;
    const area=gridRows*gridCols,losses=Array(height+1).fill(0),marks=Array(area).fill(0);
    for(const id of draft){
      const level=Math.floor(id/area)+1;losses[level]++;
      if(!view||view===level)marks[id%area]++;
    }
    ge('Levels').querySelectorAll('button').forEach(b=>{
      const z=+b.dataset.level;b.setAttribute('aria-pressed',String(z===view));
      b.textContent=layerLabel(z)+(losses[z]?' ('+L.ltr('−'+losses[z])+')':'');
    });
    const rowTotals=Array(gridRows).fill(0),colTotals=Array(gridCols).fill(0);
    marks.forEach((n,i)=>{rowTotals[Math.floor(i/gridCols)]+=n;colTotals[i%gridCols]+=n});
    ge('Grid').querySelectorAll('button').forEach(b=>{
      const y=+b.dataset.y,x=+b.dataset.x;
      const count=!x&&!y?(view?losses[view]:draft.size):y&&x?marks[(y-1)*gridCols+x-1]:y?rowTotals[y-1]:colTotals[x-1];
      const max=(view?1:height)*(!x&&!y?area:y&&x?1:y?gridCols:gridRows);
      const state=count===max?'true':count?'mixed':'false';
      b.setAttribute('aria-pressed',state);
      b.disabled=opening&&(!x||!y);
      if(x&&y){
        const left=openByCell.get((y-1)*gridCols+x-1);
        b.classList.toggle('gapOpenCell',!!left);
        b.textContent=left?(view?(left>9999?'…':left):count?'±':'•'):state==='true'?'×':count?'−'+count:'';
        b.setAttribute('aria-label',T('Row {y}, Column {x}',{y,x})+L.sep+(left?view?T('open, {n} left',{n:left}):T('contains open packs'):T(state==='true'?'missing':state==='mixed'?'missing in some layers':'full')));
      }
    });
  }
  gaps.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    if(b===ge('Open')||b===ge('Missing')){opening=b===ge('Open');refreshGaps();return}
    if(b===ge('Depth')){showStack();return}
    if(b===ge('Flat')){fromLive=false;leaveStack();return}
    if(disposeStack){
      if(b===ge('Cancel')&&fromLive){gaps.close();return} // Opened from the picture on the count: Back returns there.
      // Apply in 3D saves the map as the 2D grid left it. The picture itself changes nothing.
      const apply=b===ge('Done')&&!fromLive;
      if(b===ge('Cancel')||b===ge('Done')){fromLive=false;leaveStack();if(!apply)ge('Flat').focus({preventScroll:true})}
      if(!apply||ge('Done').disabled)return; // No other 3D control may enter the grid's edit or Apply handlers.
    }
    if(b===ge('Cancel')){gaps.close();return}
    if(b===ge('Done')){
      values.positions=new Set(draft);
      values.open=new Map(opened);values.openSize=String(openLimit);
      values.openInfo=new Map([...info].filter(([id])=>opened.has(id)));
      values.shape=draft.size||opened.size?[gridRows,gridCols,height].join('x'):'';
      values.mapView=view;
      gaps.close();update();return;
    }
    if(b.dataset.level!==undefined){view=+b.dataset.level;b.scrollIntoView({block:'nearest',inline:'nearest'})}
    else if(b===ge('Undo')&&historyMaps.length){redoMaps.push(gridState());({empty:draft,opened,info}=historyMaps.pop())}
    else if(b===ge('Redo')&&redoMaps.length){historyMaps.push(gridState());({empty:draft,opened,info}=redoMaps.pop())}
    else if(b===ge('Clear')||b.dataset.x!==undefined){
      const y=+b.dataset.y,x=+b.dataset.x;
      const cellId=x&&y&&view?(view-1)*gridRows*gridCols+(y-1)*gridCols+x-1:-1;
      // An opened pack keeps its number: a tap on it opens it, also while marking missing packs.
      if(cellId>=0&&(opening||opened.has(cellId))){setOpen(cellId,y,x);return}
      rememberGrid();
      if(b===ge('Clear')){draft.clear();opened.clear();info.clear()}
      else{
        StockMath.toggle(draft,gridRows,gridCols,height,view,y,x);
        for(const id of opened.keys())if(draft.has(id)){opened.delete(id);info.delete(id)}
      }
    }
    refreshGaps();
  });
  // Short lines that prevent a wrong total. They are never dropped.
  function note(key){
    if(key==='size')return kind==='pen'?hint():'';
    if(key==='count')return kind==='tube'||kind==='drops'?hint():'';
    if(key==='extra')return T(byRow?'Full boxes outside these rows.':'Full boxes outside the cartons.');
    if(key==='loose')return single()?'':values.open?.size?T('Not the ones in open packs.'):T('Single {unit} left over.',{unit:named(false)});
    return '';
  }
  function hint(){
    if(kind==='tube')return T('Creams and ointments: count each tube once, not the grams.');
    if(kind==='drops')return T('Count each eye drop bottle once, not the drops or mL.');
    if(kind==='pen')return T('Count individual pens, not doses or injection units.');
    if(kind==='patch')return T('Count each patch, not the strength printed per hour.');
    if(kind==='tablet'&&caplet)return T('Caplets are counted as tablets. Use the number printed on the pack, not the strength in mg.');
    if(kind==='tablet')return T('Use the number of tablets printed on the pack, not the strength in mg.');
    if(kind==='piece')return T('Count every piece, for example each glove in the box.');
    if(kind==='box')return T('Count whole boxes only. Choose Pieces to count what is inside.');
    return T('Count one product and one pack size at a time.');
  }
  function row(key,label,pick,more=''){
    const example={count:byRow?6:kind==='pen'?8:48,size:kind==='piece'?100:kind==='pen'?5:kind==='tablet'?28:10,groups:1,layers:1,extra:0,loose:0}[key];
    const ph=key==='count'||key==='size'?T('e.g. {n}',{n:example}):example;
    const op={groups:'',extra:'+',loose:'+',count:flat?'':'×'}[key]??'×';
    return '<div class="scRow'+(pick?' scTerm':'')+'"><span class="scOp" aria-hidden="true">'+op+'</span>'+(pick?'<div class="scPick">'+pick+'</div>':'<label for="sc'+key+'">'+label+more+'</label>')+'<div class="scSteps" dir="ltr">'+
      '<button type="button" data-step="-1" aria-label="'+T('Decrease {x}',{x:label})+'">−</button>'+
      '<input id="sc'+key+'" data-key="'+key+'" inputmode="numeric" type="text" pattern="[0-9٠-٩۰-۹]*" autocomplete="off" enterkeyhint="next" placeholder="'+ph+'"'+(pick?' aria-label="'+label+'"':'')+' aria-describedby="scErr'+key+' scNote'+key+'">'+
      '<button type="button" data-step="1" aria-label="'+T('Increase {x}',{x:label})+'">+</button></div>'+
      '<p class="scNote" id="scNote'+key+'"'+(note(key)?'':' hidden')+'>'+note(key)+'</p><span class="scError" id="scErr'+key+'" hidden></span></div>';
  }
  // The sum, one term per line: a number and what it counts, joined by ×. How the stock is packed
  // is chosen in the bar above the sum; the last line says what is counted (a menu).
  const ico=n=>'<svg class="i" aria-hidden="true"><use href="#i-'+n+'"/></svg>';
  const menu=(id,label,options,value)=>'<span class="scSelect"><select id="sc'+id+'" aria-label="'+label+'">'+
    (value?'':'<option value="" selected disabled>'+T('Choose…')+'</option>')+options.map(([v,t])=>'<option value="'+v+'"'+(v===value?' selected':'')+'>'+t+'</option>').join('')+'</select>'+ico('chev-d')+'</span>';
  const unitMenu=()=>menu('Unit',T('What are you counting?'),[...kinds.filter(([k])=>k!=='own'),['piece','Pieces (own item)'],['box','Boxes (own item)']].map(([k,t])=>[k,T(t)]),choice()==='own'?kind:choice());
  const chosen2=()=>kindSet&&layoutSet;
  // The first number, or the choice that still has to be made.
  const firstField=()=>el('groups')||el('count')||panel.querySelector('.scTiles button')||panel.querySelector('.scChips button')||el('Unit');
  // How it is packed: every way is on screen with a small drawing, one tap, nothing chosen in advance.
  const art={
    cartons:'<path d="M5 11h34v17H5zM5 11l4-6h26l4 6M22 5v6"/><path d="M12 17h8v7h-8zM24 17h8v7h-8z"/>',
    boxes:'<path d="M4 11h10v15H4zM17 11h10v15H17zM30 11h10v15H30zM4 15h10M17 15h10M30 15h10"/>',
    rows:'<path d="M22 3l14 7-14 7-14-7zM8 10v12l14 7V17M36 10v12l-14 7"/><path d="M15 6.5l14 7M29 6.5l-14 7M8 16l14 7 14-7M15 13.5v12M29 13.5v12" stroke-width="1.1"/>',
    each:'<rect x="7" y="7" width="7" height="18" rx="3.5"/><rect x="18.5" y="7" width="7" height="18" rx="3.5"/><rect x="30" y="7" width="7" height="18" rx="3.5"/>'};
  const picture=k=>'<svg viewBox="0 0 44 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+art[k]+'</svg>';
  function packings(){
    const u=L.ar?T(packUnit()):packUnit().toLowerCase();
    // Name, how the sum reads, the picture, and one plain line that says when to pick it.
    if(single())return [['cartons',T('Cartons'),T('Cartons × {unit}',{unit:u}),'cartons',T('Sealed cartons')],['boxes',T('One by one'),T('Counted one at a time'),'each',T('Counted by hand')],['rows',T('Shelf'),T('Rows × columns × layers'),'rows',T('Stacked in even rows')]];
    return [['cartons',T('Cartons'),T('Cartons × boxes × {unit}',{unit:u}),'cartons',T('Sealed cartons of boxes')],['boxes',T('Boxes'),T('Boxes × {unit}',{unit:u}),'boxes',T('Boxes counted by hand')],['rows',T('Shelf'),T('Rows × columns × layers'),'rows',T('Stacked in even rows')],['each',T('One by one'),T('Counted one at a time'),'each',T('Not in boxes')]];
  }
  const tiles=()=>'<div class="scTiles" role="group" aria-label="'+T('How is it packed?')+'">'+packings().map(([v,name,sum,pic,when])=>'<button type="button" data-layout="'+v+'">'+picture(pic)+'<b>'+name+'</b><span class="scWhen">'+when+'</span><small>'+sum+'</small>'+(v==='rows'&&window.PharmacyStack?'<em class="scTag">'+ico('cube')+T('See it in 3D')+'</em>':'')+'</button>').join('')+'</div>';
  // The same choice once it is made: small, always in view, one tap to change.
  const packingBar=()=>'<div class="scPacking" role="group" aria-label="'+T('How is it packed?')+'">'+packings().map(([v,name,,pic])=>'<button type="button" data-layout="'+v+'" aria-pressed="'+(v===layout())+'">'+picture(pic)+'<span>'+name+'</span></button>').join('')+'</div>';
  const common=['tablet','capsule','ampoule','vial','pen'];
  // From a stock card the unit is already known, so only the packing is asked. The link brings the first question back.
  let askUnit=false,readyNow=false;
  function asking(){
    if(onCard()&&kindSet&&!askUnit)return '<div class="scAsk"><div class="scStep"><span class="scQ">'+T('How is it packed?')+'</span>'+tiles()+'<button type="button" class="scLink" id="scAskKind">'+T('Change what is counted')+'</button></div></div>';
    const chips='<div class="scChips" role="group" aria-label="'+T('What are you counting?')+'">'+common.map(k=>'<button type="button" data-unit="'+k+'" aria-pressed="'+(kindSet&&choice()===k)+'">'+T(units[k][0])+'</button>').join('')+'</div>';
    const rest=menu('Unit',T('What are you counting?'),[...kinds.filter(([k])=>k!=='own'),['piece','Pieces (own item)'],['box','Boxes (own item)']].map(([k,t])=>[k,T(t)]),kindSet&&!common.includes(choice())?(choice()==='own'?kind:choice()):'').replace('>'+T('Choose…')+'<','>'+T('Something else…')+'<');
    return '<div class="scAsk"><div class="scStep"><span class="scNum">1</span><span class="scQ" id="scAskUnit">'+T('What are you counting?')+'</span>'+chips+rest+'</div>'+
      (kindSet?'<div class="scStep"><span class="scNum">2</span><span class="scQ">'+T('How is it packed?')+'</span>'+tiles()+'</div>':'')+'</div>';
  }
  // The shelf as typed, drawn by the same code as the full 3D view. It is there to be checked against
  // the real shelf: wrong layers, rows or columns, and gaps, show at a glance. It never edits anything.
  let liveFrame=0,fromLive=false;
  function drawLive(errors,n,capacity){
    const box=el('Live'),fits=!!capacity&&!errors.gaps&&StockMath.canMap(n)&&capacity<=4000n;
    box.hidden=!capacity||!!errors.gaps;if(box.hidden)return;
    const canvas=el('LiveCanvas'),note=el('LiveNote');
    box.classList.toggle('scLiveBig',!fits);el('LiveOpen').disabled=!StockMath.canMap(n);
    if(!fits){note.textContent=T(StockMath.canMap(n)?'Too many packs to draw here. Tap to open the 3D view.':'Too large for the map and 3D view. Use + Add section to count smaller areas.');return}
    cancelAnimationFrame(liveFrame);
    liveFrame=requestAnimationFrame(()=>{
      if(!canvas.isConnected)return;
      const seen=window.PharmacyStack.picture(canvas,Number(n.groups),Number(n.count),Number(n.layers),values.positions,values.open);
      if(!seen)return;
      const size=T(n.layers===1n?'{r} rows, {c} columns, {l} layer. {m} missing.':'{r} rows, {c} columns, {l} layers. {m} missing.',{r:fmt(n.groups),c:fmt(n.count),l:fmt(n.layers),m:fmt(seen.missing)});
      canvas.setAttribute('aria-label',size);
      note.textContent=seen.hidden?T('Hidden inside: {n}. Separate the layers to see.',{n:seen.hidden}):T('Does this look like your shelf? Tap to turn it.');
      note.classList.toggle('scLiveWarn',!!seen.hidden);
    });
  }
  // A shelf always shows its layers: a stacked shelf saved as one layer is the easiest wrong total.
  const layered=()=>byRow;
  function setLayout(to){
    const from=layout(),first=!layoutSet;
    if(!first&&to===from)return;
    layoutSet=true;sameAsLast=false;
    if(to!==from){
      if(from==='each'){values.size=values.eachSize||'';delete values.eachSize;delete values.each}
      // One by one never starts from a number of boxes, and boxes never from a number of single units.
      if(from==='each'||to==='each'){const stash=values.layouts??={};stash[to]??={groups:'1',count:'',layers:'1',positions:new Set(),shape:'',mapView:undefined,open:new Map(),openSize:undefined,openDrafts:undefined}}
      StockMath.switchLayout(values,from,to);
      if(to==='each'){values.eachSize=values.size;values.size='1';values.each=true}
    }
    byRow=to==='rows';flat=to==='boxes'||to==='each';
    expanded=!!(values.extra||values.loose);
    draw();firstField().focus();
  }
  function terms(){
    const S=single(),per=t=>'<small class="scPer">'+t+'</small>';
    let html='';
    if(flat&&solo())html+=row('count',named(),unitMenu());
    else{
      html+=row(flat?'count':'groups',byRow?T('Rows (front to back)'):flat?T('Boxes'):T('Shipping cartons'));
      if(byRow){
        html+=row('count',T('Columns (left to right)'));
        html+=row('layers',T('Layers (height)'));
        if(window.PharmacyStack)html+='<div class="scLive" id="scLive" hidden><button type="button" id="scLiveOpen" aria-haspopup="dialog"><canvas id="scLiveCanvas" role="img"></canvas><span class="scTag">'+ico('cube')+T('3D view')+'</span></button><p id="scLiveNote"></p></div>';
        html+='<div class="scGapRow"><button id="scGaps" aria-haspopup="dialog"><span class="scGapText" role="status" aria-live="polite"><b id="scPacks"></b><span class="scGapLine"><small id="scGapLabel"></small><span id="scMini" dir="ltr" aria-hidden="true"></span></span></span>'+ico('chev-r')+'</button><button id="scRestore" hidden>'+T('Reset map')+'</button></div>';
      }else if(!flat&&!S)html+=row('count',T('Boxes per carton'));
      if(S&&!flat)html+=byRow?'<div class="scRow scTerm scUnitOnly"><span class="scOp" aria-hidden="true">=</span><div class="scPick">'+unitMenu()+per(T('one in each space'))+'</div></div>':row('count',T('{unit} per carton',{unit:named()}),unitMenu()+per(T('in each carton')));
      if(!S)html+=row('size',T('{unit} per box',{unit:named()}),unitMenu()+per(T('in each box')));
    }
    html+='<div id="scSizes"></div>';
    if(byRow&&!S)html+='<div class="scRow scRead" id="scOpenRow" hidden><span class="scOp" aria-hidden="true">+</span><span>'+T('In open packs')+'</span><b id="scOpenLeft"></b></div>';
    // Boxes alone need no loose boxes, and single items counted alone need nothing loose. A number
    // already typed there is always shown, so nothing hidden is ever added to the total.
    // Tablets and capsules in boxes: an opened box is counted by its strips, so no loose number is asked.
    // A loose number typed in an older unfinished count is still shown, and still added.
    const byStrip=stripKinds.includes(kind)&&!byRow&&!S&&!(flat&&solo());
    const loose=byStrip?!!values.loose:!(solo()&&flat)||!!values.loose;
    if(byStrip){
      const list=values.openBoxes||[];
      html+='<div id="scOpenBoxes">'+list.map((b,i)=>'<div class="scRow scRead scOpened"><span class="scOp" aria-hidden="true">+</span><button type="button" data-openbox="'+i+'" aria-haspopup="dialog"><span>'+T('Opened box')+'</span><b>'+T('{q} left',{q:amount(BigInt(b.left))})+'</b></button><button type="button" class="scDrop" data-dropbox="'+i+'" aria-label="'+T('Remove this opened box')+'">'+ico('x')+'</button></div>').join('')+
        '<button type="button" id="scOpenBox" aria-haspopup="dialog">'+ico('plus')+T(list.length?'Another opened box':'An opened box')+'</button><p class="scOpenHint" id="scOpenHint" hidden></p></div>';
    }
    if(expanded)html+='<div id="scExtras">'+(S||flat&&!values.extra?'':row('extra',T('Loose boxes')))+(loose?row('loose',T('Loose {unit}',{unit:named(false)})):'')+'</div>';
    if(!expanded&&(loose||byStrip&&!flat))html+='<div class="scMoreTerms"><button id="scExpand">'+ico('plus')+T(byStrip&&!flat&&!loose?'Loose boxes':solo()||flat?'Loose {unit}':'Loose boxes or {unit}',{unit:named(false)})+'</button></div>';
    return html;
  }
  // Redrawing removes the box being typed in, and the browser then reports it as left. By that
  // time `values` can already belong to another section or layout, so that report is ignored.
  let drawing=false,setup=false;
  function draw(focus){
    panel.classList.remove('scTyping');
    const scroll=panel.scrollTop;
    drawing=true;
    panel.classList.toggle('scSetting',setup);
    panel.innerHTML='<div class="scHead"><button id="scBack" aria-label="'+T('Back to the count')+'">'+ico('chev-l')+'</button><h2 id="scTitle">'+T(setup?'What are you counting?':'Count stock')+'</h2>'+
      '<button id="scSums" data-calc aria-label="'+T('Calculator')+'">'+ico('calc')+'</button><details class="menu" id="scMore"><summary class="iconBtn" aria-label="'+T('More options')+'">'+ico('more')+'</summary><div class="menuList"><button id="scReset">'+ico('refresh')+T('Start over')+'</button><button id="scRemoveMenu" class="dangerItem" hidden>'+ico('trash')+'<span></span></button></div></details>'+
      '<button id="scHelp" aria-label="'+T('Help')+'">'+ico('help')+'</button><button id="scClose" aria-label="'+T('Close')+'">'+ico('x')+'</button></div>'+
      '<div class="scBody"><p role="alert" id="scSaveWarning" hidden>'+T('Draft unavailable. Keep this page open.')+'</p>'+
      // What is being counted: folded into one row, opened only when it is needed.
      '<div id="scSetup"'+(setup?'':' hidden')+'>'+(own()?'':'<div id="scYours" role="group" aria-label="'+T('Your medicines')+'" hidden></div>')+'<div class="scIdentification"><label>'+T(own()?'Item name':'Medicine')+'<span class="scNameField"><input id="scName" type="text" dir="auto" list="scNames" maxlength="140" placeholder="'+T(own()?'e.g. Gloves':'Name or brand')+'" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false"><span id="scNameText" aria-hidden="true" dir="auto"></span></span></label><label>'+T(own()?'Size (optional)':'Strength')+'<input id="scStrength" type="text" maxlength="80" list="scStrengths" placeholder="'+T(own()?'e.g. Large':'e.g. 10/160 mg')+'" dir="auto" autocomplete="off" autocorrect="off" autocapitalize="'+(own()?'words':'off')+'" spellcheck="false"></label></div><datalist id="scNames"></datalist><datalist id="scStrengths"></datalist>'+
      '<div id="scVariantArea" hidden><label for="scVariant">'+T('Select product')+'</label><select id="scVariant"></select></div><div id="scChoices"></div>'+
      '<div class="scKindPick"><label for="scKind">'+T('What are you counting?')+'</label><span class="scSelect">'+ico(kindIcon())+'<select id="scKind">'+(kindSet?'':'<option value="" selected disabled>'+T('Choose…')+'</option>')+
        kinds.map(([k,name])=>'<option value="'+k+'"'+(k===choice()?' selected':'')+'>'+T(name)+'</option>').join('')+'</select>'+ico('chev-d')+'</span></div>'+
      (own()?'<div id="scMine" role="group" aria-label="'+T('Your items')+'" hidden></div><div id="scOwn"><span id="scOwnAsk">'+T('Count in')+'</span><div class="scGrouping" role="group" aria-labelledby="scOwnAsk">'+['piece','box'].map(k=>'<button id="scOther'+k+'" data-other="'+k+'" aria-pressed="'+(k===kind)+'">'+T(units[k][0])+'</button>').join('')+'</div></div>':'')+
      (kindSet?'<p class="scHint">'+hint()+'</p>':'')+'<button id="scBegin">'+T(hasWork()?'Done':'Start counting')+'</button></div>'+
      '<div id="scCounting"'+(setup?' hidden':'')+'>'+
      '<button id="scProduct"><span class="scTile">'+ico(kindIcon())+'</span><span class="scWhat"><b></b><small></small></span><span class="scChange"></span></button>'+
      '<div id="scPlace" hidden><button id="scPrev" aria-label="'+T('Previous section')+'">'+ico('chev-l')+'</button><button id="scPick" aria-haspopup="dialog"><span><small id="scPlaceName"></small><b id="scPlaceSum"></b></span>'+ico('chev-d')+'</button><button id="scAfter" aria-label="'+T('Next section')+'">'+ico('chev-r')+'</button></div>'+
      (chosen2()?(sameAsLast?'<p class="scSame" id="scSame">'+T('Packed as at the last count. Check that it still is.')+'</p>':'')+packingBar()+'<div class="scCard">'+terms()+'</div>':asking())+
      '<button id="scAdd">'+ico('plus')+T('Add section')+'</button></div></div>'+
      '<div class="scResult"><div role="status" aria-live="polite" aria-atomic="true"><div class="scTotal"><span id="scTotalLabel">'+T('Total')+'</span> <strong id="scNumber"></strong></div><div id="scFormula" dir="ltr"></div><div id="scMessage"></div></div>'+
      '<div id="scAgain" hidden><span>'+T('Copied')+'.</span><button data-again>'+T('New count')+'</button></div>'+
      '<div id="scKeyboard"><button type="button" id="scNext">'+T('Next')+'</button><button type="button" id="scDone" aria-label="'+T('Hide keyboard')+'" title="'+T('Hide keyboard')+'">'+ico('chev-d')+'</button></div><div class="scActions"><button id="scCopy">'+ico('copy')+T('Copy total')+'</button><button id="scLog">'+T('Review')+'</button></div></div>';
    drawing=false;
    el('Strength').value=medStrength;
    const nameInput=el('Name'),nameText=el('NameText');
    const fromCard=medicine&&U.normText(medName)===U.normText(medicine.title);
    nameInput.value=fromCard?displayName(chosen()):medName;
    nameText.textContent=fromCard?nameInput.value:'';
    nameInput.closest('.scIdentification').classList.toggle('scFromCard',!!fromCard);
    const opts=(id,arr)=>el(id).replaceChildren(...arr.map(t=>new Option(t,t)));
    opts('Names',[...new Set([...stockNames.keys(),...catalog.map(d=>d.title),...(meds.length?['Concor COR']:[])])].sort());
    function variants(){
      const options=available();
      if(!options.some(d=>d.code===variant))variant=options.length===1?options[0].code:'';
      el('VariantArea').hidden=options.length<2;
      el('Variant').replaceChildren(new Option(T('Choose the form or brand'),''),...options.map(v=>new Option(U.label(v),v.code)));
      el('Variant').value=variant;
      const v=chosen(),choices=U.choices(v);
      opts('Strengths',choices);
      const chips=el('Choices');chips.replaceChildren();
      if(v){
        const label=document.createElement('span');label.textContent=L.form(v.form);chips.append(label);
        if(choices.length<=6)for(const s of choices){
          const chip=document.createElement('button');chip.dataset.strength=s;chip.textContent=s;
          chip.setAttribute('aria-pressed',String(medStrength===s));chips.append(chip);
        }
        if(!choices.length)label.textContent+='. '+T('Check the strength on the pack.');
      }
    }
    variants();
    function selectKind(){
      const v=chosen();
      if(v&&!hasWork()&&(v.kind!==kind||!kindSet)){kindSet=true;if(v.kind===kind)draw('Name');else change(v.kind,'Name')}
      else update();
    }
    nameInput.oninput=()=>{
      const text=nameInput.value;
      const previous=U.normText(medName);
      // Re-pasting the card label must resolve to the same product as opening it.
      const matched=own()?null:stockNames.get(text);
      if(matched&&matched.title!==text)medicine=ambiguous.has(text)?null:matched;
      else if(medicine&&U.normText(text)!==U.normText(medicine.title))medicine=null;
      medName=matched?.title||text;
      if(previous!==U.normText(medName))for(const section of sections){
        section.values.unitDrafts?.clear();
        section.values.openDrafts?.clear();
        section.values.otherLayout?.openDrafts?.clear();
      }
      nameText.textContent=matched&&matched.title!==text?text:'';
      medStrength=el('Strength').value='';variant='';variants();selectKind();
    };
    el('Variant').onchange=()=>{
      const v=available().find(x=>x.code===el('Variant').value);
      variant=v?.code||'';medStrength='';trackProduct();
      if(v&&v.kind!==kind)change(v.kind,'Variant');
      else draw('Variant');
    };
    el('Strength').oninput=()=>{medStrength=el('Strength').value;variants();update()};
    const pickKind=k=>{
      if(!kindSet){kindSet=true;const was=kind,cap=caplet;if((k===kind&&k!=='tablet')||(k==='tablet'&&was==='tablet'&&!cap)||(k==='caplet'&&was==='tablet'&&cap)){draw(setup?'Kind':'Layout');keep();return}}
      if(k==='tablet'||k==='caplet'){const was=caplet;caplet=k==='caplet';if(kind!=='tablet')change('tablet',setup?'Kind':'Unit');else if(was!==caplet){trackProduct();draw(setup?'Kind':'Unit')}keep();return}
      change(k==='own'?own()?kind:'piece':k,setup?'Kind':layoutSet?'Unit':'Layout');
    };
    el('Kind').onchange=()=>pickKind(el('Kind').value);
    if(el('Unit'))el('Unit').onchange=()=>pickKind(el('Unit').value);
    panel.querySelectorAll('[data-unit]').forEach(b=>b.onclick=()=>pickKind(b.dataset.unit));
    panel.querySelectorAll('[data-layout]').forEach(b=>b.onclick=()=>setLayout(b.dataset.layout));
    panel.querySelectorAll('input[data-key]').forEach(field=>{field.value=values[field.dataset.key];field.onfocus=()=>TypeOver.arm(field)});
    // Items already in the ledger: one tap, so the same item is never typed in two ways.
    if(el('Mine')){
      const list=(window.PharmacyOwnItems?.()||[]).slice(0,12);
      el('Mine').hidden=!list.length;
      if(list.length){const label=document.createElement('span');label.textContent=T('Your items');el('Mine').append(label)}
      for(const c of list){
        const b=document.createElement('button');b.dataset.mine=c.seq;
        b.textContent=L.product(c.name,c.strength)+L.sep+(L.ar?T(units[c.unit][0]):units[c.unit][0].toLowerCase());
        b.onclick=()=>{medicine=null;variant='';medName=c.name;medStrength=c.strength;kindSet=true;if(c.unit!==kind)change(c.unit);showSetup(false)};
        el('Mine').append(b);
      }
    }
    // Medicines already in the ledger: one tap, so the same medicine is never typed in two ways.
    if(el('Yours')){
      const list=(window.PharmacyCards?.()||[]).slice(0,12);
      el('Yours').hidden=!list.length;
      if(list.length){const label=document.createElement('span');label.textContent=T('Your medicines');el('Yours').append(label)}
      for(const c of list){
        const b=document.createElement('button');b.dataset.yours=c.seq;
        b.textContent=L.product(c.name,c.strength)+L.sep+(L.ar?T(units[c.unit]?.[0]||'Items'):(units[c.unit]?.[0]||'Items').toLowerCase());
        b.onclick=()=>{if(hasWork()){medicine=null;variant='';medName=c.name;medStrength=c.strength;kindSet=true;if(c.unit!==kind)change(c.unit)}else useCard(c);showSetup(false)};
        el('Yours').append(b);
      }
    }
    update();
    if(!priorProduct)trackProduct();
    if(focus)(el(focus)||(focus==='Layout'||focus==='Unit'?panel.querySelector('.scTiles button,.scPacking [aria-pressed=true],.scChips button'):null))?.focus({preventScroll:true});
    if(focus==='Layout'||focus==='Unit'){const tl=panel.querySelector('.scTiles'),foot=panel.querySelector('.scResult');if(tl&&foot){const over=tl.getBoundingClientRect().bottom-foot.getBoundingClientRect().top+10;if(over>0)panel.scrollTop+=over}}
    panel.scrollTop=scroll;
  }
  // The pack size typed now against the one remembered from the last saved count.
  function sizeChange(){
    if(!sameAsLast||!given||single())return null;
    const clean=v=>{const t=StockMath.digits(String(v??'')).trim();return /^[0-9]{1,9}$/.test(t)&&Number(t)>0?String(Number(t)):''};
    const now=[...new Set(sections.filter(s=>!s.values.each).map(s=>clean(s.values.size)).filter(Boolean))].filter(x=>x!==clean(given));
    return now.length?{a:fmt(Number(clean(given))),b:now.map(x=>fmt(Number(x))).join(', ')}:null;
  }
  function update(){
    saveSection();el('Again').hidden=true;
    {const same=el('Same'),ch=same&&sizeChange();if(same){same.textContent=ch?T('Pack size changed: {a} at the last count, {b} now.',ch):T('Packed as at the last count. Check that it still is.');same.classList.toggle('scChanged',!!ch)}}
    const {errors,n,total:partTotal,boxes,capacity}=StockMath.calculate(kind,values);
    const amounts=counted().map(totalFor);
    const total=!amounts.length||amounts.includes(undefined)?undefined:amounts.reduce((a,b)=>a+b,0n);
    renderList();
    const msgs={height:T('Use at least one layer.'),whole:T('Use whole numbers only, 0–9.'),length:T('Use up to 9 digits.'),positive:T('Enter at least 1 per pack.')};
    panel.querySelectorAll('input[data-key]').forEach(field=>{
      const k=field.dataset.key,err=errors[k],msg=el('Err'+k);
      field.setAttribute('aria-invalid',String(!!err));msg.hidden=!err;msg.textContent=msgs[err]||'';
      const raw=StockMath.digits(values[k]).trim(),min=k==='size'||k==='layers'?1:0;
      field.previousElementSibling.disabled=!!err||Number(raw|| (k==='groups'||k==='layers'?1:0))<=min;
      field.nextElementSibling.disabled=!!err&&err!=='height'&&err!=='positive'||Number(raw)>=999999999;
    });
    // The sum must work out row by row: loose packs show what they add in units.
    if(el('Noteextra'))el('Noteextra').textContent=n.extra&&n.size&&!errors.extra&&!errors.size?(L.ar?'= ':fmt(n.extra)+' × '+fmt(n.size)+' = ')+amount(n.extra*n.size):note('extra');
    if(el('Noteloose')&&!single())el('Noteloose').textContent=note('loose');
    panel.querySelectorAll('.scCard .scRow').forEach(x=>{const f=x.querySelector('input');if(f)x.classList.toggle('scWide',f.value.length>5)});
    if(el('Live'))drawLive(errors,n,capacity);
    if(byRow&&el('Packs')){
      const label=el('Packs'),sub=el('GapLabel');
      const mini=el('Mini');mini.replaceChildren();
      if(!errors.gaps&&capacity&&n.groups<=10n&&n.count<=12n&&n.layers<=3n){
        for(let layer=Number(n.layers)-1;layer>=0;layer--){
          const face=document.createElement('span');face.style.setProperty('--columns',n.count.toString());
          const area=Number(n.groups*n.count);
          for(let j=0;j<area;j++){
            const cell=document.createElement('i');if(values.positions.has(layer*area+j))cell.className='missing';else if(values.open?.has(layer*area+j))cell.className='partial';
            face.append(cell);
          }
          mini.append(face);
        }
      }
      const oversized=!!capacity&&!errors.gaps&&!StockMath.canMap(n);
      el('Gaps').disabled=!capacity||!!errors.gaps||oversized;
      el('Restore').hidden=!errors.gaps&&!errors.open;
      el('Restore').textContent=T('Reset map');
      const broken=!!errors.gaps||!!errors.open;
      label.parentElement.parentElement.parentElement.classList.toggle('scGapWarning',broken);
      const ask=single()?T('Any missing? Tap them off here'):T('Any missing or opened? Tap them off here');
      if(errors.gaps){label.textContent=T('Shelf size changed. Reset gaps or restore {x}.',{x:L.ltr(values.shape.replaceAll('x',' × '))});sub.textContent=''}
      else if(errors.open){label.textContent=T('Pack size changed. Review the open packs and apply the map again.');sub.textContent=''}
      else if(!capacity){label.textContent=ask;sub.textContent=T('Fill in the shelf size first.')}
      else if(oversized){label.textContent='= '+fmt(capacity)+' '+itemWord(capacity);sub.textContent=T('Too large for the map and 3D view. Use + Add section to count smaller areas.')}
      else{
        const full=capacity-n.gaps-n.open,fullWord=n.open?L.ar?itemWord(full)+' ممتلئة':'full '+itemWord(full):itemWord(full);
        // In Arabic the sum would end beside the wrong number, so the same facts are put in words.
        label.textContent=L.ar?'= '+fmt(full)+' '+fullWord:L.ltr((n.gaps||n.open?[fmt(capacity),n.gaps&&fmt(n.gaps),n.open&&fmt(n.open)].filter(Boolean).join(' − ')+' ':'')+'= '+fmt(full))+' '+fullWord;
        sub.textContent=[n.gaps&&(L.ar?T('{a} of {b} missing',{a:fmt(n.gaps),b:fmt(capacity)}):T('{n} missing',{n:fmt(n.gaps)})),n.open&&T('{n} open',{n:fmt(n.open)})].filter(Boolean).join(L.sep)||ask;
      }
      if(el('OpenRow')){el('OpenRow').hidden=!n.open||broken;el('OpenLeft').textContent=amount(n.remaining)}
    }
    const ready=total!==undefined&&chosen2();
    readyNow=ready;syncGo();
    let formula='';
    if(ready&&partTotal!==undefined){
      // Same terms as the card above, so the sum can be read from top to bottom.
      if(byRow)formula=single()?fmt(capacity-n.gaps):fmt(capacity-n.gaps-n.open)+' × '+fmt(n.size)+(n.open?' + '+fmt(n.remaining):'');
      else if(n.open)formula=fmt(boxes-n.open)+' × '+fmt(n.size)+' + '+fmt(n.remaining); // Full boxes, then what is left in the opened ones.
      else formula=[...(flat?[]:[fmt(n.groups)]),fmt(n.count),...(solo()?[]:[fmt(n.size)])].join(' × ');
      if(n.extra&&!(n.open&&!byRow))formula+=' + '+fmt(n.extra)+' × '+fmt(n.size);
      if(n.loose)formula+=' + '+fmt(n.loose);
    }
    // While a later section is still empty, what is already counted stays on screen as "So far", never as a total of 0.
    const done=amounts.filter(a=>a!==undefined),soFar=sections.length>1&&done.length>0&&(!ready||untouched(sections[currentSection]))?done.reduce((a,b)=>a+b,0n):undefined;
    const shownTotal=ready?total:soFar;
    el('TotalLabel').textContent=T(soFar!==undefined?'So far':'Total');
    const result=(shownTotal!==undefined?fmt(shownTotal):'0')+' '+unitName(shownTotal);
    const unitText=document.createElement('small');unitText.textContent=kindSet?unitName(shownTotal):'';
    el('Number').replaceChildren((shownTotal!==undefined?fmt(shownTotal):'0')+' ',unitText);
    el('Number').classList.toggle('scWait',!ready);
    el('Number').classList.toggle('scLong',result.length>19);
    el('Formula').textContent=sections.length>1?(ready?amounts.map(fmt).join(' + '):''):/[×+]/.test(formula)?formula:'';
    const stuck=incomplete();
    el('Message').textContent=ready?'':!kindSet?T('Choose what you are counting.'):!layoutSet?T('Choose how it is packed.'):partTotal!==undefined&&stuck>=0?T('Section {n} is incomplete.',{n:stuck+1}):errors.boxes==='count'?T('More opened boxes than boxes. Check the number of boxes.'):errors.boxes?T('An opened box no longer fits the box size. Tap it to check.'):Object.keys(errors).length?T('Check the highlighted numbers.'):byRow&&boxes!==undefined&&!single()?T('Enter the pack size for the unit total.'):T('Fill in the blank counts.');
    latestNote=ready?counted().map((s,i,all)=>(all.length>1?'#'+(i+1)+' ':'')+describe(s)).join(' | '):'';
    const v=chosen();
    const caption=[L.product(displayName(v),medStrength.trim()),available().length>1||v?.kind==='tube'?L.form(v?.form||''):''].filter(Boolean).join(' ');
    const what=el('Product');
    what.classList.toggle('scNone',!caption);
    what.querySelector('b').textContent=caption||T('Name and strength');
    what.querySelector('small').textContent=!caption?T('Add before you review'):!kindSet?'':kind==='tablet'&&caplet?T('Caplets, counted as tablets'):T('Counting in {unit}',{unit:named(false)});
    what.querySelector('.scChange').textContent=T(caption?'Change':'Add');
    let problem='';
    if(available().length>1&&!v)problem=T('Select the product before logging.');
    else if(U.conflict(v,medStrength))problem=T('This strength belongs to another product option. Check the pack.');
    else if(U.placeholder(medStrength))problem=T('Enter the strength printed on the pack.');
    else if(v&&v.kind!=='unit'&&v.kind!==kind)problem=T('Check the counting unit for {x} ({form}).',{x:L.iso(v.title),form:L.form(v.form)});
    else if(ready&&total>9007199254740991n)problem=T('Quantity too large to log.');
    else if(ready&&sections.length>1&&latestNote.length>3000)problem=T('Log fewer sections together.');
    what.classList.toggle('scGapWarning',!!problem);
    latest=ready?total:null;el('Log').disabled=!ready||!!problem;
    if(problem)el('Message').textContent=problem;
    el('Copy').disabled=!ready;el('Copy').lastChild.textContent=T('Copy total');
    copyText=ready?result:'';
    const fieldList=visibleFields();
    fieldList.forEach((f,i)=>f.enterKeyHint=!setup&&i===fieldList.length-1?'done':'next');
    const sizes=el('Sizes');sizes?.replaceChildren();
    if(sizes&&!single()&&!values.size)for(const size of S.pack(identity())){
      const use=document.createElement('button');use.dataset.packSize=size;
      use.textContent=T('Use verified size: {q} per pack',{q:L.ar?amount(size):size+' '+unitName(BigInt(size))});sizes.append(use);
    }
    keep();
  }
  function change(next,focus){
    if(next!=='tablet')caplet=false;
    if(U.own(next)){medicine=null;variant=''}
    if(next===kind)return;
    saveSection();
    for(const section of sections){
      const v=section.values,was=!!v.each;
      if(was){v.size=v.eachSize||'';delete v.eachSize}
      StockMath.switchUnit(v,kind,next);
      if(was){if(StockMath.single(next))delete v.each;else{v.eachSize=v.size;v.size='1'}}
    }
    kind=next;
    expanded=!!(values.extra||values.loose);
    draw(focus);
  }
  panel.addEventListener('input',e=>{
    const k=e.target.dataset.key;if(!k)return;
    values[k]=e.target.value;update();if(typing)requestAnimationFrame(positionKeyboard);
  });
  panel.addEventListener('focusout',e=>{
    const k=e.target.dataset.key;if(drawing)return;
    // An empty box already counts as 1, so nothing is worked out or drawn again here: redrawing the
    // section list while a finger is on it would lose the tap.
    if((k==='groups'||k==='layers')&&!e.target.value.trim()){values[k]='1';e.target.value='1';e.target.setAttribute('aria-invalid','false');keep()}
  });
  const visibleFields=()=>[...panel.querySelectorAll('#scName,#scStrength,input[data-key]')].filter(x=>!x.closest('[hidden]'));
  let typing=null;
  // On the last number, once the sum is complete, the bar offers Review itself: one tap from the last field to the review.
  function syncGo(){
    const b=el('Next');if(!b||!typing)return;
    const last=!setup&&typing===visibleFields().at(-1),go=last&&readyNow;
    b.hidden=last&&!go;b.textContent=T(go?'Review':'Next');b.classList.toggle('scGo',go);
  }
  const mobile=matchMedia('(max-width: 700px), (pointer: coarse), (max-height: 575px)');
  function positionKeyboard(){
    if(!typing||!panel.open||!mobile.matches||!panel.contains(typing))return;
    const v=window.visualViewport;
    panel.classList.add('scTyping');
    panel.style.setProperty('--visible',Math.floor(v?.height||innerHeight)+'px');
    panel.style.setProperty('--offset',Math.floor(v?.offsetTop||0)+'px');
    syncGo();
    const field=typing.closest('.scRow')||typing;
    const a=field.getBoundingClientRect(),p=panel.getBoundingClientRect();
    const top=p.top+6,bottom=p.bottom-panel.querySelector('.scResult').offsetHeight-8;
    if(a.bottom>bottom)panel.scrollTop+=a.bottom-bottom;
    else if(a.top<top)panel.scrollTop+=a.top-top;
  }
  function showSetup(on){
    if(!on)trackProduct();
    setup=on;typing=null;draw();panel.scrollTop=0;
    el(on?'Back':'Product').focus({preventScroll:true});
  }
  panel.addEventListener('cancel',e=>{if(e.target!==panel)return;if(el('More')?.open){e.preventDefault();el('More').open=false;return}if(setup){e.preventDefault();showSetup(false)}});
  function finishTyping(){
    typing=null;panel.classList.remove('scTyping');
  }
  panel.addEventListener('focusin',e=>{
    if(!visibleFields().includes(e.target))return;
    typing=e.target;requestAnimationFrame(positionKeyboard);
  });
  panel.addEventListener('focusout',()=>{
    // Let a tap on a switch finish before the keyboard strip changes the layout.
    setTimeout(()=>{if(!visibleFields().includes(document.activeElement))finishTyping()},200);
  });
  for(const event of ['resize','scroll'])window.visualViewport?.addEventListener(event,()=>requestAnimationFrame(positionKeyboard));
  // Android Back closes the keyboard but leaves the box selected. Once the screen has stayed
  // tall again, show Review. An iPhone leaves the box by itself, and resizes between boxes.
  let lowest=0,grown;
  if(/Android/.test(navigator.userAgent))window.visualViewport?.addEventListener('resize',()=>{
    const h=window.visualViewport.height;
    clearTimeout(grown);
    if(!typing){lowest=0;return}
    if(lowest&&h>lowest+120)grown=setTimeout(()=>{lowest=0;typing?.blur()},300);
    else lowest=lowest?Math.min(lowest,h):h;
  });
  function advance(done){
    const fields=visibleFields(),i=fields.indexOf(typing);
    if(!done&&setup&&i===fields.length-1){showSetup(false);firstField().focus();return} // From the strength straight to the first number.
    if(!done&&i>=0&&fields[i+1])fields[i+1].focus();
    else {typing?.blur();finishTyping()}
  }
  panel.addEventListener('pointerdown',e=>{if(e.target.closest('#scKeyboard'))e.preventDefault()});
  panel.addEventListener('keydown',e=>{
    // The name and strength too, where the phone keyboard shows Next. On a computer Enter picks a suggestion.
    if(e.key!=='Enter'||e.isComposing||!(e.target.dataset.key||mobile.matches&&visibleFields().includes(e.target)))return;
    e.preventDefault();advance(false);
  });
  panel.addEventListener('click',async e=>{
    const b=e.target.closest('button');
    if(el('More')?.open&&!e.target.closest('#scMore summary'))el('More').open=false;
    if(!b)return;
    const {step}=b.dataset;
    if(b.id==='scProduct'){showSetup(true);return}
    if(b.id==='scBack'){showSetup(false);return}
    if(b.id==='scBegin'){const first=!hasWork();showSetup(false);if(first)firstField().focus();return}
    if(b.id==='scPick'){showList();return}
    if(b.id==='scPrev'||b.id==='scAfter'){navigate(currentSection+(b.id==='scPrev'?-1:1));const same=panel.querySelector('#'+b.id);(same.disabled?el('Pick'):same).focus({preventScroll:true});return}
    if(b.dataset.shut!==undefined){b.closest('dialog').close();return}
    if(b.id==='scNext'&&b.classList.contains('scGo')){advance(true);panel.querySelector('#scLog')?.click();return}
    if(b.id==='scAskKind'){askUnit=true;draw();return}
    if(b.id==='scNext'||b.id==='scDone'){advance(b.id==='scDone');return}
    if(b.dataset.packSize){values.size=el('size').value=b.dataset.packSize;update();return}
    if(b.dataset.strength){medStrength=b.dataset.strength;el('Strength').value=medStrength;el('Strength').oninput();el('Strength').focus();return}
    if(b.dataset.section!==undefined){navigate(+b.dataset.section);return}
    if(b.id==='scAdd'){
      if(sections.length>=12||totalFor(sections[currentSection])===undefined)return;
      sections.push({values:{...fresh(),size:values.size},byRow,flat});navigate(sections.length-1);return
    }
    if(b.id==='scRemoveMenu'){
      if(sections.length<2||!await ask(T('Remove section {n} from this count?',{n:currentSection+1}),T('Remove')))return;
      sections.splice(currentSection,1);navigate(Math.max(currentSection-1,0));return
    }
    if(b.dataset.other){const to=b.dataset.other==='own'?own()?kind:'piece':b.dataset.other;change(to,'Other'+b.dataset.other);return}
    if(step){
      const field=b.parentElement.querySelector('input'),k=field.dataset.key;
      const x=Number(StockMath.digits(field.value).trim()||(k==='groups'||k==='layers'?1:0));
      values[k]=field.value=String(x+Number(step));update();return;
    }
    if(b.id==='scGaps'){editGaps();return}
    if(b.id==='scRestore'){
      if(!await ask(T('Mark every position in this section as full?'),T('Reset map')))return;
      Object.assign(values,{shape:'',positions:new Set(),open:new Map(),openDrafts:new Map(),openInfo:new Map()});update();return;
    }
    if(b.id==='scHelp'){PharmacyGuide.open('cartons');return}
    if(b.id==='scClose')panel.close();
    if(b.id==='scLog'&&latest!==null){
      // A section with nothing typed is not part of the count.
      if(counted().length<sections.length){sections=counted();currentSection=Math.min(currentSection,sections.length-1);({values,byRow}=sections[currentSection]);flat=!byRow&&!!sections[currentSection].flat}
      const mine=onCard(),v=chosen(),form=mine?mine.form:v?.kind==='unit'&&kind==='unit'?'':kind==='tablet'&&caplet?'Caplet':U.formOf(v,kind);
      const name=v?.title||medName.trim();
      trackProduct();keep();
      const sizes=single()?[]:[...new Set(sections.filter(s=>!s.values.each).map(s=>Number(StockMath.calculate(kind,s.values).n.size)))];
      try{
        if(!storageOK||!S.write('tally',{draftId,baseline,started,needsCheck,sizes,sizeChange:sizeChange(),strip:stripKinds.includes(kind)&&Number(lastStrip)||0,fromCard:!!mine,cardItem:mine?.item||'',layout:layoutOf(sections[0].byRow,sections[0].flat,sections[0].values),requireForm:!mine&&!!v&&!form,name,strength:medStrength.trim(),unit:mine?mine.unit:kind,quantity:Number(latest),form,variant:v?.code||'',note:latestNote,lines:sections.map(x=>({note:describe(x),total:Number(totalFor(x))}))}))throw Error();
        working=false;panel.inert=true; // A tap while the next page opens would change the screen, not the review.
        location.assign('ledger.html?review=1')
      }catch{working=true;panel.inert=false;el('Message').textContent=T('Enable session storage to transfer a count.')}
    }
    if(b.id==='scReset'||b.dataset.again!==undefined){if(hasWork()&&!await ask(T('Clear all sections of this calculation? Logged stock will not change.'),T('Start over')))return;S.reset();initialize(medicine);draw('count');panel.scrollTop=0}
    if(b.id==='scLiveOpen'){editGaps();if(gaps.open){fromLive=true;ge('Done').disabled=false;showStack()}return}
    if(b.id==='scExpand'){expanded=true;draw();panel.querySelector('#scExtras input').focus();return}
    if(b.id==='scOpenBox'||b.dataset.openbox){openBox(b.dataset.openbox===undefined?-1:Number(b.dataset.openbox));return}
    if(b.dataset.dropbox){values.openBoxes.splice(Number(b.dataset.dropbox),1);saveSection();draw();keep();return}
    if(b.id==='scCopy'&&copyText){
      try{await navigator.clipboard.writeText(copyText);b.lastChild.textContent=T('Total copied');if(!medName.trim())el('Again').hidden=false}
      catch{const r=document.createRange();r.selectNodeContents(el('Number'));const s=window.getSelection();s.removeAllRanges();s.addRange(r);b.lastChild.textContent=T('Select and copy')}
      clearTimeout(timer);timer=setTimeout(()=>{b.lastChild.textContent=T('Copy total')},2000);
    }
  });
  function initialize(d){
    working=true;lastStrip='';draftId=crypto.randomUUID();baseline=null;started=Date.now();needsCheck=false;priorProduct='';storageOK=true;
    captureStart();
    sections=[];currentSection=0;
    medicine=d||null;medName=d?.title||'';medStrength='';originalName=U.normText(medName);
    variant=d&&![277,313].includes(d.id)?String(d.id):'';
    kind=chosen()?.kind||(d?StockMath.suggest(d.form):'tablet');caplet=kind==='tablet'&&/caplet/i.test(d?.form||'');byRow=false;flat=false;values=fresh();
    // A medicine card already says what it is. Otherwise the person chooses.
    kindSet=!!d;layoutSet=false;expanded=false;sameAsLast=false;given='';startedFrom=null;
  }
  // A card already says what the medicine is. If it was counted before, it also says how it was packed.
  // The numbers are never filled in: they are counted again every time.
  function useCard(c){
    medicine=null;variant='';medName=c.name;medStrength=c.strength;originalName=U.normText(medName);
    kind=units[c.unit]?c.unit:'unit';caplet=kind==='tablet'&&/caplet/i.test(c.form||'');kindSet=true;
    values=fresh();byRow=false;flat=false;layoutSet=false;sameAsLast=false;given='';
    const product={name:c.name,strength:c.strength,form:c.form,unit:c.unit},last=S.shape(product);
    if(last&&!(last==='each'&&single())){
      layoutSet=true;sameAsLast=true;byRow=last==='rows';flat=last==='boxes'||last==='each';
      if(last==='each'){values.each=true;values.size='1'}
      else if(!single()){const [size]=S.pack(product);if(size){values.size=given=String(size)}}
    }
    startedFrom={name:medName,strength:medStrength,kind,form:c.form,unit:c.unit,item:c.item};priorProduct='';askUnit=false;
  }
  function open(d,edit=false,card=null,opts=null){
    if(panel.open)return;
    const saved=S.read('draft');
    if(S.read('pending')){location.assign('ledger.html?review=1');return}
    setup=false;
    const begin=()=>{
      S.reset();initialize(d);if(card)useCard(card);draw();
      if(!panel.open)panel.showModal();
      panel.scrollTop=0;el('Close').focus({preventScroll:true});
    };
    if(!saved){begin();return}
    working=false;
    panel.innerHTML='<div class="scResume"><h2 id="scTitle">'+T('Unfinished count')+'</h2><p></p><small></small><button id="scResume">'+T('Resume count')+'</button><button id="scFresh">'+T('Discard and start new')+'</button><button id="scCloseDraft">'+T('Cancel')+'</button></div>';
    panel.querySelector('p').textContent=L.product(saved.medName,saved.medStrength)+(saved.medName?'\n':'')+T(saved.kind==='tablet'&&saved.caplet?'Caplets':units[saved.kind][0]);
    panel.querySelector('small').textContent=T(S.durable?'Saved on this device, {t}':'Saved in this tab, {t}',{t:L.ar?L.date(new Date(saved.stamp+3*3600000).toISOString().slice(0,10),false)+L.sep+new Date(saved.stamp).toLocaleTimeString('en-GB',{timeZone:'Asia/Kuwait',hour:'2-digit',minute:'2-digit'}):new Date(saved.stamp).toLocaleString('en-GB',{timeZone:'Asia/Kuwait',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})});
    el('Resume').onclick=()=>restore(saved);
    el('Fresh').onclick=async()=>{if(await ask(T('Discard the unfinished calculation? Logged stock will not change.'),T('Discard')))begin()};
    el('CloseDraft').onclick=()=>panel.close();
    panel.showModal();if(edit)restore(saved,opts);
  }
  window.editStockCalculation=o=>S.ready?S.ready.then(()=>open(null,true,null,o)):open(null,true,null,o);
  window.countStockCard=c=>S.ready?S.ready.then(()=>open(null,false,c)):open(null,false,c);
  panel.addEventListener('close',()=>{finishTyping();working=false;panel.inert=false});
  window.addEventListener('pageshow',e=>{
    if(e.persisted&&panel.open){
      if(gaps.open)gaps.close();
      panel.close();working=false;
    }
  });
  document.addEventListener('click',e=>{
    const trigger=e.target.closest('[data-stock]');if(!trigger)return;
    const id=Number(trigger.dataset.stock);
    const record=id?(typeof meds!=='undefined'?meds:data)[id-1]:null;
    S.ready?S.ready.then(()=>open(record)):open(record);
  });
  function routeStock(){
    if(S.ready&&!routeStock.ready){S.ready.then(()=>{routeStock.ready=true;routeStock()});return}
    if(location.hash==='#stock')open(null);else if(panel.open)panel.close();
  }
  window.addEventListener('hashchange',routeStock);
  panel.addEventListener('close',()=>{if(location.hash==='#stock')try{history.replaceState(null,'',location.pathname+location.search)}catch{}});
  routeStock();
})();
