// Keeps the app's own files on the phone so it opens offline.
// It never stores anything from Google: your spends and sign-in do not pass through here.
const CACHE = 'daily-spend-shell-2';
const FILES = ['./', 'index.html', 'config.js', 'auth.js', 'app.js', 'friend.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('daily-spend-shell-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Newest file from the network; the saved copy if the network is off or slower than 4 seconds
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = () => cache.match(e.request, { ignoreSearch: true })
      .then(r => r || (e.request.mode === 'navigate' ? cache.match('./') : undefined));
    const net = fetch(e.request, { cache: 'no-cache' }).then(async r => {
      if (r.ok) await cache.put(url.origin + url.pathname, r.clone());
      return r;
    });
    const quick = await Promise.race([net.catch(() => null), new Promise(r => setTimeout(r, 4000, null))]);
    return quick || (await saved()) || net;
  })());
});
