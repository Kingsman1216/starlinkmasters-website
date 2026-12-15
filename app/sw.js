const CACHE="starlink-academy-v17";
const ASSETS=["./","./index.html","./styles.css?v=13","./app.js?v=15","./manifest.json","./certificate.html"];

self.addEventListener("install",event=>{
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)));
});

self.addEventListener("activate",event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;

  const url=new URL(event.request.url);
  const isAdminAsset=/\/app\/(?:admin(?:\.html|\.js|\.css)?|static\/js\/admin(?:\.js)?)$/.test(url.pathname);

  // Administrator pages and scripts must always come from the network.
  // Never let the learner-app service worker replay an old admin login form.
  if(isAdminAsset){
    event.respondWith(fetch(event.request,{cache:"no-store"}));
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached=>
      cached||fetch(event.request).then(response=>{
        if(response.ok){
          const copy=response.clone();
          caches.open(CACHE).then(cache=>cache.put(event.request,copy));
        }
        return response;
      }).catch(()=>caches.match("./index.html"))
    )
  );
});
