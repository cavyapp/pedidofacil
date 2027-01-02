/* Abre sem internet e sempre busca a versão nova primeiro. Só cuida dos arquivos do próprio site. */
const C = 'pf-28', BASE = ['/', '/app.css', '/app.js', '/abre.js', '/painel.js', '/venda.js', '/venda.css', '/loja.js', '/dados.js', '/util.js', '/calculo.js', '/config.js', '/qr.js', '/lugar.js', '/manual.js', '/ajuda.js', '/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('pf-') && x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname === '/version.json') return;
  const pagina = e.request.mode === 'navigate';
  e.respondWith(fetch(e.request, pagina ? {} : { cache: 'no-cache' }).then((r) => { if (r.ok && !pagina) { const k = r.clone(); caches.open(C).then((c) => c.put(u.pathname, k)); } return r; }).catch(async () => (await caches.match(pagina ? (/\.html$/.test(u.pathname) ? u.pathname : '/') : u.pathname)) || Response.error()));
});
/* aviso de pedido, mesmo com o app fechado */
self.addEventListener('push', (e) => { e.waitUntil(self.registration.showNotification('Pedido novo', { body: 'Toque para ver no painel.', icon: '/icon-192.png', badge: '/icon-192.png', tag: 'pf', renotify: true, requireInteraction: true, silent: false, vibrate: [400, 150, 400, 150, 600] })); });
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then((l) => { const j = l.find((x) => new URL(x.url).pathname === '/'); return j ? j.focus() : self.clients.openWindow('/#pedidos'); })); });
