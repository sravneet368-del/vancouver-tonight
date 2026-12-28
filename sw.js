// A Pages user can host multiple projects on one origin. Only manage this project's cache.
const prefix = 'vancouver-tonight-review-'
const version = prefix + '16c235f23e871f'
const shell = ["/vancouver-tonight/offline.html","/vancouver-tonight/site.webmanifest","/vancouver-tonight/icon.svg","/vancouver-tonight/icon-192.png","/vancouver-tonight/icon-512.png","/vancouver-tonight/assets/Admin-C5WVrmjG.css","/vancouver-tonight/assets/Admin-OT_BJdjA.js","/vancouver-tonight/assets/archivo-latin-standard-normal-BiZWqQLQ.woff2","/vancouver-tonight/assets/dm-sans-latin-wght-normal-DZLx6dj7.woff2","/vancouver-tonight/assets/index-BvGwy8WQ.css","/vancouver-tonight/assets/index-dQIet0sA.js"]
const base = new URL(self.registration.scope).pathname
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(version)
      .then((cache) => cache.addAll(shell.map((path) => new Request(path, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith(prefix) && k !== version).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(base))
    return
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(
        async () =>
          (await (await caches.open(version)).match(base + 'offline.html')) || Response.error(),
      ),
    )
  } else if (shell.includes(url.pathname)) {
    event.respondWith(
      caches.open(version).then(async (cache) => (await cache.match(request)) || fetch(request)),
    )
  }
})
