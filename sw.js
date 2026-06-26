// ParkShame service worker v3 — network-first для страницы И манифеста,
// чтобы смена режима отображения и новые деплои подхватывались сразу.
const CACHE = 'parkshame-v3';
const ASSETS = ['./','./index.html','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = req.url;
  if (/google-analytics|googletagmanager|firebase|gstatic|cdnjs|cartocdn|openstreetmap|tile/.test(url)) return;

  // страница и манифест — всегда свежие из сети (кэш только как запасной вариант офлайн)
  const fresh = req.mode === 'navigate' || url.endsWith('/') || url.endsWith('index.html') || url.endsWith('manifest.json');
  if (fresh) {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(()=>{});
        return res;
      }).catch(() => caches.match(req).then(h => h || caches.match('./index.html')))
    );
  } else {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
  }
});
