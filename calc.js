/* An ordinary calculator for quick sums. It stands alone: it never reads or changes a count,
   the ledger or the paper list, and nothing typed here is saved. */
const PharmacyCalc=(()=>{
  const ops='+−×÷',isOp=t=>t!==undefined&&ops.includes(t);
  const empty=()=>({t:[],done:false});
  const fix=n=>Number(n.toPrecision(15)); // 0.1 + 0.2 is 0.3
  const num=t=>Number(t.replace('%',''));
  // × and ÷ come before + and −. After + or −, a percent is a part of the sum so far: 200 + 10% = 220.
  function evaluate(tokens){
    const t=isOp(tokens.at(-1))?tokens.slice(0,-1):tokens;let sum=0,i=0;
    while(i<t.length){
      const sign=i?t[i++]:'+',first=t[i++],alone=!i||!['×','÷'].includes(t[i]);
      let v=num(first);
      if(first.endsWith('%'))v=alone&&i>1?sum*v/100:v/100;
      while(t[i]==='×'||t[i]==='÷'){const by=t[i+1].endsWith('%')?num(t[i+1])/100:num(t[i+1]);v=fix(t[i]==='×'?v*by:v/by);i+=2}
      sum=fix(sign==='−'?sum-v:sum+v);
    }
    return Object.is(sum,-0)?0:sum;
  }
  function press(state,k){
    let t=[...state.t];const last=t.at(-1);
    if(k==='C')return empty();
    if(k==='=')return !t.length||state.done?state:{t:isOp(last)?t.slice(0,-1):t,done:true};
    if(k==='back'){
      if(state.done)return {t,done:false}; // Back to the sum, to correct it.
      if(last===undefined)return state;
      const less=isOp(last)||last.includes('e')?'':last.slice(0,-1);
      t.pop();if(less&&less!=='-')t.push(less);
      return {t,done:false};
    }
    if(/^[0-9.]$/.test(k)){
      if(state.done){t=[]}
      const now=t.at(-1);
      if(now===undefined||isOp(now)){t.push(k==='.'?'0.':k);return {t,done:false}}
      if(now.includes('%')||now.includes('e')||k==='.'&&now.includes('.')||k!=='.'&&now.replace(/\D/g,'').length>=12)return state;
      t[t.length-1]=now==='0'&&k!=='.'?k:now+k;
      return {t,done:false};
    }
    // A finished sum carries on from its answer.
    if(state.done){const v=evaluate(t);if(!Number.isFinite(v))return state;t=[String(v)]}
    const now=t.at(-1);
    if(k==='%'){if(now===undefined||isOp(now)||now.endsWith('%'))return {t,done:false};t[t.length-1]=now.replace(/\.$/,'')+'%';return {t,done:false}}
    if(now===undefined)t.push('0');
    else if(isOp(now))t.pop();
    else t[t.length-1]=now.replace(/\.$/,'');
    t.push(k);return {t,done:false};
  }
  const minus=s=>s.replace(/^-/,'−');
  function show(n){
    const a=Math.abs(n);
    if(a>=1e15||a&&a<1e-9)return minus(n.toExponential(6).replace(/\.?0+e/,'e').replace('e+','e'));
    return minus(n.toLocaleString('en-US',Number.isInteger(n)?{maximumFractionDigits:0}:{maximumSignificantDigits:12}));
  }
  const typed=t=>isOp(t)?t:t.includes('e')?minus(t):minus(t.replace(/^-?\d+/,d=>d.replace(/\B(?=(\d{3})+$)/g,',')));
  const sumText=t=>t.map(typed).join(' ');

  const keys=[['C','Clear','fn'],['back','Delete','fn'],['%','Percent','fn'],['÷','Divide','op'],['7'],['8'],['9'],['×','Times','op'],['4'],['5'],['6'],['−','Minus','op'],['1'],['2'],['3'],['+','Plus','op'],['0','','zero'],['.','Point'],['=','Equals','eq']];
  let box,state=empty();
  function draw(){
    const q=s=>box.querySelector(s),v=evaluate(state.t),sum=sumText(state.t)||'0',T=PharmacyLang.T;
    const answer=Number.isFinite(v)?show(v):T('Cannot divide by 0');
    // While typing, the sum is large and its answer small. After "=", the answer is large.
    const big=state.done?answer:sum,small=state.done?sum+' =':state.t.length>2?(Number.isFinite(v)?'= '+answer:''):'';
    q('#calcSum').textContent=small;
    const b=q('#calcNow');b.textContent=big;b.dir=state.done&&!Number.isFinite(v)?'auto':'ltr';
    b.className=big.length>22?'tiny':big.length>11?'less':'';
    q('#calcSay').textContent=state.done?answer:'';
    q('.calcShow').scrollTop=1e6;
  }
  function open(){
    const T=PharmacyLang.T;
    if(!box){
      box=document.createElement('dialog');box.id='calc';box.setAttribute('aria-labelledby','calcTitle');
      box.innerHTML='<div class="editHead"><h2 id="calcTitle" tabindex="-1">'+T('Calculator')+'</h2><button type="button" class="iconBtn" id="calcClose" aria-label="'+T('Close')+'"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button></div>'+
        '<div class="calcBody"><div class="calcSide"><div class="calcShow" dir="ltr"><div id="calcSum"></div><div id="calcNow"></div></div><p id="calcSay" role="status"></p><p class="calcNote">'+T('For quick sums only. It does not change your count or your ledger.')+'</p></div>'+
        '<div class="calcKeys" dir="ltr">'+keys.map(([k,name,kind])=>'<button type="button" data-k="'+k+'"'+(name?' aria-label="'+T(name)+'"':'')+(kind?' class="'+kind+'"':'')+'>'+(k==='back'?'<svg class="i" aria-hidden="true"><use href="#i-back"/></svg>':k)+'</button>').join('')+'</div></div>';
      document.body.append(box);
      const go=k=>{state=press(state,k);draw()};
      box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='calcClose')box.close();else go(b.dataset.k)});
      // A computer keyboard works too, also with Arabic digits.
      const same={'*':'×',x:'×',X:'×','/':'÷','-':'−',',':'.','٫':'.',Enter:'=',Backspace:'back',Delete:'C',c:'C',C:'C'};
      box.addEventListener('keydown',e=>{
        if(e.ctrlKey||e.metaKey||e.altKey||e.key==='Enter'&&e.target.id==='calcClose')return;
        const d='٠١٢٣٤٥٦٧٨٩'.indexOf(e.key),k=d>=0&&e.key.length===1?String(d):same[e.key]||e.key;
        if(!keys.some(x=>x[0]===k))return;
        e.preventDefault();go(k);
      });
    }
    if(box.open)return;
    draw();box.showModal();box.querySelector('h2').focus({preventScroll:true});
  }
  if(typeof document!=='undefined')document.addEventListener('click',e=>{if(e.target.closest('[data-calc]'))open()});
  return {empty,press,evaluate,show,sumText,open};
})();
