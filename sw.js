/* Offline copy of the website. The builder fills in the list: each file with its SHA-256.
   A version is used only when every file arrived whole, so two versions never mix. */
const VERSION='64029d4862a9',FILES={"apple-touch-icon-180.png":"8ddd001db2820d7db0a768018b218f1fa56340f1d6cd5636f8f2e09eb3bf665d","backup.js":"6a7781d765680ad61c69f6821deefcdfeabc1607de2680a0946097c921dcba9f","base.css":"81962b3f8fd73afb6eaea76b797211d932da71e4429982d2d32875f2b51d6f1d","calc.css":"74fc5a20f972b820de85f297ca986da9e57750a5862e1555103a435cf33f00d7","calc.js":"7335c1f77e15468d08e6839671151c1d58c27ec432da763cf47f516c38d8efbc","device-book.js":"6ff2b8938da15104ec029ebf62b9ac5faa497d8fbec6c931093e9c45f60ee6fa","favicon-32.png":"523f7a3e921045061b6b77cb894b3803cd7a1dd3369c8eed41bc139739fcbb29","guide.css":"03377f52773ce3697155d632cc1d2a158c861300b4a94b3b6d3e4b153025cc8b","guide.js":"63372a75fc0fb510a8f222d2d22410847fe2e07e85bfb4f32d7ad8e642316bb1","howto.js":"d6f5d24fc107611080002c014d192594e212c03c3503ac7c3c695cd4258d0204","icon-192.png":"722b289ad17e681f8c7f2fcd8a52ded50435a9aa92a98f897a5b1d5521eda082","icon-512.png":"a771a58dbcd2ffa0a0ae83d0fecaa9503cdf635f7d6026b824fde30597313a41","icon-round-512.png":"db653946a98008c7d7fabbbe589eabeb683e1ddfbe0dcf4cff629d175c7363fb","index.html":"4342ddd3c1c7f40d8db28725fc7b3f753e30609a1a1e7073938e80e10dab20ca","lang.js":"691acc796e33393941723aad10b490b2867d77445ffd70aa17d1fd664a87fe19","ledger.css":"285a02d0c12700051f31dfe8c50070eea9d761a81418110c2df558b5c5a85d0f","ledger.html":"02ae6b2ba24ad12269f5b4a780a5ed18afa1b804eafd51115b48b3fbce0fd0b7","ledger.js":"ccb751a226c56e934dc5e43e72fa4d857113045b6dcebc2d3363e22d65ab213b","logo-dark.svg":"b43d1a9ad68ccdbe2e1751ed8f83e1c21d05b9dca4c08475419ccfb0a32bcb7f","logo-light.svg":"68c41aa1455d01bf9db3523c2c2230911e4166a725b2ec3e002f02b6a31fe096","manifest.webmanifest":"c90085f73e99ab690713055a0fd0bdb1655e5779282de76c0d93c84280e7a4f5","medicines.js":"749d961ef28d090b43e8831720526e2488ce6aef4f0275bc644d2fb0848ed50d","native.js":"a92022a5dc0a04e734982bff3d9bf3a7081c948945c28c09f1bcf9a0733a0293","privacy-policy.html":"e10562a46980619fd889a3402dfd3574d3665a300a8f664e60c3e260e02e578b","privacy.js":"16c142929cfd7449d7bf699c5401a39814a2f5e653d142f615d05217bdfb648e","shelf-stack.js":"3e748b3cf0308348e3396530aa2cfac19aa9038a8ddf9622254c6cbad27c701e","splash.css":"4c5febe7eb4caa4030d48384f36434d40122d579573900108742b7470150f9ba","splash.js":"c071eb8735ec9bb8cf3fae0a7d744596f83aacb89cafd26ab53226ea35558205","sql-js-license.txt":"60a3f6e4d7b29b4321359e683b36cf198d24f58e24582070f56e6fa89d5ee2be","sql-wasm.js":"d6a9cc234ef1104c49d5c3756bc5c85e312213e9d072fdcdb4523089a51d0fcd","sql-wasm.wasm":"6918fd54c1192011b85af0365a819411285bb5579b9ae6a7308778a1750a2765","start.js":"2d3943547df8abca551c2070b004de53d0771cbe80ab4edc4daef5d8c83a82e1","stock.css":"e3e8dc5972db198b7ce5cc996d24741f7734e1a23195d4b5f2a605b512b75d98","stock.js":"b4f094109f41639f4f746878635efc354976fdf352d7eb8d3d7b60e91e4732db","store.js":"49d19b1ff87c7231a7cda5c2669001d68ebbe559d2baac0e1c4cc7bb50a13527","swipe.js":"fec04982bd98315f9b557cb54827d1881f39d4a1b2f301e7dbb2e0c5f7456746","theme.js":"98830599d3de9d2adf1ed8f35eb4adeca9a3e979e14121a0e232bb67af872d40","units.js":"464d0817e2067e33325706214bce792ec24885b40d837ee18f07553932ebff62","watch.js":"6be85bcef798d1a3da3ea2bd17fce05d30f4144b66102b5ceb6fda853afb9e7e","web-db.js":"c55b6338f25e5d43e3be38a7dbb22811e02df0b06a12fe42bebe8dc520fb9eca","web.css":"69391deefb1d4a819f87f71bfdd5faad5aba0232075664fe699f21991366508b","web.js":"0669565873244ca5a9ed1f1e13c72f8476ade958af46f788125cb5f65481f3cc","words.js":"fe6dcf192b1a917d346364eca353a149044b1d5d5198d1554816e749e4613f15"};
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
