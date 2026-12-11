const CACHE_NAME = 'golden-hour-shell-v2'
const APP_SHELL = ['/','/favicon.svg','/icons.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      const copy = response.clone()
      void caches.open(CACHE_NAME).then((cache) => cache.put('/', copy))
      return response
    }).catch(async () => (await caches.match(request)) || (await caches.match('/'))))
    return
  }
  const isAppAsset = url.pathname.startsWith('/assets/') || url.pathname.startsWith('/src/') || url.pathname.startsWith('/node_modules/.vite/') || url.pathname === '/@vite/client' || ['/favicon.svg','/icons.svg'].includes(url.pathname)
  if (!isAppAsset) return
  event.respondWith(fetch(request).then((response) => {
    const copy = response.clone()
    void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
    return response
  }).catch(async () => await caches.match(request)))
})
