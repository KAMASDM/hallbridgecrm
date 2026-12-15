const cacheName = 'hallbridge-offline-v1'
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.add('/offline.html'))
      .then(() => self.skipWaiting()),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter((key) => key.startsWith('hallbridge-offline-') && key !== cacheName)
          .map((key) => caches.delete(key)),
      )
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (
    req.mode !== 'navigate' ||
    req.method !== 'GET' ||
    new URL(req.url).origin !== self.location.origin ||
    new URL(req.url).pathname !== '/'
  )
    return
  event.respondWith(
    fetch(req).catch(() => caches.open(cacheName).then((cache) => cache.match('/offline.html'))),
  )
})
