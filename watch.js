// Build read-only alerts from active ledger movements. No estimated stock movements.
function stockWatch(rows,cards,voids,rules,days,today,key){
 const cutoff=Date.parse(today)+days*86400000;
 const index=new Map(),results=new Map();
 for(const c of cards.values()){
   const id=key(c);index.set(id,(index.get(id)||0)+1);
   results.set(c.item,{rule:rules.get(c.item),active:0,lots:new Map(),uncertain:false,dates:[]});
 }
 for(const r of rows){
   if(r.kind==='reversal'||voids.has(r.seq))continue;
   const state=results.get(r.item);
   state.active+=r.delta;
   // Nothing is left: whatever arrives later is from other batches.
   const empty=()=>{if(r.delta<0&&state.active===0){state.lots.clear();state.uncertain=false}};
   if(r.kind==='count'){
     state.variance=r.quantity===r.balance?null:{seq:r.seq,count:r.quantity,balance:r.balance,diff:r.quantity-r.balance,stamp:r.stamp};
     // The balance followed a lower count: which batch went missing is unknown.
     if(r.delta<0)state.uncertain=true;
     empty();continue;
   }
   const batch=r.batch.trim().toUpperCase();
   if(r.delta>0){
     const id=JSON.stringify([batch,r.expiry]);
     const lot=state.lots.get(id)||{batch,expiry:r.expiry,quantity:0};
     lot.quantity+=r.delta;state.lots.set(id,lot);
   }else if(r.delta<0){
     const candidates=[...state.lots.values()].filter(l=>l.quantity>0&&batch&&batch===l.batch&&(!r.expiry||l.expiry===r.expiry));
     if(candidates.length===1&&candidates[0].quantity>=-r.delta)candidates[0].quantity+=r.delta;
     else state.uncertain=true;
     empty();
   }
 }
 for(const c of cards.values()){
   const s=results.get(c.item);
   s.duplicate=index.get(key(c))>1;
   s.low=s.rule&&c.balance<=s.rule.reorder?(c.balance<=s.rule.minimum?'Minimum reached':'Reorder'):'';
   if(c.balance>0){
     for(const lot of s.lots.values()){
       if(!lot.quantity||!lot.expiry||Date.parse(lot.expiry)>cutoff)continue;
       const left=Math.round((Date.parse(lot.expiry)-Date.parse(today))/86400000);
       s.dates.push({...lot,left});
     }
     s.dates.sort((a,b)=>a.left-b.left);
   }
 }
 return results;
}
if(typeof module!=='undefined')module.exports=stockWatch;
