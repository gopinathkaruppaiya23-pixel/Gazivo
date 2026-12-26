// Opens the app offline. Answers always need the internet; nothing from /api is ever stored.
const V='gazivo-18',SHELL=['/app','/app.css','/app.js','/voice.js','/platform.js','/slides.js','/resume.js','/icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!=V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// Newest version first. If the server is asleep, open the saved copy after 3 seconds and keep using it for a minute, so versions don't mix.
let asleep=0;
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!='GET'||u.origin!=location.origin||!SHELL.includes(u.pathname))return;
 const saved=()=>caches.match(u.pathname),net=fetch(e.request).then(r=>{if(r.ok&&Date.now()>asleep){const c=r.clone();e.waitUntil(caches.open(V).then(x=>x.put(u.pathname,c)))}return r});
 e.respondWith((async()=>{if(Date.now()<asleep){const c=await saved();if(c){net.catch(()=>{});return c}}
  const late=new Promise(ok=>setTimeout(ok,3000,null)),r=await Promise.race([net.catch(()=>null),late]);if(r)return r;const c=await saved();if(c){asleep=Date.now()+60000;net.catch(()=>{});return c}return net})())});
