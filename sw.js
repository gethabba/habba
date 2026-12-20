/* Offline copy of the website. The builder fills in the list: each file with its SHA-256.
   A version is used only when every file arrived whole, so two versions never mix. */
const VERSION='5d8400e0d831',FILES={"apple-touch-icon-180.png":"8ddd001db2820d7db0a768018b218f1fa56340f1d6cd5636f8f2e09eb3bf665d","backup.js":"4c5e8bb14238e6cf0db5b91291ff77f232d1e7ffcfd2c2999341b6918f471398","base.css":"f2a5089802581a55ee0d84854fe5ae3db2bbe5d8ef7bf1056b5cacdfd135e446","calc.css":"74fc5a20f972b820de85f297ca986da9e57750a5862e1555103a435cf33f00d7","calc.js":"7335c1f77e15468d08e6839671151c1d58c27ec432da763cf47f516c38d8efbc","device-book.js":"555036cef82dd50712dd749dba12374589906e94bbb579ad47c7a8e15d9a7fb8","favicon-32.png":"523f7a3e921045061b6b77cb894b3803cd7a1dd3369c8eed41bc139739fcbb29","guide.css":"97046fbb080af94d22d4864aafc06907f63f67eefbe52724e1d75b4235ad8ee1","guide.js":"1acba4f4ae17238834f01b8059499d04a94eb82933658d2f3e8d8a5cb75fb2b4","howto.js":"d6f5d24fc107611080002c014d192594e212c03c3503ac7c3c695cd4258d0204","icon-192.png":"722b289ad17e681f8c7f2fcd8a52ded50435a9aa92a98f897a5b1d5521eda082","icon-512.png":"a771a58dbcd2ffa0a0ae83d0fecaa9503cdf635f7d6026b824fde30597313a41","icon-round-512.png":"db653946a98008c7d7fabbbe589eabeb683e1ddfbe0dcf4cff629d175c7363fb","index.html":"bb7037d2042e84afddbd50cac2611f1fa1a8ca4362dea601348399ae9fb9ea3b","lang.js":"b21fdcab2f0332660f36aa4912b5b18b23400e6e7cfc7c405f3aade880da9c9c","ledger.css":"70cd28b2464aeaa95d06d4283e9ee70c3ef5f57e2f234da63bdb3df6cce14b87","ledger.html":"7e97f066015048ecee182485def1d3d89e11404ffbf12d73d828a5b52a2f6895","ledger.js":"d4efd728ac37171fccaf2a390c5162e48258c88a1e066842ef17920a82949675","logo-dark.svg":"b43d1a9ad68ccdbe2e1751ed8f83e1c21d05b9dca4c08475419ccfb0a32bcb7f","logo-light.svg":"68c41aa1455d01bf9db3523c2c2230911e4166a725b2ec3e002f02b6a31fe096","manifest.webmanifest":"c90085f73e99ab690713055a0fd0bdb1655e5779282de76c0d93c84280e7a4f5","medicines.js":"749d961ef28d090b43e8831720526e2488ce6aef4f0275bc644d2fb0848ed50d","native.js":"a92022a5dc0a04e734982bff3d9bf3a7081c948945c28c09f1bcf9a0733a0293","privacy-policy.html":"9ec68046a58253cee518a3f8a9de66962b86a7f393e778d157930e568c914975","privacy.js":"739f177299275cf2ffe4826558b5eae251c9260095cbea08944c35442c18c280","shelf-stack.js":"9853e2a04cd852386d73d197d3a996ab6a101df15795f18ad5807ce192b8e90b","splash.css":"4c5febe7eb4caa4030d48384f36434d40122d579573900108742b7470150f9ba","splash.js":"c071eb8735ec9bb8cf3fae0a7d744596f83aacb89cafd26ab53226ea35558205","sql-js-license.txt":"60a3f6e4d7b29b4321359e683b36cf198d24f58e24582070f56e6fa89d5ee2be","sql-wasm.js":"d6a9cc234ef1104c49d5c3756bc5c85e312213e9d072fdcdb4523089a51d0fcd","sql-wasm.wasm":"6918fd54c1192011b85af0365a819411285bb5579b9ae6a7308778a1750a2765","start.js":"f9813b745c5ad763a4490aaf22c7d03a50bc807c83a80864471b0280a7795d07","stock.css":"19ba4f482289f9407e04d58b32a370b79d5aa9ba298e28c37a42524778870a40","stock.js":"61522a6487309de01f3ed9a48885ebfebb7b63eae5fe04782ce4946d4e82fde7","store.js":"78b111bc1c9565929a2bae459adcdc3061d1eeed2800588575a245d3ba4a5e28","swipe.js":"fec04982bd98315f9b557cb54827d1881f39d4a1b2f301e7dbb2e0c5f7456746","theme.js":"98830599d3de9d2adf1ed8f35eb4adeca9a3e979e14121a0e232bb67af872d40","units.js":"d3629b7f2decd6bbf2182420aa286bd31ffaf3e81b709017c22a5fc7071bd3d8","watch.js":"6be85bcef798d1a3da3ea2bd17fce05d30f4144b66102b5ceb6fda853afb9e7e","web-db.js":"c55b6338f25e5d43e3be38a7dbb22811e02df0b06a12fe42bebe8dc520fb9eca","web.css":"a54cf380832b7e197d328ffc57f9efda6cd3fb1e7cae8ce3a7e3998d3fd0a41b","web.js":"4642c1fd232c3108547a891fcd728beae328e4d741f889f67d6321ca8abf1508","words.js":"83dba61987bb185a8cb69bc906e80b258469af7133fd7a5bc5c55af62315c1d4"};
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
