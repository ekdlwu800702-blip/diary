/* 앱 파일은 새 버전을 먼저 찾고, 인터넷이 없거나 느리면 저장해 둔 것을 연다. 다이어리 기록은 여기서 다루지 않는다. */
const APP = 'spen-diary-app-1', FONT = 'spen-diary-font-1';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(APP).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('spen-diary-') && k !== APP && k !== FONT) await caches.delete(k);
  await self.clients.claim();
})()));

async function appFile(e) {
  const c = await caches.open(APP), key = e.request.mode === 'navigate' ? './' : e.request;
  const net = fetch(e.request).then(async r => { if (r.ok && !r.redirected) await c.put(key, r.clone()); return r; });
  e.waitUntil(net.catch(() => {}));
  const old = await c.match(key);
  if (!old) return net;
  const slow = new Promise(r => setTimeout(r, 3000, old));
  return Promise.race([net.then(r => r.ok ? r : old, () => old), slow]);
}

async function font(req) {
  const c = await caches.open(FONT), old = await c.match(req);
  if (old) return old;
  const r = await fetch(req);
  if (r.ok) await c.put(req, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin && u.href.startsWith(self.registration.scope)) e.respondWith(appFile(e));
  else if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') e.respondWith(font(e.request));
});