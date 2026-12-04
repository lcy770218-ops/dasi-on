/* 다시 ON 서비스 워커
 * - 앱 화면(셸): 캐시에 두고 바로 열기, 뒤에서 새 버전 받기
 * - 일자리 목록(/api/jobs): 인터넷 먼저, 끊기면 마지막으로 받은 목록
 * - 가입·경력 등 나머지 /api: 캐시하지 않음 (개인정보)
 */
const VERSION = 'dasion-2.13.0';
const SHELL = ['/', '/index.html', '/app.css', '/certs.js', '/app.js', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function networkFirst(req, fallbackUrl) {
  const cache = await caches.open(VERSION);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(fallbackUrl || req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(fallbackUrl || req);
    if (hit) return hit;
    throw err;
  }
}
async function staleWhileRevalidate(req) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(req);
  const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; }).catch(() => hit);
  return hit || net;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (url.pathname === '/api/jobs') return e.respondWith(networkFirst(req));
    if (url.pathname.startsWith('/api/')) return; // 캐시하지 않음
    if (url.pathname === '/qr' || url.pathname === '/demo.html') return; // 시연 안내지는 저장하지 않음 (앱 첫 화면 저장본을 덮어쓰지 않게)
    if (req.mode === 'navigate') return e.respondWith(networkFirst(req, '/index.html'));
    // 앱 파일은 항상 최신을 먼저 받고, 인터넷이 끊겼을 때만 저장본 (예전 버전이 남는 문제 방지)
    if (/\.(js|css|webmanifest|html)$/.test(url.pathname)) return e.respondWith(networkFirst(req));
    return e.respondWith(staleWhileRevalidate(req)); // 아이콘 등
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') return e.respondWith(staleWhileRevalidate(req));
});
