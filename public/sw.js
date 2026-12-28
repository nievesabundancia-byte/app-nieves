const prefijo = 'manifiesta-' + self.registration.scope + '-';
const revision = '58';
const version = prefijo + revision;
// Pages redirige index.html a la raíz. Una navegación no admite la respuesta redirigida en caché.
const portada = './';
const catalogo = './modulos/cartas/catalogo.json';
const base = [portada, './modulos/perfil/vista.js', './modulos/vision/vision.css', './modulos/vision/vista.js',
  './modulos/vision/ritual.js', './modulos/vision/casillas.js', './modulos/vision/historial.js',
  './modulos/vision/formatos.js', './modulos/vision/guia.js',
  './modulos/vision/recorte.js', './modulos/vision/gestos.js', './modulos/vision/composiciones.js',
  './modulos/vision/protagonista.webp', './modulos/vision/equilibrio.webp',
  './modulos/vision/collage.webp', './modulos/vision/esencial.webp',
  './modulos/vision/datos.js', './modulos/vision/lienzo.js', './modulos/avisos/vista.js', './modulos/avisos/avisos.css', './modulos/diario/diario.css', './modulos/diario/vista.js',
  './modulos/diario/datos.js', './modulos/diario/modalidades.js', './estilo.css', './modulos/cartas/vista.js', './modulos/cartas/diario.js',
  './modulos/cartas/carrusel.js', './manifest.webmanifest', './assets/icono-180.png', './assets/icono-192.png', './assets/icono-512.png',
  './modulos/contenido/retos.css', './modulos/contenido/programa.js', './modulos/contenido/actividades.js',
  './modulos/contenido/retos.js', './modulos/contenido/vista-reto.js', './modulos/contenido/reproductor.js', './modulos/contenido/transcripcion.js', './modulos/datos.js', './modulos/inicio/datos.js', './modulos/inicio/contenido.js', './modulos/inicio/vista.js',
  './modulos/cabecera.js', './modulos/navegacion.js', './assets/logo-nieves-app.webp', './assets/logo-geometria.png',
  './assets/programas/manifiesta-tu-mejor-vida.webp',
  './assets/programas/activa-abundancia.webp',
  './assets/programas/alineate-con-la-manifestacion.webp',
  './assets/programas/coherencia-cardiaca.webp',
  './assets/programas/manifiesta-tus-deseos-con-facilidad.webp',
  './assets/nieves-garcia-porcel.webp', './assets/cartas/reverso.webp', './assets/outfit/latin.woff2', catalogo];

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(version);
  // Solicita los archivos de esta versión, pero conserva sus rutas normales en la caché.
  await Promise.all(base.map(async ruta => {
    const url = new URL(ruta, self.location);
    const clave = url.href;
    url.searchParams.set('revision', revision);
    const respuesta = await fetch(url, { cache: 'reload' });
    if (!respuesta.ok || respuesta.redirected) throw new Error('No se pudo guardar ' + ruta);
    await cache.put(clave, respuesta);
  }));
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
  const url = new URL(event.request.url);
  const scope = new URL(self.registration.scope);
  const relativa = url.pathname.slice(scope.pathname.length);
  if (/^(api|contenido)(\/|$)/.test(relativa)) return;
  if (event.request.mode === 'navigate' && relativa && relativa !== 'index.html') return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    const navegacion = event.request.mode === 'navigate';
    const respuesta = await cache.match(navegacion ? portada : event.request);
    if (!respuesta || (navegacion && respuesta.redirected)) return fetch(event.request);
    return respuesta;
  })());
});

self.addEventListener('push', event => {
  const { mensaje, destino, etiqueta } = event.data.json();
  event.waitUntil(self.registration.showNotification('Manifiesta con Nieves', {
    body: mensaje, icon: './assets/icono-192.png', tag: etiqueta, data: destino
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const destino = new URL('./', self.registration.scope);
  destino.hash = event.notification.data;
  event.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window' });
    const abierta = ventanas.find(v => new URL(v.url).pathname === destino.pathname);
    if (!abierta) return self.clients.openWindow(destino.href);
    await abierta.focus();
    abierta.postMessage({ aviso: destino.hash });
  })());
});
