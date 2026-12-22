/* Website only, for now. The whole notebook as one file, and back again.
   A file is checked completely before anything is replaced, and replacing is all or nothing. */
const HabbaBackup=(()=>{
  const owner='local-notebook',version=1;
  const stock=['seq','token','item','name','strength','form','unit','kind','quantity','delta','balance','prior','reversed','batch','expiry','ref','note','actor','stamp'];
  const limits=['item','minimum','reorder'],paper=['id','token','seq','copied','prior','stamp'];
  const tables={stock:[stock,'seq'],stock_limits:[limits,'item'],paper_status:[paper,'id']};
  const units=['tablet','pen','tube','drops','capsule','vial','ampoule','sachet','bottle','inhaler','patch','unit','piece','box'];
  const bad=()=>{throw Error('This file is not a complete Habba backup. Nothing was changed.')};
  async function make(conn){
    const out={app:'Habba',type:'backup',version,made:new Date().toISOString()};
    // One statement, so a save in another tab cannot fall between the tables.
    const part=([t,[cols,by]])=>"(SELECT json_group_array(json_array("+cols.join(',')+")) FROM (SELECT * FROM "+t+" WHERE owner='"+owner+"' ORDER BY "+by+")) AS "+t;
    const row=(await conn.query('SELECT '+Object.entries(tables).map(part).join(','),[])).values[0];
    for(const t of Object.keys(tables))out[t]=JSON.parse(row[t]).map(v=>Object.fromEntries(tables[t][0].map((c,i)=>[c,v[i]])));
    return out;
  }
  // Every rule the ledger keeps while saving is checked here again, for every line.
  function check(text){
    let d;try{d=JSON.parse(text)}catch{bad()}
    if(d?.app!=='Habba'||d.type!=='backup'||!Number.isSafeInteger(d.version))bad();
    if(d.version>version)throw Error('This backup was made by a newer version of Habba. Update Habba first.');
    const whole=n=>Number.isSafeInteger(n),count=n=>whole(n)&&n>=0;
    const words=(s,max)=>typeof s==='string'&&s.length<=max&&!/[\x00-\x1f]/.test(s);
    const when=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s)&&!isNaN(Date.parse(s));
    const date=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().startsWith(s);
    const uuid=s=>typeof s==='string'&&/^[0-9a-f-]{36}$/i.test(s);
    for(const t of Object.keys(tables))if(!Array.isArray(d[t])||d[t].some(r=>!r||typeof r!=='object'||tables[t][0].some(c=>!(c in r))))bad();
    if(!when(d.made))bad();
    const cards=new Map(),rows=new Map(),tokens=new Set(),reversed=new Set();let seq=0;
    for(const r of d.stock){
      const max={item:1000,name:140,strength:80,form:80,batch:60,ref:100,note:3300,actor:80};
      if(!whole(r.seq)||r.seq<=seq||!uuid(r.token)||tokens.has(r.token)||!units.includes(r.unit)||!when(r.stamp))bad();
      for(const [k,n] of Object.entries(max))if(!words(r[k],n))bad();
      if(!r.item||!r.name.trim()||!['receipt','opening','count','issue','reversal'].includes(r.kind)||r.expiry!==''&&!date(r.expiry))bad();
      const card=cards.get(r.item)||{seq:0,balance:0};
      if(!count(r.quantity)||!whole(r.delta)||!count(r.balance)||r.prior!==card.seq||r.balance!==card.balance+r.delta)bad();
      const first=r.reversed===null?null:rows.get(r.reversed);
      if(r.kind==='reversal'?!first||first.item!==r.item||first.kind==='reversal'||reversed.has(r.reversed)||r.delta!==-first.delta:r.reversed!==null)bad();
      if(['receipt','opening'].includes(r.kind)&&r.delta!==r.quantity||r.kind==='issue'&&r.delta!==-r.quantity||r.kind==='count'&&r.delta!==0&&r.balance!==r.quantity)bad();
      if(r.reversed!==null)reversed.add(r.reversed);
      tokens.add(r.token);rows.set(r.seq,r);cards.set(r.item,{seq:r.seq,balance:r.balance});seq=r.seq;
    }
    const ruled=new Set();
    for(const r of d.stock_limits){if(!cards.has(r.item)||ruled.has(r.item)||!count(r.minimum)||!whole(r.reorder)||r.reorder<r.minimum)bad();ruled.add(r.item)}
    const marks=new Map(),used=new Set();let id=0;
    for(const r of d.paper_status){
      if(!whole(r.id)||r.id<=id||!uuid(r.token)||used.has(r.token)||!rows.has(r.seq)||![0,1].includes(r.copied)||r.prior!==(marks.get(r.seq)??0)||!when(r.stamp))bad();
      marks.set(r.seq,r.id);used.add(r.token);id=r.id;
    }
    return {data:d,made:d.made,cards:cards.size,entries:d.stock.length};
  }
  async function restore(conn,checked){
    const set=[...Object.keys(tables),'device_draft'].map(t=>({statement:'DELETE FROM '+t+' WHERE owner=?',values:[owner]}));
    for(const [t,[cols]] of Object.entries(tables)){
      const statement='INSERT INTO '+t+' (owner,'+cols.join(',')+') VALUES (?'+',?'.repeat(cols.length)+')';
      for(const r of checked.data[t])set.push({statement,values:[owner,...cols.map(c=>r[c])]});
    }
    await conn.executeSet(set);
  }
  return {make,check,restore};
})();
