const V='notenbox-v76';
const FILES=['./','index.html','style.css','data.js','app.js','actions.js','wk.js','sounds/applaus.mp3','sounds/jubel.mp3','sounds/airhorn-dj.mp3','sounds/airhorn.mp3','sounds/peitsche.mp3','sounds/tuerklingel.mp3','sounds/ziege.mp3','sounds/hahn.mp3','sounds/badumtss.mp3','sounds/trommelwirbel.mp3','sounds/kassa.mp3','sounds/sadtrombone.mp3','sounds/gong.mp3','sounds/buzzer.mp3','manifest.json','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();caches.open(V).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
