/* 상가노트 서비스 워커: 화면 파일만 저장해 두어 인터넷이 약해도 앱이 열리게 합니다.
   상가 데이터는 여기에 저장하지 않습니다(브라우저 저장소에만 있음). 구글 시트 통신은 항상 인터넷으로 직접 합니다. */
const CACHE = 'sanggwon-note-shell-v100';
const SHELL = ['./vendor/qrcode/qrcode.js', './vendor/leaflet/leaflet.js', './vendor/leaflet/leaflet.css', './', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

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

/* ── 상담 알림 ──
   앱이 알려 준 "다음 상담일 목록"만 저장해 두고(상가 이름·날짜), 하루 한두 번 깨어날 때(주기적 동기화) 오늘 챙길 상담이 있으면 알립니다.
   크롬이 허용할 때만 동작하는 '있으면 좋은' 기능이며, 앱을 열 때의 알림은 앱 안에서 따로 처리합니다. */
const STATE = 'sanggwon-note-state';
self.addEventListener('message', e => {
  const d = e.data;
  if (d && d.type === 'due' && Array.isArray(d.items)) {
    e.waitUntil(caches.open(STATE).then(c => c.put('./due.json', new Response(JSON.stringify({ at: Date.now(), items: d.items.slice(0, 200) })))));
  }
});
function todayStr() { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
self.addEventListener('periodicsync', e => {
  if (e.tag !== 'due-check') return;
  e.waitUntil((async () => {
    const r = await (await caches.open(STATE)).match('./due.json');
    if (!r) return;
    const items = (await r.json()).items || [], t = todayStr();
    const due = items.filter(i => i && i.next && i.next <= t);
    if (!due.length) { try { await self.navigator.clearAppBadge(); } catch (err) {} return; }
    try { await self.navigator.setAppBadge(due.length); } catch (err) {}
    const names = due.slice(0, 2).map(i => i.name).join(', ') + (due.length > 2 ? ' 외 ' + (due.length - 2) + '건' : '');
    await self.registration.showNotification('오늘 챙길 상담 ' + due.length + '건', {
      body: names, tag: 'due', icon: './icon-192.png', badge: './icon-192.png', data: { url: './index.html' }
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow((e.notification.data && e.notification.data.url) || './index.html');
  }));
});
