import { configurarCabecera } from './cabecera.js';

const contenido = document.getElementById('contenido');
const secciones = [...contenido.querySelectorAll('[data-seccion]')];
const menu = document.getElementById('menu-principal');
const enlaces = menu.querySelectorAll('a');
const desplazamientos = new Map();
let activa;

// Al plegarse las barras de iOS, el borde fijo puede quedar por encima del visible.
// Corregir solo ese hueco, sin sumar de nuevo el área segura ni seguir el teclado.
const ventana = window.visualViewport;
let ajuste = 0, pendiente = false;
function alinearMenu() {
  if (!ventana || pendiente || !matchMedia('(pointer: coarse)').matches) return;
  pendiente = true;
  requestAnimationFrame(() => {
    pendiente = false;
    const rect = menu.getBoundingClientRect();
    const hueco = Math.round(ventana.height - rect.bottom + ajuste);
    const nuevo = rect.height && !ventana.offsetTop && ventana.scale === 1 && hueco > 1 && hueco <= 100 ? hueco : 0;
    if (nuevo === ajuste) return;
    ajuste = nuevo;
    menu.style.transform = ajuste ? 'translateY(' + ajuste + 'px)' : '';
  });
}
ventana?.addEventListener('resize', alinearMenu);
window.addEventListener('pageshow', alinearMenu);
window.addEventListener('scrollend', alinearMenu);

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
  alinearMenu();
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
