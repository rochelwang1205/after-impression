// 離線快取。改動檔案後請把版本號加一。
const V='ai-2',A=['./','index.html','paintings.js','manifest.webmanifest','icon-180.png','icon-512.png',...['snake','kiss','mountain','apples','cards','comp4','cafe','comp7','starry','lilies','bedroom','jatte','wheat','red'].map(i=>`img/${i}.jpg`)];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(A)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===location.origin)e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
