/* NOOR Service Worker – macht die App offline-fähig (auch nach Neustart ohne Internet). */
const VERSION = 'noor-shell-1.0.0';
const SHELL = [
  './', './index.html', './app.js', './data/verses.js', './vendor/adhan.min.js', './manifest.webmanifest',
  './media/icon-192.png', './media/icon-512.png', './media/icon-180.png', './media/noor-loop.mp4', './media/noor-loop.webm',
  './fonts/inter-latin-wght-normal.woff2', './fonts/inter-latin-ext-wght-normal.woff2',
  './fonts/amiri-arabic-400-normal.woff2', './fonts/amiri-arabic-700-normal.woff2', './fonts/amiri-quran-arabic-400-normal.woff2',
  './fonts/cormorant-garamond-latin-500-normal.woff2', './fonts/cormorant-garamond-latin-600-normal.woff2', './fonts/cormorant-garamond-latin-500-italic.woff2'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('noor-shell-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;           // APIs & Audio: nicht abfangen
  if (req.headers.has('range')) {                            // Video: Netz, offline aus dem Cache
    e.respondWith(fetch(req).catch(() => caches.match(req.url, { ignoreSearch: true })));
    return;
  }
  const isDoc = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html') || url.pathname.endsWith('app.js') || url.pathname.endsWith('sw.js');
  if (isDoc) { // Netz zuerst (Updates), nach 4 s oder offline aus dem Cache
    e.respondWith(new Promise((resolve) => {
      let done = false;
      const fallback = () => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'));
      const timer = setTimeout(() => { if (!done) { done = true; fallback().then(resolve); } }, 4000);
      fetch(req).then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        if (!done) { done = true; clearTimeout(timer); resolve(res); }
      }).catch(() => { if (!done) { done = true; clearTimeout(timer); fallback().then(resolve); } });
    }));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req).then((res) => {
    if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
    return res;
  })));
});
