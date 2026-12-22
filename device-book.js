/* Generated from app/api/stock/book.js and drizzle/ by scripts/build-app.mjs. Do not edit. */
const StockBook=(()=>{
function normText(v){
 // Invisible marks (often pasted along) and Arabic stretch and vowel marks never make a second card.
 return String(v??'').normalize('NFKC').replace(/[\p{Cf}\u0640\u064B-\u0652]/gu,'').toLowerCase().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<'۰'?1632:1776))).replace(/\s+/g,'');
}
function key(d){
 let [name,strength,form,unit]=[d.name,d.strength,d.form,d.unit].map(normText);
 // Accept only the known combination spellings; never drop units globally.
 if(name==='exforge'&&/^(5|10)(mg)?\/160mg$/.test(strength))strength=strength.replace('mg/','/');
 if(name==='exforgehct'&&/^(5|10)(mg)?\/160(mg)?\/12\.5mg$/.test(strength))strength=strength.replaceAll('mg/','/');
 return JSON.stringify([name,strength,form,unit]);
}
// Own items, such as gloves: named by the person, with an optional size instead of a strength.
const own=u=>u==='piece'||u==='box';
function placeholder(s){return /unconfirmed|not (?:clear|visible|confirmed|legible)|unclear|unknown|verify|reference only|check (?:pack|label|sachet)|formulation varies/i.test(s.trim())}
// Entry numbers start again after an erase or a restore. A page that was open before then sends the
// time of the entry it shows, so it can never change another entry that now has the same number.
const other=(row,d)=>d.stamp!==undefined&&row.stamp!==d.stamp;
async function limits(db,owner,d){
 if(!Number.isSafeInteger(d.seq)||d.seq<=0)return {error:'Select a card.'};
 const card=await db.prepare('SELECT item,stamp FROM stock WHERE owner=? AND seq=?').bind(owner,d.seq).first();
 if(!card||other(card,d))return {error:'Card not found.'};
 const {minimum,reorder}=d;
 if(d.clear===true){
   await db.prepare('DELETE FROM stock_limits WHERE owner=? AND item=?').bind(owner,card.item).run();
 }else{
   if(![minimum,reorder].every(Number.isSafeInteger)||minimum<0||reorder<minimum)return {error:'Use whole numbers. Reorder level must be at least the minimum.'};
   await db.prepare('INSERT INTO stock_limits (owner,item,minimum,reorder) VALUES (?,?,?,?) ON CONFLICT(owner,item) DO UPDATE SET minimum=excluded.minimum,reorder=excluded.reorder').bind(owner,card.item,minimum,reorder).run();
 }
 return {saved:true};
}
// Record that an entry was (or was not) copied to the paper register. Appends a
// status event only; the stock row and every balance stay untouched. A replay of
// the same action ID returns the original result. Asking for the current state
// again is acknowledged without adding an event.
async function paper(db,owner,d){
 if(!d||typeof d.token!=='string'||!/^[0-9a-f-]{36}$/i.test(d.token))return {error:'Invalid action ID.'};
 if(!Number.isSafeInteger(d.seq)||d.seq<=0||typeof d.copied!=='boolean')return {error:'Choose an entry.'};
 const copied=d.copied?1:0;
 const replay=async()=>{
   const row=await db.prepare('SELECT id,seq,copied FROM paper_status WHERE owner=? AND token=?').bind(owner,d.token).first();
   if(!row)return null;
   return row.seq===d.seq&&row.copied===copied?{saved:true,id:row.id}:{error:'This action was already used for another entry. Refresh before continuing.'};
 };
 const old=await replay();if(old)return old;
 const entry=await db.prepare('SELECT stamp,actor FROM stock WHERE owner=? AND seq=?').bind(owner,d.seq).first();
 if(!entry||other(entry,d))return {error:'Entry not found.'};
 // The earlier lines are on paper and gone from the phone: this line cannot go back to be copied again.
 if(!copied&&entry.actor===carried)return {error:'This line carries the balance forward from paper. To correct the balance, record a count.'};
 const last=await db.prepare('SELECT id,copied FROM paper_status WHERE owner=? AND seq=? ORDER BY id DESC LIMIT 1').bind(owner,d.seq).first();
 if((last?.copied??0)===copied)return {saved:true,unchanged:true};
 try{
   const result=await db.prepare('INSERT INTO paper_status (owner,token,seq,copied,prior,stamp) VALUES (?,?,?,?,?,?)').bind(owner,d.token,d.seq,copied,last?.id??0,new Date().toISOString()).run();
   return {saved:true,id:result.meta.last_row_id};
 }catch(err){
   const replayed=await replay();if(replayed)return replayed;
   if(/unique/i.test(String(err)))return {error:'Paper status changed. Refresh and check again.'};
   throw err;
 }
}
async function list(db,owner,after){
 const rows=await db.prepare('SELECT seq,item,name,strength,form,unit,kind,quantity,delta,balance,prior,reversed,batch,expiry,ref,note,actor,stamp FROM stock WHERE owner=? AND seq>? ORDER BY seq LIMIT 500').bind(owner,after).all();
 const rules=after?null:(await db.prepare('SELECT item,minimum,reorder FROM stock_limits WHERE owner=?').bind(owner).all()).results;
 const paper=after?null:(await db.prepare('SELECT id,seq,copied,stamp FROM paper_status WHERE owner=? ORDER BY id').bind(owner).all()).results;
 return {rows:rows.results,rules,paper};
}
async function transaction(db,owner,d){
 const bad=error=>({error});
 if(!d||typeof d!=='object'||typeof d.token!=='string'||!/^[0-9a-f-]{36}$/i.test(d.token))return bad('Invalid entry ID.');
 const t={};
 for(const [k,max] of Object.entries({name:140,strength:80,form:80,unit:20,batch:60,ref:100,note:3300,expiry:10})){
   const s=d[k]??'';
   if(typeof s!=='string'||s.length>max||/[\x00-\x1f]/.test(s))return bad('Check '+k+'.');
   t[k]=s.trim().replace(/\s+/g,' ');
 }
 if(own(t.unit)){if(!normText(t.name))return bad('Enter the name of the item.');t.form='Own item'}
 else if(!normText(t.name)||!normText(t.strength)||!t.form||!['tablet','pen','tube','drops','capsule','vial','ampoule','sachet','bottle','inhaler','patch','unit'].includes(t.unit))return bad('Enter a medicine name, strength, dosage form and unit.');
 if(t.expiry&&(!/^\d{4}-(0[1-9]|1[0-2])-[0-3]\d$/.test(t.expiry)||isNaN(Date.parse(t.expiry))||new Date(t.expiry).toISOString().slice(0,10)!==t.expiry))return bad('Check expiry date.');
 const kind=d.kind;
 if(!['receipt','opening','issue','count','reversal'].includes(kind))return bad('Choose a transaction.');
 if(kind==='count'&&d.coverage!==undefined&&d.coverage!=='full')return bad('Only a complete count can be compared with the stock card.');
 if(kind==='count'&&d.update!==undefined&&typeof d.update!=='boolean')return bad('Check the count.');
 if(kind!=='reversal'&&!own(t.unit)&&placeholder(t.strength))return bad('Enter the actual strength on the pack.');
 const canonical=key(t);
 let item=canonical;
 function retry(row){
   // A replayed count must ask for the same effect as the saved one.
   const effect=kind!=='count'||(d.update===true?row.balance===row.quantity:row.delta===0);
   const same=effect&&key(row)===canonical&&kind===row.kind&&row.prior===d.prior&&row.note===t.note&&row.quantity===d.quantity&&
    (kind==='reversal'?row.reversed===d.reversed:row.batch===t.batch&&row.expiry===t.expiry&&row.ref===t.ref);
   return same?{seq:row.seq}:bad('Entry #'+row.seq+' was already saved for '+row.name+' '+row.strength+' ('+row.quantity+' '+row.unit+'). Your edits were NOT saved. Cancel and refresh before continuing.');
 }
 const replay=async()=>await db.prepare('SELECT * FROM stock WHERE owner=? AND token=?').bind(owner,d.token).first();
 const old=await replay();if(old)return retry(old);
 if(!Number.isSafeInteger(d.prior)||d.prior<0)return bad('Refresh the ledger.');
 if(d.prior){
   const previous=await db.prepare('SELECT item,name,strength,form,unit FROM stock WHERE owner=? AND seq=?').bind(owner,d.prior).first();
   if(!previous||key(previous)!==canonical)return bad('Medicine or strength changed. Select the correct stock card.');
   item=previous.item;
 }else{
   const known=await db.prepare('SELECT item,name,strength,form,unit FROM stock WHERE owner=? GROUP BY item').bind(owner).all();
   if(known.results.some(r=>key(r)===canonical))return bad('This item already has a stock card. Refresh and select it.');
 }
 const last=await db.prepare('SELECT seq,balance FROM stock WHERE owner=? AND item=? ORDER BY seq DESC LIMIT 1').bind(owner,item).first();
 const prior=last?.seq??0, balance=last?.balance??0;
 if(d.prior!==prior)return bad('This balance changed. Refresh the ledger and check the new balance.');
 if(kind==='receipt'&&t.ref){
   const earlier=await db.prepare("SELECT seq FROM stock WHERE owner=? AND item=? AND kind='receipt' AND lower(ref)=lower(?) AND lower(batch)=lower(?) AND NOT EXISTS (SELECT 1 FROM stock x WHERE x.owner=stock.owner AND x.reversed=stock.seq) ORDER BY seq DESC LIMIT 1").bind(owner,item,t.ref,t.batch).first();
   if(earlier&&d.confirmReceipt!==earlier.seq)return bad('Same batch and reference as receipt #'+earlier.seq+'. Check the earlier receipt before confirming.');
 }
 if(kind==='opening'&&await db.prepare("SELECT seq FROM stock WHERE owner=? AND item=? AND (kind NOT IN ('count','reversal') OR (kind='count' AND delta<>0)) AND NOT EXISTS (SELECT 1 FROM stock x WHERE x.owner=stock.owner AND x.reversed=stock.seq) LIMIT 1").bind(owner,item).first())return bad('An opening balance can only precede other movements.');
 // A complete count with update:true sets the balance to what was counted. The difference is
 // kept as this entry's delta, so the expected balance is always balance - delta.
 let quantity=d.quantity,delta=kind==='issue'?-quantity:kind==='count'?(d.update===true?quantity-balance:0):quantity,reversed=null;
 if(kind==='reversal'){
  if(!Number.isSafeInteger(d.reversed)||!t.note)return bad('Choose an entry and give a reason.');
  const orig=await db.prepare("SELECT * FROM stock WHERE owner=? AND item=? AND seq=? AND kind<>'reversal' AND NOT EXISTS (SELECT 1 FROM stock x WHERE x.owner=stock.owner AND x.reversed=stock.seq)").bind(owner,item,d.reversed).first();
  if(!orig)return bad('Entry unavailable or already reversed.');
  if(orig.actor===carried)return bad('This line carries the balance forward from paper. To correct the balance, record a count.');
  reversed=orig.seq;quantity=orig.quantity;delta=-orig.delta;t.batch=orig.batch;t.expiry=orig.expiry;t.ref=orig.ref;
 }
 if(!Number.isSafeInteger(quantity)||quantity<0||(!quantity&&['receipt','issue'].includes(kind)))return bad('Enter a valid whole quantity.');
 const next=balance+delta;
 if(next<0||!Number.isSafeInteger(next))return bad('The resulting balance is negative or too large.');
 // A unique predecessor per stock card serializes simultaneous posts; a request token makes retries idempotent.
 // The balance is left empty, which the table refuses, if the last entry was deleted after it was read above.
 try{
 const result=await db.prepare('INSERT INTO stock (owner,token,item,name,strength,form,unit,kind,quantity,delta,balance,prior,reversed,batch,expiry,ref,note,actor,stamp) VALUES (?,?,?,?,?,?,?,?,?,?,(SELECT CASE WHEN COALESCE(MAX(seq),0)=? THEN ? END FROM stock WHERE owner=? AND item=?),?,?,?,?,?,?,?,?)').bind(owner,d.token,item,t.name,t.strength,t.form,t.unit,kind,quantity,delta,prior,next,owner,item,prior,reversed,t.batch,t.expiry,t.ref,t.note,'Pharmacist',new Date().toISOString()).run();
 return {seq:result.meta.last_row_id};
 }catch(err){
  const replayed=await replay();if(replayed)return retry(replayed);
  if(/unique|not null/i.test(String(err?.message||err)))return bad('This card changed. Refresh the ledger before posting.');
  throw err;
 }
}

