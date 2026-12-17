const prefijo = 'manifiesta-' + self.registration.scope + '-';
const version = prefijo + '18';
// Pages redirige index.html a la raíz. Una navegación no admite la respuesta redirigida en caché.
const portada = './';
const catalogo = './modulos/cartas/catalogo.json';
const base = [portada, './estilo.css', './modulos/cartas/vista.js', './modulos/cartas/diario.js',
  './modulos/cartas/carrusel.js', './manifest.webmanifest', './assets/icono-180.png', './assets/icono-192.png', './assets/icono-512.png',
  './modulos/datos.js', './modulos/inicio/datos.js', './modulos/inicio/contenido.js', './modulos/inicio/vista.js',
  './modulos/cabecera.js', './modulos/navegacion.js', './assets/logo-nieves-app.webp', './assets/cartas/reverso.webp', './assets/outfit/latin.woff2', catalogo];

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(version);
  await cache.addAll(base.map(url => new Request(new URL(url, self.location), { cache: 'reload' })));
  const cartas = await (await cache.match(catalogo)).json();
  for (let i = 0; i < cartas.length; i += 6) {
    const lote = cartas.slice(i, i + 6);
    await cache.addAll(lote.map(carta => new Request(new URL(carta.ilustracion, self.location), { cache: 'reload' })));
  }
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
    const navegacion = event.request.mode === 'navigate';
    const respuesta = await cache.match(navegacion ? portada : event.request);
    if (!respuesta || (navegacion && respuesta.redirected)) return fetch(event.request);
    return respuesta;
  })());
});
