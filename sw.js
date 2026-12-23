// 離線快取。改動檔案後請把版本號加一。畫作另外存放，更新版本時不必重新下載。
importScripts('i18n.js','paintings.js');
const V='ai-6',ART='ai-art-1',KEEP=[V,ART,'ai-prefs'];
const A=['./','index.html','config.js','i18n.js','paintings.js','share.js','manifest.webmanifest','icon-180.png','icon-512.png',...PAINTINGS.map(p=>`img/t/${p.id}.jpg`)];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(A.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>!KEEP.includes(x)).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// 大圖看過就留著；沒有網路又還沒看過時，先用縮圖代替
const art=async(req,name)=>{const c=await caches.open(ART),hit=await c.match(req);if(hit)return hit;
 try{const r=await fetch(req);if(r.ok)await c.put(req,r.clone());return r}catch(e){const t=await caches.match(new URL(`img/t/${name}`,self.registration.scope).href);if(t)return t;throw e}};
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 const big=u.pathname.match(/\/img\/([^/]+\.jpg)$/);
 e.respondWith(big?art(e.request,big[1]):caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
// 通知內容在手機上依當地日期產生，推播服務不會知道你看了哪幅畫
self.addEventListener('push',e=>e.waitUntil(savedLang().then(lang=>{const L=TEXT[lang]??TEXT.en,p=textOf(paintingOf(),L.code);return self.registration.showNotification(p.heal.replace('\n',lang==='zh'?'':' '),{body:L.push(p),icon:'icon-180.png',tag:'daily',lang:L.html})})));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const c=l.find(x=>x.url.startsWith(self.registration.scope));if(c){c.postMessage('today');return c.focus()}return self.clients.openWindow('./#today')}))});
