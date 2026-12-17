const cacheName='daypace-static-v3'
const files=['./','./index.html','./style.css','./pace.js','./app.js','./review.js','./import.js','./sun.svg','./hills.svg','./inter.woff2','./manifest.webmanifest','./icon-192.png','./icon-512.png']
const urls=files.map(f=>new URL(f,self.registration.scope).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('daypace-static-')&&name!==cacheName)await caches.delete(name)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!urls.includes(e.request.url))return
 e.respondWith((async()=>{
   const cache=await caches.open(cacheName)
   return (await cache.match(e.request))||fetch(e.request)
 })())
})
