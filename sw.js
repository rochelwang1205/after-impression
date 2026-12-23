// 離線快取。改動檔案後請把版本號加一。
importScripts('paintings.js');
const V='ai-5',A=['./','index.html','config.js','paintings.js','share.js','manifest.webmanifest','icon-180.png','icon-512.png',...PAINTINGS.map(p=>`img/${p.id}.jpg`)];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(A.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===location.origin)e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
// 通知內容在手機上依當地日期產生，推播服務不會知道你看了哪幅畫
self.addEventListener('push',e=>{const p=paintingOf();e.waitUntil(self.registration.showNotification(p.heal.replace('\n',''),{body:`${p.a}《${p.t}》。花一分鐘，慢慢看。`,icon:'icon-180.png',tag:'daily',lang:'zh-Hant'}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const c=l.find(x=>x.url.startsWith(self.registration.scope));if(c){c.postMessage('today');return c.focus()}return self.clients.openWindow('./#today')}))});
