/* Offline copy of the website. The builder fills in the list: each file with its SHA-256.
   A version is used only when every file arrived whole, so two versions never mix. */
const VERSION='7c115efdcaef',FILES={"apple-touch-icon-180.png":"8ddd001db2820d7db0a768018b218f1fa56340f1d6cd5636f8f2e09eb3bf665d","backup.js":"6a7781d765680ad61c69f6821deefcdfeabc1607de2680a0946097c921dcba9f","base.css":"f2a5089802581a55ee0d84854fe5ae3db2bbe5d8ef7bf1056b5cacdfd135e446","calc.css":"74fc5a20f972b820de85f297ca986da9e57750a5862e1555103a435cf33f00d7","calc.js":"7335c1f77e15468d08e6839671151c1d58c27ec432da763cf47f516c38d8efbc","device-book.js":"6ff2b8938da15104ec029ebf62b9ac5faa497d8fbec6c931093e9c45f60ee6fa","favicon-32.png":"523f7a3e921045061b6b77cb894b3803cd7a1dd3369c8eed41bc139739fcbb29","guide.css":"4defa5cb2f9ff411febcc5d00b56d4c03c2366675f2f2157be565febc6ff215b","guide.js":"63372a75fc0fb510a8f222d2d22410847fe2e07e85bfb4f32d7ad8e642316bb1","howto.js":"d6f5d24fc107611080002c014d192594e212c03c3503ac7c3c695cd4258d0204","icon-192.png":"722b289ad17e681f8c7f2fcd8a52ded50435a9aa92a98f897a5b1d5521eda082","icon-512.png":"a771a58dbcd2ffa0a0ae83d0fecaa9503cdf635f7d6026b824fde30597313a41","icon-round-512.png":"db653946a98008c7d7fabbbe589eabeb683e1ddfbe0dcf4cff629d175c7363fb","index.html":"895c4a883d9e93ce61ddc58ad72455de50c273c70c464aca075923d7e9fb529d","lang.js":"5c1ca9170883d2d5beccb6847b2e44b5b8ae8be2c5bab164c0cce02234436693","ledger.css":"285a02d0c12700051f31dfe8c50070eea9d761a81418110c2df558b5c5a85d0f","ledger.html":"8eb82d6dc59771923c4899147cf7c818efabb5fa6de89af8389eb9a320e9dea9","ledger.js":"3e03a43b03dcb63ac97d29d886ea63a0aab943a4dee0149d2334575019f13f36","logo-dark.svg":"b43d1a9ad68ccdbe2e1751ed8f83e1c21d05b9dca4c08475419ccfb0a32bcb7f","logo-light.svg":"68c41aa1455d01bf9db3523c2c2230911e4166a725b2ec3e002f02b6a31fe096","manifest.webmanifest":"c90085f73e99ab690713055a0fd0bdb1655e5779282de76c0d93c84280e7a4f5","medicines.js":"749d961ef28d090b43e8831720526e2488ce6aef4f0275bc644d2fb0848ed50d","native.js":"a92022a5dc0a04e734982bff3d9bf3a7081c948945c28c09f1bcf9a0733a0293","privacy-policy.html":"255810ebd7e3318791e6e0eadc4d5c998f4767056fb7c4584d9134b0d7c2c625","privacy.js":"26fa8ca1547b1fb9bfd1111d0edc4fab3703bb46e367c859cbae8d7501a72246","shelf-stack.js":"3e748b3cf0308348e3396530aa2cfac19aa9038a8ddf9622254c6cbad27c701e","splash.css":"4c5febe7eb4caa4030d48384f36434d40122d579573900108742b7470150f9ba","splash.js":"c071eb8735ec9bb8cf3fae0a7d744596f83aacb89cafd26ab53226ea35558205","sql-js-license.txt":"60a3f6e4d7b29b4321359e683b36cf198d24f58e24582070f56e6fa89d5ee2be","sql-wasm.js":"d6a9cc234ef1104c49d5c3756bc5c85e312213e9d072fdcdb4523089a51d0fcd","sql-wasm.wasm":"6918fd54c1192011b85af0365a819411285bb5579b9ae6a7308778a1750a2765","start.js":"dca19cea5875d7dcdf08f906f8080c7643674d447d5081f39fcd2f69447cb5f5","stock.css":"e3e8dc5972db198b7ce5cc996d24741f7734e1a23195d4b5f2a605b512b75d98","stock.js":"b4f094109f41639f4f746878635efc354976fdf352d7eb8d3d7b60e91e4732db","store.js":"49d19b1ff87c7231a7cda5c2669001d68ebbe559d2baac0e1c4cc7bb50a13527","swipe.js":"fec04982bd98315f9b557cb54827d1881f39d4a1b2f301e7dbb2e0c5f7456746","theme.js":"98830599d3de9d2adf1ed8f35eb4adeca9a3e979e14121a0e232bb67af872d40","units.js":"464d0817e2067e33325706214bce792ec24885b40d837ee18f07553932ebff62","watch.js":"6be85bcef798d1a3da3ea2bd17fce05d30f4144b66102b5ceb6fda853afb9e7e","web-db.js":"c55b6338f25e5d43e3be38a7dbb22811e02df0b06a12fe42bebe8dc520fb9eca","web.css":"69391deefb1d4a819f87f71bfdd5faad5aba0232075664fe699f21991366508b","web.js":"0669565873244ca5a9ed1f1e13c72f8476ade958af46f788125cb5f65481f3cc","words.js":"1233be9eccb3b8694bdbfb29175ff31ce28efb6832af169ed942e6cd922e7dcb"};
const prefix='habba-web '+registration.scope+' ',mine=prefix+VERSION;
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function fill(){
  const cache=await caches.open(mine);
  await Promise.all(Object.entries(FILES).map(async([name,hash])=>{
    const res=await fetch(new URL(name,registration.scope),{cache:'no-cache'});if(!res.ok)throw Error(name);
    const body=await res.arrayBuffer();if(hex(await crypto.subtle.digest('SHA-256',body))!==hash)throw Error('Changed: '+name);
    await cache.put(new URL(name,registration.scope),new Response(body,{headers:{'Content-Type':res.headers.get('Content-Type')||''}}));
  }));
}
let again;
addEventListener('install',e=>e.waitUntil(fill()));
addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==mine)await caches.delete(k);
  await clients.claim();
})()));
addEventListener('message',e=>{if(e.data==='use')skipWaiting()});
addEventListener('fetch',e=>{
  const url=new URL(e.request.url);if(e.request.method!=='GET'||!url.href.startsWith(registration.scope))return;
  const name=url.pathname.slice(new URL(registration.scope).pathname.length)||'index.html';if(!Object.hasOwn(FILES,name))return;
  const kept=caches.open(mine).then(c=>c.match(new URL(name,registration.scope)));
  e.respondWith(kept.catch(()=>{}).then(r=>r||fetch(e.request)));
  // The browser can drop the copy to free space: make it again.
  e.waitUntil(kept.then(r=>r||(again??=fill().catch(()=>{}).then(()=>{again=null}))).then(()=>{}));
});
