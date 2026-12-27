// Injected at build time. Only static files and one anonymous public snapshot are eligible.
const version = 'vt-__VERSION__'
const shell = __SHELL__
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(version)
      .then((cache) => cache.addAll(shell))
      .then(() => self.skipWaiting()),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('vt-') && k !== version).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  const { origin, pathname } = new URL(request.url)
  if (request.method !== 'GET' || origin !== self.location.origin) return
  if (pathname === '/api/guide') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(version)
        try {
          const response = await fetch(request)
          if (response.ok && response.headers.get('Content-Type')?.includes('application/json')) {
            await cache.put('/api/guide', response.clone()).catch(() => {})
          }
          return response
        } catch {
          const stored = await cache.match('/api/guide')
          if (!stored) return Response.error()
          const headers = new Headers(stored.headers)
          headers.set('X-VT-Offline', '1')
          return new Response(stored.body, { headers })
        }
      })(),
    )
    return
  }
  if (pathname === '/api' || pathname.startsWith('/api/')) return
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.match('/')) || Response.error()))
  } else if (shell.includes(pathname)) {
    event.respondWith(caches.match(pathname).then((cached) => cached || fetch(request)))
  }
})
