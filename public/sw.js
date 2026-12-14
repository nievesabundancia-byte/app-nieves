const prefijo = 'manifiesta-' + self.registration.scope + '-';
const version = prefijo + '2';
const catalogo = './modulos/cartas/catalogo.json';
const base = ['./index.html', './estilo.css', './modulos/cartas/vista.js', './modulos/cartas/diario.js',
  './manifest.webmanifest', './assets/icono-180.png', './assets/icono-192.png', './assets/icono-512.png',
  './assets/cartas/reverso.webp', './assets/outfit/latin.woff2', catalogo];

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(version);
  await cache.addAll(base.map(url => new Request(new URL(url, self.location), { cache: 'reload' })));
  const cartas = await (await cache.match(catalogo)).json();
  await cache.addAll(cartas.map(carta => new Request(new URL(carta.ilustracion, self.location), { cache: 'reload' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const clave of await caches.keys()) {
    if (clave.startsWith(prefijo) && clave !== version) await caches.delete(clave);
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    const recurso = event.request.mode === 'navigate' ? './index.html' : event.request;
    return (await cache.match(recurso)) || fetch(event.request);
  })());
});
