// Guarda a tela de "fora do ar" no aparelho: se o servidor não responder, ela aparece no lugar do erro do navegador.
// Não guarda mais nada: página, jogo e imagens continuam vindo sempre do site.
const GAVETA = 'fora-1';
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(GAVETA).then((c) => c.add(new Request('fora.html', { cache: 'reload' }))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== GAVETA && k.startsWith('fora-')).map((k) => caches.delete(k)))));
});
self.addEventListener('fetch', (e) => {
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(async () => (await caches.match('fora.html')) || Response.error()));
});
