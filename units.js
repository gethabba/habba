(function(){
 const units={tablet:'Tablets',pen:'Pens',tube:'Tubes',drops:'Eye drop bottles',capsule:'Capsules',vial:'Vials',ampoule:'Ampoules',sachet:'Sachets',bottle:'Bottles',inhaler:'Inhalers',patch:'Patches',unit:'Items',piece:'Pieces',box:'Boxes'};
 const forms={tablet:'Tablet',pen:'Injection pen',tube:'Cream',drops:'Eye drops',capsule:'Capsule',vial:'Injection',ampoule:'Injection',sachet:'Sachet',bottle:'Liquid',inhaler:'Inhaler',patch:'Patch',unit:'Other',piece:'Own item',box:'Own item'};
 // Own items (gloves, syringes and so on) are named by the person and have no strength.
 // Pieces and boxes are separate units, so the two are never added to one balance.
 const own=u=>u==='piece'||u==='box';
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
function placeholder(s){return /unconfirmed|not (?:clear|visible|confirmed|legible)|unclear|unknown|verify|reference only|check (?:pack|label|sachet)|formulation varies/i.test(s.trim())}
 function variants(list,name){
  return list.filter(d=>d.title.toLowerCase()===name.trim().toLowerCase()).flatMap(d=>{
   const variant=(code,title,form,strength,kind)=>({id:d.id,code,title,form,strength,kind});
   if(d.id===313)return [variant('313','Concor','Tablet','5 mg; 10 mg','tablet'),variant('313c','Concor COR','Tablet','2.5 mg','tablet')];
   if(d.id===277)return [variant('277','Lamisil','Cream','','tube'),variant('277s','Lamisil','Spray','','unit')];
   if(d.id===96)return [variant('96','Nexium','Granules','10 mg','sachet')];
   return [variant(String(d.id),d.title,d.form,d.strength,StockMath.suggest(d.form))];
  }).concat(list.length && name.toLowerCase().trim()==='concor cor'?[{id:313,code:'313c',title:'Concor COR',form:'Tablet',strength:'2.5 mg',kind:'tablet'}]:[]);
 }
 const choices=v=>(v?.strength||'').split(';').map(s=>s.trim()).filter(s=>s.length<=80&&/\d/.test(s)&&!placeholder(s)&&!/\bor\b/i.test(s));
 function formOf(v,k){
  if(k==='tube'&&/ointment/i.test(v?.form||''))return 'Ointment';
  if(v&&v.kind===k&&(k==='unit'||v.code==='96')&&!/[;]| or /.test(v.form)&&v.form.length<=80)return v.form;
  return forms[k];
 }
 function conflict(v,strength){
  if(!v||!strength)return false;
  const other={'96':['20mg','40mg'],'323':['10mg'],'277':['250mg'],'277s':['250mg'],'313':['2.5mg'],'313c':['5mg','10mg']};
  return !!other[v.code]?.includes(normText(strength));
 }
 const label=v=>v.title+' · '+v.form+(choices(v).length?' · '+choices(v).join(', '):'');
 window.PharmacyUnits={units,forms,own,key,placeholder,variants,choices,formOf,label,normText,conflict};
})();
