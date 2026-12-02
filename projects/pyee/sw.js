"use strict";
const CACHE_NAME="pyee-shell-v1";
const SCOPE=self.registration.scope;
const assetPaths=[
  "./","./index.html","./style.css","./core.js","./levels.js","./game.js","./pwa.js",
  "./manifest.webmanifest","./icon.svg","./icon-192.png","./icon-512.png","./privacy/index.html"
];
const assetUrls=assetPaths.map(path=>new URL(path,SCOPE).href);
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    await cache.addAll(assetUrls);
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    const names=await caches.keys();
    await Promise.all(names.filter(name=>name.startsWith("pyee-shell-")&&name!==CACHE_NAME).map(name=>caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET")return;
  const url=new URL(request.url);
  const scopeUrl=new URL(SCOPE);
  if(url.origin!==scopeUrl.origin||!url.pathname.startsWith(scopeUrl.pathname))return;

  if(request.mode==="navigate"){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE_NAME);
      try{
        const fresh=await fetch(request);
        if(fresh.ok)await cache.put(request,fresh.clone());
        return fresh;
      }catch(_){
        const cached=await cache.match(request,{ignoreSearch:true});
        if(cached)return cached;
        const fallbackPath=url.pathname.endsWith("/privacy/")?"./privacy/index.html":"./index.html";
        const fallback=await cache.match(new URL(fallbackPath,SCOPE).href);
        return fallback||new Response("PYEE is offline. Reconnect once to load the game.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
      }
    })());
    return;
  }

  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_NAME);
    const cached=await cache.match(request,{ignoreSearch:true});
    if(cached){
      event.waitUntil(fetch(request).then(response=>{
        if(response.ok) return cache.put(request,response.clone());
      }).catch(()=>{}));
      return cached;
    }
    try{
      const fresh=await fetch(request);
      if(fresh.ok)await cache.put(request,fresh.clone());
      return fresh;
    }catch(_){
      return new Response("This PYEE resource is not available offline.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
    }
  })());
});