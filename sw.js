// 離線快取。改動檔案後請把版本號加一。畫作另外存放，更新版本時不必重新下載。
importScripts('i18n.js','paintings.js');
const V='ai-43',ART='ai-art-2',KEEP=[V,ART,'ai-prefs'];
const A=['./','index.html','config.js','i18n.js','paintings.js','blur.js','stories.js','share.js','sound.js','globe.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','badge.png','type.woff2','type-bold.woff2','type-zh.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(A.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>!KEEP.includes(x)).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// 最大的原圖只留最近看過的 30 張，避免佔滿手機空間
const isBig=r=>/\/img\/[^/]+\.jpg$/.test(new URL(r.url).pathname),trim=async c=>{const big=(await c.keys()).filter(isBig);await Promise.all(big.slice(0,-30).map(r=>c.delete(r)))};
// 大圖看過就留著；沒有網路又還沒看過時，先用縮圖代替
const art=async(e,id)=>{const req=e.request;const c=await caches.open(ART),hit=await c.match(req);
 // 再存一次會排到最後面，常看的原圖才不會先被刪掉
 if(hit){if(isBig(req))e.waitUntil(c.put(req,hit.clone()));return hit}
 try{const r=await fetch(req);if(r.ok)e.waitUntil(c.put(req,r.clone()).then(()=>trim(c)));return r}catch(x){const t=await caches.match(new URL(`img/t/${id}.webp`,self.registration.scope).href);if(t)return t;throw x}};
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 const pic=u.pathname.match(/\/img\/(?:[tm]\/)?([^/]+)\.(?:jpg|webp)$/);
 e.respondWith(pic?art(e,pic[1]):caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
// 通知內容在手機上依當地日期產生，推播服務不會知道你看了哪幅畫
self.addEventListener('push',e=>e.waitUntil(savedLang().then(lang=>{const L=TEXT[lang]??TEXT.en,p=textOf(paintingOf(),L.code);return self.registration.showNotification(p.heal.replace('\n',lang==='zh'?'':' '),{body:L.push(p),icon:'icon-192.png',badge:'badge.png',tag:'daily',lang:L.html})})));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const c=l.find(x=>x.url.startsWith(self.registration.scope));if(c){c.postMessage('today');return c.focus()}return self.clients.openWindow('./#today')}))});
