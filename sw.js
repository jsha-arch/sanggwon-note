/* 상가노트 서비스 워커: 화면 파일만 저장해 두어 인터넷이 약해도 앱이 열리게 합니다.
   상가 데이터는 여기에 저장하지 않습니다(브라우저 저장소에만 있음). 구글 시트 통신은 항상 인터넷으로 직접 합니다. */
const CACHE = 'sanggwon-note-shell-v8';
const SHELL = ['./vendor/leaflet/leaflet.js', './vendor/leaflet/leaflet.css', './', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // 시트 통신 등 외부 요청은 건드리지 않음
  // 화면 파일은 "인터넷 우선, 안 되면 저장본" → 새 버전이 나오면 바로 반영됩니다.
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
  );
});
