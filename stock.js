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
      if(shelf.open?.size)cache.set(from,{open:shelf.open,openSize:shelf.openSize,shape:shelf.shape});
      const old=cache.get(to);
      shelf.open=old?.open??new Map();shelf.openSize=old?.openSize;
      if(old&&old.shape!==shelf.shape)shelf.openSize='recheck';
      if(old&&shelf.positions.size)for(const id of shelf.positions)shelf.open.delete(id);
      cache.delete(to);
    }
  }
  // How the stock is packed: 'cartons' (cartons x boxes x units), 'boxes' (boxes x units, no
  // carton level) or 'rows' (rows x columns x layers). Each keeps its own numbers, so switching
  // back and forth never loses what was typed. A layout seen for the first time starts from the
  // same quantity when that is certain; a layered or incomplete shelf never is.
  const shelfKeys=['groups','count','layers','showLayers','positions','shape','mapView','open','openSize','openDrafts'];
  function switchLayout(values,from,to){
    if(from===to)return;
    const now=Object.fromEntries(shelfKeys.map(k=>[k,values[k]]));
    const stash=values.layouts??={};
    stash[from]=now;
    let next=stash[to];delete stash[to];
    if(!next){
      next={groups:'1',count:'',layers:'1',positions:new Set(),shape:'',mapView:undefined,open:new Map(),openSize:undefined,openDrafts:undefined};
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
    try{for(const k of kept)sessionStorage.removeItem('personal-'+k);for(const k of Object.keys(localStorage))if(k.startsWith('personal-pack:'))localStorage.removeItem(k)}catch{}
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
  function forget(product){try{localStorage.removeItem('personal-pack:'+PharmacyUnits.key(product))}catch{}}
  return {forget,encode,decode,read,write,clear,reset,wipe,pack,ready,get durable(){return durable}};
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
  const icons={tablet:'tablet',capsule:'capsule',pen:'pen',tube:'tube',drops:'drop',patch:'patch',piece:'box',box:'box'};
  const own=()=>U.own(kind);
  const choice=()=>!kindSet?'':kind==='tablet'&&caplet?'caplet':own()?'own':kind;
  const kindIcon=()=>!kindSet?'count':kind==='tablet'&&caplet?'caplet':icons[kind]||'other';
  // The packing menu. Single items (tubes, bottles) have no units inside, so their carton holds them directly.
  const layout=()=>byRow?'rows':flat?'boxes':'cartons';
  const fmt=n=>n.toLocaleString('en-US');
  const fresh=()=>({count:'',size:'',groups:'1',layers:'1',extra:'',loose:'',shape:'',positions:new Set()});
  let kind='tablet',caplet=false,values=fresh(),medicine=null,expanded=false,copyText='',timer;
  // Nothing is chosen for the person: what is counted and how it is packed both start empty.
  let kindSet=false,layoutSet=false;
  let latestNote='',byRow=false,flat=false,medName='',medStrength='',latest=null;
  const catalog=typeof meds!=='undefined'?meds:data;
  const U=PharmacyUnits,S=StockSession;
  let draftId='',baseline=null,needsCheck=false,priorProduct='',working=false,storageOK=true,started=0;
  const identity=()=>({name:chosen()?.title||medName.trim(),strength:medStrength.trim(),form:kind==='tablet'&&caplet?'Caplet':U.formOf(chosen(),kind),unit:kind});
  const stockNames=new Map(),ambiguous=new Set();
  for(const d of catalog){
    const label=StockMath.itemName(d);
    if(stockNames.has(label))ambiguous.add(label);
    stockNames.set(label,d);
  }
  function keep(){
    if(!working||!draftId||S.read('pending'))return;
    if(!hasWork()&&!medStrength&&!byRow&&!flat&&(!medName.trim()&&kind==='tablet'||medicine&&medName===medicine.title&&kind===StockMath.suggest(medicine.form))){
      if(S.read('draft')?.draftId===draftId)S.reset();
      return;
    }
    storageOK=S.write('draft',{draftId,started,baseline,needsCheck,priorProduct,stamp:Date.now(),kind,kindSet,layoutSet,caplet,sections,currentSection,expanded,variant,medName,medStrength,originalName,medicineId:medicine?.id,
      grid:gaps.open?{empty:draft,opened,view,info}:null});
    if(el('SaveWarning'))el('SaveWarning').hidden=storageOK;
  }
  // Compared when the product row is closed, not at every letter. Filling in a name, strength
  // or form that was empty is not a change of product.
  function trackProduct(){
    const p=identity(),now=[p.name,p.strength,p.form].map(x=>U.normText(x)),before=priorProduct.split('|');
    if(priorProduct&&now.some((x,i)=>before[i]&&before[i]!==x)&&(before[0]||before[1])&&sections.some(s=>s.values.size||s.values.extra||s.values.loose||s.values.open?.size||s.values.unitDrafts?.size))needsCheck=true;
    priorProduct=now.join('|');
  }
  function captureStart(){
    const id=draftId;
    StockStore.revision().then(({data:d})=>{
      if(draftId===id&&working&&Number.isSafeInteger(d.revision)){baseline=d.revision;keep()}
    }).catch(()=>{});
  }
  function restore(s){
    ({draftId,started,baseline,needsCheck,priorProduct,kind,sections,currentSection,expanded,variant,medName,medStrength,originalName}=s);caplet=kind==='tablet'&&!!s.caplet;
    medicine=catalog.find(d=>d.id===s.medicineId)||null;
    kindSet=s.kindSet??true;layoutSet=s.layoutSet??true;
    // A draft from before the packing menu kept one other layout instead of one per layout.
    for(const s of sections)if(s.values.otherLayout){s.values.layouts={[s.byRow?'cartons':'rows']:s.values.otherLayout};delete s.values.otherLayout}
    ({values,byRow}=sections[currentSection]);flat=!byRow&&!!sections[currentSection].flat;
    S.clear('tally');working=true;draw();panel.scrollTop=0;
    if(s.grid)editGaps(s.grid);
  }
  let sections=[],currentSection=0,variant='',originalName='';
  const totalFor=section=>StockMath.calculate(kind,section.values).total;
  function saveSection(){
    sections[currentSection]={values,byRow,flat};
  }
  function hasWork(){
    const filled=v=>v&&(v.count||v.positions.size||v.groups!=='1'||v.layers!=='1');
    return sections.length>1||!!(values.size||values.extra||values.loose||values.unitDrafts?.size||filled(values)||Object.values(values.layouts??{}).some(filled));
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
    let shape=s.byRow?many(n.groups,'row')+' × '+many(n.count,'column')+' × '+many(n.layers,'layer'):s.flat?(n.extra?fmt(n.count)+' boxes':''):fmt(n.groups)+(n.groups===1n||n.groups===1?' carton of ':' cartons of ')+fmt(n.count);
    if(n.gaps)shape+=', '+fmt(n.gaps)+' missing';
    if(n.extra)shape+=', '+fmt(n.extra)+' extra';
    if(n.open)shape+=', '+fmt(n.open)+' open with '+fmt(n.remaining)+' '+unitEnglish(n.remaining)+' left';
    const full=boxes-n.open;
    return (shape?shape+'. ':'')+fmt(full)+(single()?' '+unitEnglish(full):(n.open?' full':'')+(String(full)==='1'?' pack of ':' packs of ')+fmt(n.size))+(n.loose?', plus '+fmt(n.loose)+' loose':'')+'.';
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
    return single()?T('Missing {unit}',{unit:named(false)}):T('Missing packs');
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
    gaps.scrollTop=gridOffset;refreshGaps();
  }
  function showStack(){
    if(disposeStack)return;
    gridOffset=gaps.scrollTop;
    // Snapshot only. The 2D editor (including selection, history and scroll) stays mounted.
    disposeStack=window.PharmacyStack.mount(ge('Stack'),gridRows,gridCols,height,new Set(draft),new Map(opened));
    ge('Stack').hidden=false;ge('Map').hidden=true;
    ge('Flat').setAttribute('aria-pressed','false');
    ge('Depth').setAttribute('aria-pressed','true');
    ge('Done').textContent=T('Edit in 2D');ge('Cancel').textContent=T('Back');
    gaps.scrollTop=0;
  }
  gaps.addEventListener('cancel',e=>{if(disposeStack){e.preventDefault();leaveStack()}});
  gaps.addEventListener('close',()=>{leaveStack();keep()});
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
  function setOpen(id,y,x){
    const size=openLimit,many=L.ar?L.the(kind):unitName(2n),one=L.ar?L.the(kind):unitName(1n),strips=stripKinds.includes(kind);
    const saved=info.get(id),current=opened.get(id);
    // An older entry that also had single units no longer adds up here, so it opens by unit with the same number.
    const usable=saved&&saved.unit===kind&&saved.shape===shapeKey()&&saved.method==='strip'&&StockMath.stripTotal(saved)===current;
    let method=usable||(strips&&current===undefined)?'strip':'direct';
    if(!strips)method='direct';
    const g0=usable?saved.groups[0]:{strips:'',per:lastStrip},g1=usable?saved.groups[1]:null;
    const box=document.createElement('dialog');box.id='packDialog';
    box.setAttribute('aria-labelledby','packTitle');
    const chips=[7,10,14,15].map(n=>'<button type="button" data-per="'+n+'" aria-label="'+T('{n} per strip',{n})+'">'+n+'</button>').join('');
    const group=(i,g)=>'<fieldset class="packGroup" data-group="'+i+'"'+(i&&!g?' hidden':'')+'><legend>'+T(i?'Strips of another size':'Full strips')+(i?' <button type="button" class="packDrop" data-drop>'+T('Remove')+'</button>':'')+'</legend>'+
      '<div class="packChips" role="group" aria-label="'+T('Common strip sizes')+'">'+chips+'</div>'+
      stepper('packPer'+i,T('{unit} per strip',{unit:named()}),g?.per??'',T('Type any size'))+
      stepper('packStrips'+i,T('Full strips left'),g?.strips??'')+'</fieldset>';
    box.innerHTML='<form novalidate><div class="packHead"><h2 id="packTitle">'+T('Open pack')+'</h2><p>'+(height>1?layerLabel(view)+L.sep:'')+T('row {y}, column {x}',{y,x})+'</p></div>'+
      '<p class="packFull">'+T('Full pack: {q}',{q:'<b>'+amount(size)+'</b>'})+'</p>'+
      '<p class="packAsk" id="packAsk">'+T('How many {unit} are left?',{unit:many})+'</p>'+
      '<div class="packMethod" role="group" aria-labelledby="packAsk"'+(strips?'':' hidden')+'><button type="button" data-method="strip">'+T('By strip')+'</button><button type="button" data-method="direct">'+T('By {unit}',{unit:one})+'</button></div>'+
      '<div id="packStrip">'+group(0,g0)+group(1,g1)+
      '<button type="button" class="packAdd" id="packAddGroup"'+(g1?' hidden':'')+'><span aria-hidden="true">+</span> '+T('Strips of a different size')+'</button>'+
      '</div>'+
      '<div id="packDirect">'+stepper('packLeft',T('{unit} left',{unit:named()}),current??'')+
      '<div class="packChips packFractions" role="group" aria-label="'+T('Part of a full pack')+'"></div></div>'+
      '<div class="packFoot"><div class="packSum" role="status" aria-live="polite"><strong id="packFormula"></strong><span id="packOf"></span><small id="packNext"></small></div>'+
      '<p class="packError" role="alert" id="packError"></p>'+
      '<div class="packActions"><button type="button" data-act="cancel">'+T('Cancel')+'</button><button type="button" data-act="missing" hidden>'+T('Mark missing')+'</button><button type="button" data-act="full" hidden>'+T('Mark full')+'</button><button type="submit" id="packSet">'+T('Set')+'</button></div></div></form>';
    const q=s=>box.querySelector(s),form=q('form');
    const fracs=StockMath.fractions(size);
    q('.packFractions').innerHTML=fracs.map(f=>'<button type="button" data-left="'+f.left+'">'+L.ltr(f.label+' = '+fmt(f.left))+'</button>').join('');
    q('.packFractions').hidden=!fracs.length;
    const wasMarked=opened.has(id)||draft.has(id);
    const sectionTotal=(e,o)=>StockMath.calculate(kind,{...values,positions:e,open:o,openSize:String(size),shape:e.size||o.size?shapeKey():''}).total;
    const now=sectionTotal(draft,opened);
    function read(){
      const groups=[0,1].filter(i=>!q('[data-group="'+i+'"]').hidden).map(i=>({strips:q('#packStrips'+i).value,per:q('#packPer'+i).value}));
      const blank=method==='strip'?groups.every(g=>!g.strips.trim()):!q('#packLeft').value.trim();
      const raw=StockMath.digits(q('#packLeft').value).trim();
      const left=method==='strip'?StockMath.stripTotal({groups}):/^[0-9]{1,9}$/.test(raw)?Number(raw):raw?null:0;
      return {groups,left,blank};
    }
    function render(){
      for(const b of box.querySelectorAll('[data-method]'))b.setAttribute('aria-pressed',String(b.dataset.method===method));
      q('#packStrip').hidden=method!=='strip';q('#packDirect').hidden=method!=='direct';
      q('#packAddGroup').hidden=!q('[data-group="1"]').hidden;
      for(const i of [0,1]){
        const per=StockMath.digits(q('#packPer'+i).value).trim();
        for(const c of q('[data-group="'+i+'"]').querySelectorAll('[data-per]'))c.setAttribute('aria-pressed',String(c.dataset.per===per));
      }
      const {groups,left,blank}=read();
      for(const c of box.querySelectorAll('[data-left]'))c.setAttribute('aria-pressed',String(method==='direct'&&+c.dataset.left===left));
      const state=blank?'blank':StockMath.openState(left,size);
      let formula='';
      if(left!==null&&!blank){
        if(method==='strip'){
          const parts=groups.filter(g=>Number(StockMath.digits(g.strips)||0)).map(g=>fmt(+StockMath.digits(g.strips))+' × '+fmt(+StockMath.digits(g.per)));
          formula=(parts.length>1||parts[0]?.includes('×')?parts.join(' + ')+' = ':'')+fmt(left);
        }else formula=fmt(left);
      }
      q('#packFormula').textContent=formula&&L.ltr(formula);
      q('#packOf').textContent=left!==null&&!blank&&left<=size?T('of {q} left, {n} used',{q:amount(size),n:fmt(size-left)}):T('of {q} left',{q:amount(size)});
      const missingStrip=method==='strip'&&groups.some(g=>StockMath.digits(g.strips).trim()&&+StockMath.digits(g.strips)>0&&!+StockMath.digits(g.per));
      q('#packError').textContent=missingStrip?T('Enter how many {unit} are in each strip.',{unit:many}):
        left===null?T('Use whole numbers only, 0–9.'):
        state==='empty'?T('Nothing left means this pack is empty. Mark it missing instead.'):
        state==='full'?T('That is a full pack. Mark it full instead.'):
        state==='over'?T('More than a full pack ({n}). Check the strips. Count stock outside this pack as Loose outside the map.',{n:fmt(size)}):'';
      q('[data-act="missing"]').hidden=state!=='empty';
      q('[data-act="full"]').hidden=!(state==='full'||wasMarked);
      const ok=state==='ok';
      q('#packSet').disabled=!ok;
      q('#packSet').textContent=ok?T('Set {n} left',{n:fmt(left)}):T('Set');
      let next='';
      if(ok){
        const e=new Set(draft);e.delete(id);const o=new Map(opened);o.set(id,left);
        const after=sectionTotal(e,o);
        if(after!==undefined)next=T(sections.length>1?'This section after Apply: {q}':'Total after Apply: {q}',{q:amount(after)})+(now!==undefined&&now!==after?' '+T('(now {n})',{n:fmt(now)}):'');
      }
      q('#packNext').textContent=next;
    }
    function commit(left,missing=false){
      rememberGrid();
      draft.delete(id);opened.delete(id);info.delete(id);
      if(missing)draft.add(id);
      else if(left){
        opened.set(id,left);
        if(method==='strip'){
          const {groups}=read();
          info.set(id,{unit:kind,shape:shapeKey(),method,groups});
          const per=StockMath.digits(groups[0]?.per||'').trim();if(per)lastStrip=per;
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
        method=b.dataset.method;render();(method==='strip'?q('#packStrips0'):q('#packLeft')).focus();return;
      }
      if(b.dataset.per){const input=b.closest('fieldset').querySelector('[id^=packPer]');input.value=b.dataset.per;render();b.closest('fieldset').querySelector('[id^=packStrips]').focus();return}
      if(b.dataset.left){q('#packLeft').value=b.dataset.left;render();return}
      if(b.id==='packAddGroup'){const f=q('[data-group="1"]');f.hidden=false;render();f.querySelector('[id^=packPer]').focus();return}
      if(b.dataset.drop!==undefined){const f=q('[data-group="1"]');f.hidden=true;for(const i of f.querySelectorAll('input'))i.value='';render();q('#packAddGroup').focus();return}
      if(b.dataset.step){
        const input=b.parentElement.querySelector('input'),raw=StockMath.digits(input.value).trim();
        if(raw&&!/^[0-9]+$/.test(raw))return;
        input.value=String(Math.max(0,Math.min(999999999,Number(raw||0)+Number(b.dataset.step))));render();return;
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
    form.onsubmit=e=>{e.preventDefault();const {left,blank}=read();if(!blank&&StockMath.openState(left,size)==='ok')commit(left)};
    // Keep the sheet and its buttons above an on-screen keyboard.
    const fit=()=>{const v=window.visualViewport;if(v)box.style.setProperty('--visible',Math.floor(v.height)+'px');requestAnimationFrame(reveal)};
    window.visualViewport?.addEventListener('resize',fit);fit();
    box.onclose=()=>{window.visualViewport?.removeEventListener('resize',fit);box.remove()};
    document.body.append(box);box.showModal();render();
    const start=method==='direct'?q('#packLeft'):q('#packPer0').value.trim()?q('#packStrips0'):q('#packPer0');
    start.focus();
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
      '<div id="gapAction" role="group" aria-label="'+T('Edit positions')+'" '+(single()?'hidden':'')+'><button id="gapMissing">'+T('Missing pack')+'</button><button id="gapOpen">'+T('Open pack')+'</button></div>'+
      '<p id="gapHelp">'+T('Tap a space to mark it empty. Tap a number to toggle an entire row or column.')+'</p>'+
      '<div id="gapScroll" dir="ltr"><div id="gapGrid"></div></div>'+
      '<div class="gapKey"><span>'+T('Full')+'</span><span>'+T('Missing')+'</span><span id="gapMixed">'+T('Some layers')+'</span></div>'+
      '<div class="gapTools"><button id="gapUndo"><svg class="i" aria-hidden="true"><use href="#i-undo"/></svg>'+T('Undo')+'</button><button id="gapRedo"><svg class="i" aria-hidden="true"><use href="#i-redo"/></svg>'+T('Redo')+'</button><button id="gapClear">'+T('Restore all layers')+'</button></div></div></div>'+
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
    refreshGaps();gaps.showModal();gaps.scrollTop=0;keep();
  }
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
      opening?T('Tap the opened pack and enter the full strips left, or the number left if it has no strips. It replaces that full pack; do not also count it as extra stock.'):
      ge('Help').dataset.default+(single()?'':!eligible?' '+T('Enter a pack size above 1 to mark open packs.'):!view?' '+T('Choose a single layer to edit open packs.'):'');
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
    if(b===ge('Depth')){ge('Done').disabled=false;showStack();return}
    if(b===ge('Flat')){leaveStack();return}
    if(disposeStack){
      if(b===ge('Cancel')||b===ge('Done')){leaveStack();ge('Flat').focus({preventScroll:true})}
      return; // A 3D control must never enter the grid's edit or Apply handlers.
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
    if(b.dataset.level!==undefined)view=+b.dataset.level;
    else if(b===ge('Undo')&&historyMaps.length){redoMaps.push(gridState());({empty:draft,opened,info}=historyMaps.pop())}
    else if(b===ge('Redo')&&redoMaps.length){historyMaps.push(gridState());({empty:draft,opened,info}=redoMaps.pop())}
    else if(b===ge('Clear')||b.dataset.x!==undefined){
      const y=+b.dataset.y,x=+b.dataset.x;
      if(opening&&x&&y&&view){setOpen((view-1)*gridRows*gridCols+(y-1)*gridCols+x-1,y,x);return}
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
  // The sum, one term per line: a number and what it counts, joined by ×. The first line says how
  // the stock is packed (a menu), the last line what is counted (a menu). + Add level adds a level.
  const ico=n=>'<svg class="i" aria-hidden="true"><use href="#i-'+n+'"/></svg>';
  const menu=(id,label,options,value)=>'<span class="scSelect"><select id="sc'+id+'" aria-label="'+label+'">'+
    (value?'':'<option value="" selected disabled>'+T('Choose…')+'</option>')+options.map(([v,t])=>'<option value="'+v+'"'+(v===value?' selected':'')+'>'+t+'</option>').join('')+'</select>'+ico('chev-d')+'</span>';
  const unitMenu=()=>menu('Unit',T('What are you counting?'),[...kinds.filter(([k])=>k!=='own'),['piece','Pieces (own item)'],['box','Boxes (own item)']].map(([k,t])=>[k,T(t)]),choice()==='own'?kind:choice());
  const layoutMenu=()=>menu('Layout',T('How is it packed?'),[['cartons',T('Cartons')],['boxes',single()?named():T('Boxes')],['rows',T('Rows')]],layout());
  // The same choice in full words, asked before the sum is shown.
  const layoutAsk=()=>{
    const u=named(false),S=single();
    return menu('Layout',T('How is it packed?'),[
      ['cartons',S?T('Cartons × {unit}',{unit:u}):T('Cartons × boxes × {unit}',{unit:u})],
      ['boxes',S?T('{unit} only, counted one by one',{unit:named()}):T('Boxes × {unit}',{unit:u})],
      ['rows',T('Shelf: rows × columns')]],'');
  };
  const chosen2=()=>kindSet&&layoutSet;
  function asking(){
    return '<div class="scAsk"><div class="scStep"><span class="scNum">1</span><label for="scUnit">'+T('What are you counting?')+'</label>'+unitMenu()+'</div>'+
      (kindSet?'<div class="scStep"><span class="scNum">2</span><label for="scLayout">'+T('How is it packed?')+'</label>'+layoutAsk()+'</div>':'')+'</div>';
  }
  const layered=()=>byRow&&(values.showLayers||!/^0*1?$/.test(StockMath.digits(values.layers).trim()));
  function additions(){
    const things=single()?named(false):L.ar?'العلب':'boxes';
    if(byRow)return layered()?[]:[['layers',T('Layers: {x} stacked on top of each other',{x:things})]];
    if(flat)return [['cartons',T('Cartons: the {x} came in shipping cartons',{x:things})],...(single()?[['rows',T('Shelf: rows × columns')]]:[])];
    return [];
  }
  function terms(){
    const S=single(),per=t=>'<small class="scPer">'+t+'</small>';
    let html='';
    if(flat&&S)html+=row('count',named(),unitMenu());
    else{
      html+=row(flat?'count':'groups',byRow?T('Rows'):flat?T('Boxes'):T('Shipping cartons'),layoutMenu());
      if(byRow){
        html+=row('count',T('Columns'));
        if(layered())html+=row('layers',T('Layers (height)'),'','<button type="button" class="scDrop" id="scNoLayers" aria-label="'+T('Remove layers')+'">'+ico('x')+'</button>');
        html+='<div class="scGapRow"><button id="scGaps" aria-haspopup="dialog"><span class="scGapText" role="status" aria-live="polite"><b id="scPacks"></b><span class="scGapLine"><small id="scGapLabel"></small><span id="scMini" dir="ltr" aria-hidden="true"></span></span></span>'+ico('chev-r')+'</button><button id="scRestore" hidden>'+T('Reset gaps')+'</button></div>';
      }else if(!flat&&!S)html+=row('count',T('Boxes per carton'));
      if(S&&!flat)html+=byRow?'<div class="scRow scTerm scUnitOnly"><span class="scOp" aria-hidden="true">=</span><div class="scPick">'+unitMenu()+per(T('one in each space'))+'</div></div>':row('count',T('{unit} per carton',{unit:named()}),unitMenu()+per(T('in each carton')));
      if(!S)html+=row('size',T('{unit} per box',{unit:named()}),unitMenu()+per(T('in each box')));
    }
    html+='<div id="scSizes"></div>';
    if(byRow&&!S)html+='<div class="scRow scRead" id="scOpenRow" hidden><span class="scOp" aria-hidden="true">+</span><span>'+T('In open packs')+'</span><b id="scOpenLeft"></b></div>';
    const add=additions();
    // Boxes alone need no loose boxes, and single items counted alone need nothing loose. A number
    // already typed there is always shown, so nothing hidden is ever added to the total.
    const loose=!(S&&flat)||!!values.loose;
    if(expanded)html+='<div id="scExtras">'+(S||flat&&!values.extra?'':row('extra',T('Loose boxes')))+(loose?row('loose',T('Loose {unit}',{unit:named(false)})):'')+'</div>';
    if(add.length||!expanded&&loose)html+='<div class="scMoreTerms">'+
      (add.length?'<span class="scSelect scAddLevel">'+ico('plus')+'<select id="scAddLevel" aria-label="'+T('Add another number to multiply')+'"><option value="" selected disabled>'+T('Add another number to multiply')+'</option>'+add.map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('')+'</select></span>':'')+
      (!expanded&&loose?'<button id="scExpand">'+ico('plus')+T(S||flat?'Loose {unit}':'Loose boxes or {unit}',{unit:named(false)})+'</button>':'')+'</div>';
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
      '<div id="scSetup"'+(setup?'':' hidden')+'><div class="scIdentification"><label>'+T(own()?'Item name':'Medicine')+'<span class="scNameField"><input id="scName" type="text" dir="auto" list="scNames" maxlength="140" placeholder="'+T(own()?'e.g. Gloves':'Name or brand')+'" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false"><span id="scNameText" aria-hidden="true" dir="auto"></span></span></label><label>'+T(own()?'Size (optional)':'Strength')+'<input id="scStrength" type="text" maxlength="80" list="scStrengths" placeholder="'+T(own()?'e.g. Large':'e.g. 10/160 mg')+'" dir="auto" autocomplete="off" autocorrect="off" autocapitalize="'+(own()?'words':'off')+'" spellcheck="false"></label></div><datalist id="scNames"></datalist><datalist id="scStrengths"></datalist>'+
      '<div id="scVariantArea" hidden><label for="scVariant">'+T('Select product')+'</label><select id="scVariant"></select></div><div id="scChoices"></div>'+
      '<div class="scKindPick"><label for="scKind">'+T('What are you counting?')+'</label><span class="scSelect">'+ico(kindIcon())+'<select id="scKind">'+(kindSet?'':'<option value="" selected disabled>'+T('Choose…')+'</option>')+
        kinds.map(([k,name])=>'<option value="'+k+'"'+(k===choice()?' selected':'')+'>'+T(name)+'</option>').join('')+'</select>'+ico('chev-d')+'</span></div>'+
      (own()?'<div id="scMine" role="group" aria-label="'+T('Your items')+'" hidden></div><div id="scOwn"><span id="scOwnAsk">'+T('Count in')+'</span><div class="scGrouping" role="group" aria-labelledby="scOwnAsk">'+['piece','box'].map(k=>'<button id="scOther'+k+'" data-other="'+k+'" aria-pressed="'+(k===kind)+'">'+T(units[k][0])+'</button>').join('')+'</div></div>':'')+
      (kindSet?'<p class="scHint">'+hint()+'</p>':'')+'<button id="scBegin">'+T(hasWork()?'Done':'Start counting')+'</button></div>'+
      '<div id="scCounting"'+(setup?' hidden':'')+'>'+
      '<button id="scProduct"><span class="scTile">'+ico(kindIcon())+'</span><span class="scWhat"><b></b><small></small></span><span class="scChange"></span></button>'+
      '<div id="scPlace" hidden><button id="scPrev" aria-label="'+T('Previous section')+'">'+ico('chev-l')+'</button><button id="scPick" aria-haspopup="dialog"><span><small id="scPlaceName"></small><b id="scPlaceSum"></b></span>'+ico('chev-d')+'</button><button id="scAfter" aria-label="'+T('Next section')+'">'+ico('chev-r')+'</button></div>'+
      (chosen2()?'<div class="scCard">'+terms()+'</div>':asking())+
      '<button id="scAdd">'+ico('plus')+T('Add section')+'</button></div></div>'+
      '<div class="scResult"><div role="status" aria-live="polite" aria-atomic="true"><div class="scTotal"><span>'+T('Total')+'</span> <strong id="scNumber"></strong></div><div id="scFormula" dir="ltr"></div><div id="scMessage"></div></div>'+
      '<div id="scAgain" hidden><span>'+T('Copied')+'.</span><button data-again>'+T('New count')+'</button></div>'+
      '<div id="scKeyboard"><button type="button" id="scNext">'+T('Next')+'</button><button type="button" id="scDone">'+T('Done')+'</button></div><div class="scActions"><button id="scCopy">'+ico('copy')+T('Copy')+'</button><button id="scLog">'+T('Review')+'</button></div></div>';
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
    if(el('AddLevel'))el('AddLevel').onchange=()=>{
      const v=el('AddLevel').value;
      if(v==='layers'){values.showLayers=true;draw('layers');return}
      StockMath.switchLayout(values,layout(),v);byRow=v==='rows';flat=false;
      draw(v==='rows'?'groups':'groups');
    };
    if(el('Layout'))el('Layout').onchange=()=>{
      const to=el('Layout').value;
      if(!layoutSet){layoutSet=true;if(to===layout()){draw();(el('groups')||el('count')).focus();return}}
      else if(to===layout())return;
      StockMath.switchLayout(values,layout(),to);
      byRow=to==='rows';flat=to==='boxes';
      expanded=!!(values.extra||values.loose);
      draw();(el('groups')||el('count')||el('Layout')).focus();
    };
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
    update();
    if(!priorProduct)trackProduct();
    if(focus)el(focus)?.focus({preventScroll:true});
    panel.scrollTop=scroll;
  }
  function update(){
    saveSection();el('Again').hidden=true;
    const {errors,n,total:partTotal,boxes,capacity}=StockMath.calculate(kind,values);
    const amounts=sections.map(totalFor);
    const total=amounts.includes(undefined)?undefined:amounts.reduce((a,b)=>a+b,0n);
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
      el('Restore').textContent=T(n.open?'Reset map':'Reset gaps');
      const broken=!!errors.gaps||!!errors.open;
      label.parentElement.parentElement.parentElement.classList.toggle('scGapWarning',broken);
      const ask=single()?T('{x}?',{x:gapTitle()}):T('Missing or open packs?');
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
    let formula='';
    if(ready){
      // Same terms as the card above, so the sum can be read from top to bottom.
      if(byRow)formula=single()?fmt(capacity-n.gaps):fmt(capacity-n.gaps-n.open)+' × '+fmt(n.size)+(n.open?' + '+fmt(n.remaining):'');
      else formula=[...(flat?[]:[fmt(n.groups)]),fmt(n.count),...(single()?[]:[fmt(n.size)])].join(' × ');
      if(n.extra)formula+=' + '+fmt(n.extra)+' × '+fmt(n.size);
      if(n.loose)formula+=' + '+fmt(n.loose);
    }
    const result=(ready?fmt(total):'0')+' '+unitName(total);
    const unitText=document.createElement('small');unitText.textContent=kindSet?unitName(total):'';
    el('Number').replaceChildren((ready?fmt(total):'0')+' ',unitText);
    el('Number').classList.toggle('scWait',!ready);
    el('Number').classList.toggle('scLong',result.length>19);
    el('Formula').textContent=sections.length>1?(ready?amounts.map(fmt).join(' + '):''):/[×+]/.test(formula)?formula:'';
    const stuck=incomplete();
    el('Message').textContent=ready?'':!kindSet?T('Choose what you are counting.'):!layoutSet?T('Choose how it is packed.'):partTotal!==undefined&&stuck>=0?T('Section {n} is incomplete.',{n:stuck+1}):Object.keys(errors).length?T('Check the highlighted numbers.'):byRow&&boxes!==undefined&&!single()?T('Enter the pack size for the unit total.'):T('Fill in the blank counts.');
    latestNote=ready?sections.map((s,i)=>(sections.length>1?'#'+(i+1)+' ':'')+describe(s)).join(' | '):'';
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
    el('Copy').disabled=!ready;el('Copy').lastChild.textContent=T('Copy');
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
    for(const section of sections)StockMath.switchUnit(section.values,kind,next);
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
  const mobile=matchMedia('(max-width: 700px), (pointer: coarse), (max-height: 575px)');
  function positionKeyboard(){
    if(!typing||!panel.open||!mobile.matches||!panel.contains(typing))return;
    const v=window.visualViewport;
    panel.classList.add('scTyping');
    panel.style.setProperty('--visible',Math.floor(v?.height||innerHeight)+'px');
    panel.style.setProperty('--offset',Math.floor(v?.offsetTop||0)+'px');
    el('Next').hidden=!setup&&typing===visibleFields().at(-1);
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
    if(!done&&setup&&i===fields.length-1){showSetup(false);(el('groups')||el('count')).focus();return} // From the strength straight to the first number.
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
    if(b.id==='scBegin'){const first=!hasWork();showSetup(false);if(first)(el('groups')||el('count')).focus();return}
    if(b.id==='scPick'){showList();return}
    if(b.id==='scPrev'||b.id==='scAfter'){navigate(currentSection+(b.id==='scPrev'?-1:1));const same=panel.querySelector('#'+b.id);(same.disabled?el('Pick'):same).focus({preventScroll:true});return}
    if(b.dataset.shut!==undefined){b.closest('dialog').close();return}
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
    if(b.id==='scNoLayers'){values.layers='1';values.showLayers=false;draw('count');return}
    if(b.id==='scRestore'){
      if(!await ask(T('Mark every position in this section as full?'),T('Reset map')))return;
      Object.assign(values,{shape:'',positions:new Set(),open:new Map(),openDrafts:new Map(),openInfo:new Map()});update();return;
    }
    if(b.id==='scHelp'){PharmacyGuide.open(byRow?'shelf':'cartons');return}
    if(b.id==='scClose')panel.close();
    if(b.id==='scLog'&&latest!==null){
      const v=chosen(),form=v?.kind==='unit'&&kind==='unit'?'':kind==='tablet'&&caplet?'Caplet':U.formOf(v,kind);
      const name=v?.title||medName.trim();
      trackProduct();keep();
      const sizes=single()?[]:[...new Set(sections.map(s=>Number(StockMath.calculate(kind,s.values).n.size)))];
      try{
        if(!storageOK||!S.write('tally',{draftId,baseline,started,needsCheck,sizes,requireForm:!!v&&!form,name,strength:medStrength.trim(),unit:kind,quantity:Number(latest),form,variant:v?.code||'',note:latestNote,lines:sections.map(x=>({note:describe(x),total:Number(totalFor(x))}))}))throw Error();
        working=false;panel.inert=true; // A tap while the next page opens would change the screen, not the review.
        location.assign('ledger.html?review=1')
      }catch{working=true;panel.inert=false;el('Message').textContent=T('Enable session storage to transfer a count.')}
    }
    if(b.id==='scReset'||b.dataset.again!==undefined){if(hasWork()&&!await ask(T('Clear all sections of this calculation? Logged stock will not change.'),T('Start over')))return;S.reset();initialize(medicine);draw('count');panel.scrollTop=0}
    if(b.id==='scExpand'){expanded=true;draw();panel.querySelector('#scExtras input').focus();return}
    if(b.id==='scCopy'&&copyText){
      try{await navigator.clipboard.writeText(copyText);b.lastChild.textContent=T('Copied');if(!medName.trim())el('Again').hidden=false}
      catch{const r=document.createRange();r.selectNodeContents(el('Number'));const s=window.getSelection();s.removeAllRanges();s.addRange(r);b.lastChild.textContent=T('Select and copy')}
      clearTimeout(timer);timer=setTimeout(()=>{b.lastChild.textContent=T('Copy')},2000);
    }
  });
  function initialize(d){
    working=true;draftId=crypto.randomUUID();baseline=null;started=Date.now();needsCheck=false;priorProduct='';storageOK=true;
    captureStart();
    sections=[];currentSection=0;
    medicine=d||null;medName=d?.title||'';medStrength='';originalName=U.normText(medName);
    variant=d&&![277,313].includes(d.id)?String(d.id):'';
    kind=chosen()?.kind||(d?StockMath.suggest(d.form):'tablet');caplet=kind==='tablet'&&/caplet/i.test(d?.form||'');byRow=false;flat=false;values=fresh();
    // A medicine card already says what it is. Otherwise the person chooses.
    kindSet=!!d;layoutSet=false;expanded=false;
  }
  function open(d,edit=false){
    if(panel.open)return;
    const saved=S.read('draft');
    if(S.read('pending')){location.assign('ledger.html?review=1');return}
    setup=false;
    const begin=()=>{
      S.reset();initialize(d);draw();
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
    panel.showModal();if(edit)restore(saved);
  }
  window.editStockCalculation=()=>S.ready?S.ready.then(()=>open(null,true)):open(null,true);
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
