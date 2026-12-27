import { configurarCabecera } from './cabecera.js';

const contenido = document.getElementById('contenido');
const secciones = [...contenido.querySelectorAll('[data-seccion]')];
const menu = document.getElementById('menu-principal');
const enlaces = menu.querySelectorAll('a');
const desplazamientos = new Map();
let activa;

// Las rutas directas y el modo de prueba de las cartas conservan su destino.
if (!location.hash && new URLSearchParams(location.search).get('prueba') !== '1') {
  history.replaceState(null, '', '#perfil');
}

export function navegar(id, reemplazar = false) {
  if (id === activa || !secciones.some(seccion => seccion.id === id)) return;
  if (reemplazar) history.replaceState(null, '', '#' + id);
  else history.pushState(null, '', '#' + id);
  mostrarSeccion(true);
}

export function seccionActiva() {
  return activa;
}

export function vistaInmersiva(visible) {
  document.body.classList.toggle('lectura', visible);
  configurarCabecera(visible);
  menu.hidden = visible;
  if (visible) window.scrollTo(0, 0);
}

function mostrarSeccion(enfocar = false) {
  const destino = secciones.find(seccion => '#' + seccion.id === location.hash)
    ?? document.getElementById('cartas');
  if (activa === destino.id) return;
  if (activa) desplazamientos.set(activa, window.scrollY);
  activa = destino.id;
  for (const seccion of secciones) seccion.hidden = seccion !== destino;
  for (const enlace of enlaces) {
    if (enlace.hash === '#' + activa) enlace.setAttribute('aria-current', 'page');
    else enlace.removeAttribute('aria-current');
  }
  vistaInmersiva(false);
  contenido.dispatchEvent(new Event('cambioseccion'));
  window.scrollTo(0, activa === 'perfil' ? 0 : desplazamientos.get(activa) ?? 0);
  if (enfocar) {
    const titulo = destino.querySelector('h1');
    titulo.tabIndex = -1;
    titulo.focus({ preventScroll: true });
  }
}

document.addEventListener('click', evento => {
  const enlace = evento.target.closest('#cabecera a, #menu-principal a, a[data-navegar]');
  if (!enlace || evento.defaultPrevented || evento.button !== 0 ||
      evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
  evento.preventDefault();
  if (enlace.hash === '#' + activa) return;
  // Conserva la consulta del modo de prueba y permite Atrás y Adelante.
  navegar(enlace.hash.slice(1));
});
window.addEventListener('hashchange', () => mostrarSeccion(true));
history.scrollRestoration = 'manual';
mostrarSeccion();