// Delete one entry, or every entry of a card, for good (the owner's choice, 19 Dec 2026).
// What is left reads as if the deleted entry had never been saved: later balances are worked
// out again, a count that set the balance still sets it, and a reversal goes with its entry.
// Refused when a later entry needs the deleted stock. dry:true only reports what would happen.
async function remove(db,owner,d){
 if(!Number.isSafeInteger(d.seq)||d.seq<=0||!Number.isSafeInteger(d.last))return {error:'Choose an entry.'};
 const target=await db.prepare('SELECT item,stamp FROM stock WHERE owner=? AND seq=?').bind(owner,d.seq).first();
 if(!target)return {removed:[],balance:null,changed:[]}; // Already gone, for example when a request is repeated.
 if(other(target,d))return {error:'This card changed. Refresh and check again.'};
 const rows=(await db.prepare('SELECT seq,kind,quantity,delta,balance,prior,reversed,batch,ref,actor FROM stock WHERE owner=? AND item=? ORDER BY seq').bind(owner,target.item).all()).results;
 if(rows.at(-1).seq!==d.last)return {error:'This card changed. Refresh and check again.'};
 const removed=rows.filter(r=>d.card===true||r.seq===d.seq||r.reversed===d.seq).map(r=>r.seq);
 // Without its reversal an entry counts again. If the stock was entered again meanwhile, it would count twice.
 const own=rows.find(r=>r.seq===d.seq);
 if(d.card!==true&&own.actor===carried)return {error:'This line carries the balance forward from paper. To correct the balance, record a count.'};
 if(d.card!==true&&own.reversed){
   const first=rows.find(r=>r.seq===own.reversed),cancelled=new Set(rows.map(r=>r.reversed)),low=s=>s.replace(/[A-Z]/g,c=>c.toLowerCase());
   const again=rows.find(r=>r.seq>first.seq&&!cancelled.has(r.seq)&&(r.kind==='opening'&&(first.kind!=='count'||first.delta!==0)||r.kind==='receipt'&&first.kind==='receipt'&&r.ref&&low(r.ref)===low(first.ref)&&low(r.batch)===low(first.batch)));
   if(again)return {error:'Entry #'+first.seq+' was replaced by #'+again.seq+'. Delete entry #'+first.seq+' instead.'};
 }
 const deltas=new Map(),changed=[];let balance=0,prior=0;
 for(const r of rows){
   if(removed.includes(r.seq))continue;
   // Counts from older versions that only noted a difference keep doing only that.
   const delta=r.kind==='reversal'?-deltas.get(r.reversed):r.kind==='count'&&r.quantity===r.balance?r.quantity-balance:r.delta;
   balance+=delta;deltas.set(r.seq,delta);
   if(balance<0||!Number.isSafeInteger(balance))return {error:'Later entries on this card need this stock. Delete the newer entries first, or delete the whole card.'};
   if(delta!==r.delta||balance!==r.balance||prior!==r.prior)changed.push([delta,balance,prior,r.seq]);
   prior=r.seq;
 }
 const was=new Map(rows.map(r=>[r.seq,r]));
 // Lines that stay but read differently, so a copy on paper can be corrected.
 const result={removed,balance:prior?balance:null,changed:changed.filter(([delta,after,,seq])=>delta!==was.get(seq).delta||after!==was.get(seq).balance).map(c=>c[3])};
 if(d.dry===true)return result;
 const run=(q,...v)=>db.prepare(q).bind(owner,...v);
 // All or nothing. The first statement breaks a table rule, and so stops everything, if the
 // card is no longer exactly what was read above.
 const state='COUNT(*)||\':\'||COALESCE(MAX(seq),0)||\':\'||COALESCE(SUM(balance),0)';
 const seen=rows.length+':'+rows.at(-1).seq+':'+rows.reduce((n,r)=>n+BigInt(r.balance),0n);
 try{
   await db.batch([
     db.prepare('INSERT INTO stock_limits (owner,item,minimum,reorder) SELECT ?,\'\',-1,0 WHERE (SELECT '+state+' FROM stock WHERE owner=? AND item=?)<>?').bind(owner,owner,target.item,seen),
     ...removed.flatMap(seq=>[run('DELETE FROM paper_status WHERE owner=? AND seq=?',seq),run('DELETE FROM stock WHERE owner=? AND seq=?',seq)]),
     ...changed.map(v=>db.prepare('UPDATE stock SET delta=?,balance=?,prior=? WHERE seq=? AND owner=?').bind(...v,owner)),
     ...(prior?[]:[run('DELETE FROM stock_limits WHERE owner=? AND item=?',target.item)])
   ]);
 }catch(err){
   if(/constraint/i.test(String(err?.message||err)))return {error:'This card changed. Refresh and check again.'};
   throw err;
 }
 return result;
}
// Lines on the paper register leave the phone (the owner's choice, 21 Dec 2026): the paper register is
// the record. On each card, the oldest lines that are all marked as copied become one line that carries
// the balance forward. The balance and every later line stay exactly as they are. A mark must be 10
// seconds old, so it can still be undone. A line waits while its reversal is not on paper yet.
const carried='Carried forward',undoTime=10000;
async function fold(db,owner,now=Date.now()){
 const cutoff=new Date(now-undoTime).toISOString(),marks=new Map();
 for(const e of (await db.prepare('SELECT seq,copied,stamp FROM paper_status WHERE owner=? ORDER BY id').bind(owner).all()).results)marks.set(e.seq,e);
 const onPaper=seq=>{const m=marks.get(seq);return !!m?.copied&&m.stamp<=cutoff};
 const cards=new Map();
 for(const r of (await db.prepare('SELECT seq,item,kind,quantity,delta,balance,prior,reversed,actor FROM stock WHERE owner=? ORDER BY seq').bind(owner).all()).results){
   if(!cards.has(r.item))cards.set(r.item,[]);cards.get(r.item).push(r);
 }
 const run=(q,...v)=>db.prepare(q).bind(owner,...v),steps=[];let removed=0;
 const state='COUNT(*)||\':\'||COALESCE(MAX(seq),0)||\':\'||COALESCE(SUM(balance),0)';
 for(const [item,list] of cards){
   let n=0;while(n<list.length&&onPaper(list[n].seq))n++;
   const at=new Map(list.map((r,i)=>[r.seq,i]));
   for(let i=0;i<n;i++){const by=list.find(r=>r.reversed===list[i].seq);if(by&&at.get(by.seq)>=n){n=i;break}}
   if(!n||n===1&&list[0].actor===carried)continue;
   const keep=list[n-1],gone=list.slice(0,n-1).map(r=>r.seq);
   // All or nothing, as in remove: stops everything if a card changed after it was read.
   const seen=list.length+':'+list.at(-1).seq+':'+list.reduce((t,r)=>t+BigInt(r.balance),0n);
   steps.push(db.prepare('INSERT INTO stock_limits (owner,item,minimum,reorder) SELECT ?,\'\',-1,0 WHERE (SELECT '+state+' FROM stock WHERE owner=? AND item=?)<>?').bind(owner,owner,item,seen),
     ...gone.flatMap(seq=>[run('DELETE FROM paper_status WHERE owner=? AND seq=?',seq),run('DELETE FROM stock WHERE owner=? AND seq=?',seq)]),
     db.prepare("UPDATE stock SET kind='opening',quantity=balance,delta=balance,prior=0,reversed=NULL,batch='',expiry='',ref='',note='',actor=? WHERE owner=? AND seq=?").bind(carried,owner,keep.seq));
   removed+=n-(list[0].actor===carried?1:0);
 }
 if(!steps.length)return {folded:0};
 try{await db.batch(steps)}
 catch(err){if(/constraint/i.test(String(err?.message||err)))return {error:'This card changed. Refresh and check again.'};throw err}
 return {folded:removed};
}
// Erase this notebook: every entry, paper mark and stock alert. Numbering starts again at 1.
async function erase(db,owner,more=[]){
 await db.batch([...['paper_status','stock','stock_limits',...more].map(t=>db.prepare('DELETE FROM '+t+' WHERE owner=?').bind(owner)),
   ...['paper_status','stock'].map(t=>db.prepare('DELETE FROM sqlite_sequence WHERE name=?').bind(t))]);
 return {erased:true};
}

