const CACHE='masroof-v5-shell-4';
const PUBLIC=['/manifest.webmanifest','/icons/masroof-192.png','/icons/masroof-512.png'];
const asset=p=>PUBLIC.includes(p)||/^\/assets\/[A-Za-z0-9_.-]+\.(js|css|woff2?|png|svg|webp|jpg|jpeg)$/.test(p);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 const page=await fetch('/',{cache:'reload',credentials:'omit'});if(!page.ok)throw Error('Shell unavailable');
 const html=await page.clone().text();const urls=[...new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)"/g)].map(x=>x[1]).filter(asset))];
 await cache.addAll([...PUBLIC,...urls]);await cache.put('/',page);await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('masroof-v5-shell-')&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin||r.headers.has('authorization'))return;
 if(r.mode==='navigate'){
  if(u.search||u.pathname!=='/')return; // No OAuth/recovery callback caching.
  event.respondWith(fetch(r).catch(async()=>await (await caches.open(CACHE)).match('/')||Response.error()));return;
 }
 if(u.search||!asset(u.pathname))return;
 event.respondWith((async()=>{const c=await caches.open(CACHE);const hit=await c.match(r);if(hit)return hit;const response=await fetch(r);if(response.ok&&response.type==='basic')await c.put(r,response.clone());return response;})());
});
