// Keeps a copy of the app on the phone, so it opens without a connection. It never touches entries or the family shelf.
const VERSION = 'd75b87b7aad1';
const FILES = ["app.webmanifest","icons/apple-180.png","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","./","js/app.js","js/box.js","js/cloth.js","js/core.js","js/day.js","js/draw.js","js/family.js","js/flat.js","js/more.js","js/qr.js","js/reading.js","js/readings.js","js/sample.js","js/square.js","js/store.js","js/view.js","places.json","style.css"];
const SHELF = 'year-quilt-' + VERSION;
self.addEventListener('install', e => e.waitUntil(caches.open(SHELF).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith('year-quilt-') && k !== SHELF).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url); if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/sync/') || url.pathname.includes('/api/')) return;
  const ask = e.request.mode === 'navigate' ? new Request(new URL('./', location.href)) : e.request;
  e.respondWith(caches.open(SHELF).then(c => c.match(ask, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