// One entry point shared by the local HTTP harness and the on-device store, so both
// run identical validation. Returns the response body; callers map {error} to 409.
async function revision(db,owner){
 return await db.prepare('SELECT COALESCE(MAX(seq),0) AS revision FROM stock WHERE owner=?').bind(owner).first();
}
async function post(db,owner,data){
 if(data?.kind==='checkSave'&&typeof data.token==='string'&&/^[0-9a-f-]{36}$/i.test(data.token)){
   const row=await db.prepare('SELECT seq FROM stock WHERE owner=? AND token=?').bind(owner,data.token).first();
   return {seq:row?.seq??null};
 }
 return await (data?.kind==='limits'?limits:data?.kind==='paper'?paper:data?.kind==='remove'?remove:data?.kind==='erase'?(db,owner)=>erase(db,owner):data?.kind==='fold'?(db,owner)=>fold(db,owner):transaction)(db,owner,data);
}

const migrations=["CREATE TABLE stock (\n seq INTEGER PRIMARY KEY AUTOINCREMENT,\n owner TEXT NOT NULL,\n token TEXT NOT NULL,\n item TEXT NOT NULL,\n name TEXT NOT NULL,\n strength TEXT NOT NULL,\n form TEXT NOT NULL,\n unit TEXT NOT NULL,\n kind TEXT NOT NULL CHECK(kind IN ('receipt','opening','count','issue','reversal')),\n quantity INTEGER NOT NULL CHECK(quantity>=0),\n delta INTEGER NOT NULL,\n balance INTEGER NOT NULL CHECK(balance>=0 AND balance<=9007199254740991),\n prior INTEGER NOT NULL,\n reversed INTEGER,\n batch TEXT NOT NULL,\n expiry TEXT NOT NULL,\n ref TEXT NOT NULL,\n note TEXT NOT NULL,\n actor TEXT NOT NULL,\n stamp TEXT NOT NULL,\n UNIQUE(owner,token),\n UNIQUE(owner,item,prior),\n UNIQUE(owner,reversed)\n);\nCREATE INDEX stock_owner_seq ON stock(owner,seq);\nCREATE INDEX stock_item_seq ON stock(owner,item,seq);","CREATE TABLE stock_limits (\n owner TEXT NOT NULL,\n item TEXT NOT NULL,\n minimum INTEGER NOT NULL CHECK(minimum >= 0),\n reorder INTEGER NOT NULL CHECK(reorder >= minimum),\n PRIMARY KEY (owner, item)\n);","CREATE TABLE paper_status (\n id INTEGER PRIMARY KEY AUTOINCREMENT,\n owner TEXT NOT NULL,\n token TEXT NOT NULL,\n seq INTEGER NOT NULL,\n copied INTEGER NOT NULL CHECK(copied IN (0,1)),\n prior INTEGER NOT NULL,\n stamp TEXT NOT NULL,\n UNIQUE(owner,token),\n UNIQUE(owner,seq,prior)\n);\nCREATE INDEX paper_owner_seq ON paper_status(owner,seq,id);"];
return {list,post,revision,erase,fold,carried,undoTime,migrations};
})();
