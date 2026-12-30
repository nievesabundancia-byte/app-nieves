import { usuaria } from '../cuenta.js';
import { seccionActiva, vistaInmersiva } from '../navegacion.js';
import { crearCarrusel } from './carrusel.js';
import { cartaDiaria, fechaLocal, hastaMedianoche } from './diario.js';

const porId = id => document.getElementById(id);
const mazo = porId('mazo');
const elegida = porId('elegida');
const giro = elegida.querySelector('.giro');
const estado = porId('estado');
const reintentar = porId('reintentar');
const controles = porId('controles');
const acciones = porId('acciones-carta');
const escuchar = porId('escuchar');
const hayVoz = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
escuchar.disabled = !hayVoz;
if (!hayVoz) escuchar.setAttribute('aria-label', 'Lectura en voz alta no disponible');
const pregunta = porId('pregunta');
const preguntaOriginal = pregunta.textContent;
const pocoMovimiento = matchMedia('(prefers-reduced-motion: reduce)');
const prueba = !usuaria && new URLSearchParams(location.search).get('prueba') === '1';
const canal = !prueba && 'BroadcastChannel' in window ? new BroadcastChannel('bendiciones') : null;
const carrusel = crearCarrusel(mazo, elegir, pocoMovimiento);
porId('anterior').addEventListener('click', () => carrusel.pasar(-1));
porId('siguiente').addEventListener('click', () => carrusel.pasar(1));
let catalogo, cartaActual, dia, temporizador, revision = 0, ocupada = false;

if (usuaria) porId('regla').textContent = 'Tu carta se guarda en tu cuenta. A medianoche podrás elegir otra.';
if (prueba) {
  porId('titulo-guia').textContent = 'Modo de prueba';
  porId('regla').textContent = 'Puedes elegir tantas veces como quieras. Tu carta del día se guarda por separado.';
}

function cerrarCarta(enfocar = false) {
  detenerLectura();
  cancelarAnimaciones();
  if (dia !== fechaLocal()) return sincronizar();
  mostrarLectura(false);
  mazo.classList.remove('pausado');
  estado.textContent = prueba ? 'Modo de prueba' : 'Ya tienes carta para hoy. Toca el centro para volver a verla.';
  if (enfocar) carrusel.enfocar();
}

porId('volver').addEventListener('click', () => cerrarCarta(true));
porId('volver-mazo').addEventListener('click', () => cerrarCarta(true));
document.addEventListener('keydown', evento => {
  if (evento.key === 'Escape' && !elegida.hidden && !document.querySelector('dialog[open]')) cerrarCarta(true);
});
porId('contenido').addEventListener('cambioseccion', () => {
  if (seccionActiva() === 'cartas') sincronizar();
  else if (!elegida.hidden) cerrarCarta();
});

function mostrarLectura(visible) {
  porId('aviso').textContent = '';
  vistaInmersiva(visible);
  pregunta.textContent = visible ? 'Tu carta' : preguntaOriginal;
  porId('invitacion').hidden = visible;
  porId('fecha').hidden = !visible;
  mazo.hidden = visible;
  controles.hidden = visible || catalogo.length < 2;
  elegida.hidden = !visible;
  acciones.hidden = !visible;
}

function repartir() {
  const baraja = [...catalogo];
  for (let i = baraja.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [baraja[i], baraja[j]] = [baraja[j], baraja[i]];
  }
  mostrarLectura(false);
  mazo.classList.remove('pausado');
  carrusel.repartir(baraja);
  estado.textContent = prueba ? 'Modo de prueba' : 'Mazo preparado';
}

porId('barajar').addEventListener('click', () => {
  if (ocupada || mazo.hidden) return;
  if (dia !== fechaLocal()) return sincronizar();
  repartir();
  estado.textContent = 'Mazo mezclado';
  if (!pocoMovimiento.matches) {
    mazo.animate([{ opacity: .4, scale: '.94' }, { opacity: 1, scale: '1' }], 350);
  }
});

let lectura;
function actualizarAudio(estado) {
  escuchar.setAttribute('aria-label', estado);
  porId('simbolo').setAttribute('d', estado === 'Pausar mensaje'
    ? 'M5 4h5v16H5zM14 4h5v16h-5z' : 'M7 4v16l13-8z');
}

function finLectura() {
  lectura = null;
  actualizarAudio('Reproducir mensaje');
}

function detenerLectura() {
  if (!lectura) return;
  finLectura();
  speechSynthesis.cancel();
  if (speechSynthesis.paused) speechSynthesis.resume();
}

escuchar.addEventListener('click', () => {
  if (!hayVoz || !cartaActual || elegida.hidden) return;
  if (lectura) {
    lectura.pausada = !lectura.pausada;
    actualizarAudio(lectura.pausada ? 'Reanudar mensaje' : 'Pausar mensaje');
    if (lectura.pausada) speechSynthesis.pause();
    else speechSynthesis.resume();
    return;
  }
  const voz = new SpeechSynthesisUtterance(cartaActual.mensaje);
  voz.lang = 'es-ES';
  voz.rate = .94;
  lectura = { voz, pausada: false };
  voz.onend = () => {
    if (lectura?.voz === voz) finLectura();
  };
  voz.onerror = () => {
    if (lectura?.voz !== voz) return;
    finLectura();
    avisar('No se pudo reproducir el mensaje.');
  };
  actualizarAudio('Pausar mensaje');
  speechSynthesis.speak(voz);
});
window.addEventListener('pagehide', detenerLectura);

let aviso;
function avisar(texto) {
  porId('aviso').textContent = texto;
  clearTimeout(aviso);
  aviso = setTimeout(() => { porId('aviso').textContent = ''; }, 3200);
}

porId('ayuda').addEventListener('click', () => porId('guia').showModal());
porId('compartir-mazo').addEventListener('click', () => compartir());
porId('compartir').addEventListener('click', () => compartir(cartaActual));

async function compartir(carta) {
  const url = new URL(prueba ? './?prueba=1' : './', location.href).href;
  const datos = carta
    ? { title: carta.titulo, text: carta.titulo + ' · ' + carta.mensaje, url }
    : { title: document.title, url };
  const texto = carta ? datos.text + ' ' + url : url;
  try {
    if (navigator.share) {
      await navigator.share(datos);
      return;
    }
    await navigator.clipboard.writeText(texto);
    avisar(carta ? 'Mensaje y enlace copiados' : 'Enlace de la app copiado');
  } catch (error) {
    if (error.name === 'AbortError') return;
    const dialogo = porId('enlace');
    const campo = dialogo.querySelector('input');
    porId('titulo-enlace').textContent = carta ? 'Compartir esta carta' : 'Compartir la app';
    campo.setAttribute('aria-label', carta ? 'Mensaje y enlace de la app' : 'Enlace a la app');
    campo.value = texto;
    dialogo.showModal();
    campo.select();
  }
}

function cancelarAnimaciones() {
  for (const animacion of elegida.getAnimations({ subtree: true })) animacion.cancel();
}

// Mantén la elección diaria de quienes probaron el catálogo anterior.
const equivalencias = new Map([
  ['prueba-alba', 'geo-01'],
  ['prueba-marea', 'geo-02'],
  ['prueba-semilla', 'geo-03']
]);

function revelar(guardada, origen) {
  const nuevaId = equivalencias.get(guardada.id);
  const carta = nuevaId ? catalogo.find(c => c.id === nuevaId) : guardada;
  cartaActual = carta;
  mostrarLectura(true);
  porId('titulo').textContent = carta.titulo;
  porId('mensaje').textContent = carta.mensaje;
  const imagen = porId('ilustracion');
  imagen.width = carta.ancho;
  imagen.height = carta.alto;
  elegida.style.setProperty('--proporcion', carta.ancho / carta.alto);
  imagen.src = carta.ilustracion;
  estado.textContent = '';
  if (!origen) return;
  elegida.focus({ preventScroll: true });
  if (pocoMovimiento.matches) {
    elegida.animate([{ opacity: .6 }, { opacity: 1 }], 150);
    return;
  }
  const destino = giro.getBoundingClientRect();
  const dx = origen.x + origen.width / 2 - destino.x - destino.width / 2;
  const dy = origen.y + origen.height / 2 - destino.y - destino.height / 2;
  const inicio = 'translate(' + dx + 'px,' + dy + 'px) scale(' +
    origen.width / destino.width + ',' + origen.height / destino.height + ')';
  giro.animate([
    { transform: inicio + ' rotateY(-180deg)' },
    { transform: 'translate(0, 0) scale(1, 1) rotateY(0)' }
  ], { duration: 560, easing: 'cubic-bezier(.36, 0, .64, 1)' });
}

function fallo() {
  detenerLectura();
  cartaActual = null;
  vistaInmersiva(false);
  mazo.hidden = true;
  controles.hidden = true;
  acciones.hidden = true;
  elegida.hidden = true;
  estado.textContent = 'No se pudo abrir o guardar tu carta en este dispositivo.';
  reintentar.hidden = false;
}

async function elegir(boton, carta) {
  if (ocupada || mazo.hidden || !boton.isConnected) return;
  if (dia !== fechaLocal()) return sincronizar();
  ocupada = true;
  const turno = ++revision;
  mazo.classList.add('pausado');
  const origen = boton.getBoundingClientRect().toJSON();
  try {
    const [guardada] = await Promise.all([
      prueba ? carta : cartaDiaria(dia, carta, catalogo),
      pocoMovimiento.matches ? null : new Promise(resolve => setTimeout(resolve, 270))
    ]);
    if (turno !== revision) return;
    if (dia !== fechaLocal()) return sincronizar();
    if (seccionActiva() === 'cartas') revelar(guardada, origen);
    else mazo.classList.remove('pausado');
    canal?.postMessage(dia);
  } catch {
    if (turno === revision) fallo();
  } finally {
    if (turno === revision) ocupada = false;
  }
}

async function sincronizar() {
  const hoy = fechaLocal();
  clearTimeout(temporizador);
  temporizador = setTimeout(sincronizar, hastaMedianoche());
  if (ocupada && hoy === dia) return;
  const turno = ++revision;
  const cambio = hoy !== dia;
  dia = hoy;
  if (cambio) {
    detenerLectura();
    cancelarAnimaciones();
    controles.hidden = true;
    acciones.hidden = true;
    cartaActual = null;
    ocupada = false;
    mazo.hidden = true;
    elegida.hidden = true;
  }
  const fecha = porId('fecha');
  fecha.dateTime = dia;
  fecha.textContent = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' }).format(new Date());
  reintentar.hidden = true;
  try {
    if (!catalogo) {
      const respuesta = await fetch('./modulos/cartas/catalogo.json');
      if (!respuesta.ok) throw new Error('Catálogo no disponible');
      catalogo = await respuesta.json();
    }
    if (prueba) {
      if (turno === revision && (cambio || mazo.hidden && elegida.hidden)) repartir();
      return;
    }
    const guardada = await cartaDiaria(hoy, null, catalogo);
    if (turno !== revision) return;
    if (hoy !== fechaLocal()) return sincronizar();
    if (guardada) {
      // Prepara también el mazo al restaurar la sesión. Volver no borra la elección.
      if (!cartaActual) {
        if (mazo.hidden) repartir();
        if (seccionActiva() === 'cartas') revelar(guardada);
      }
    } else if (cambio || mazo.hidden) repartir();
  } catch {
    if (turno === revision) fallo();
  }
}

reintentar.addEventListener('click', sincronizar);
window.addEventListener('pageshow', sincronizar);
window.addEventListener('focus', sincronizar);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) detenerLectura();
  else sincronizar();
});
if (canal) canal.onmessage = sincronizar;
sincronizar();
if (!document.documentElement.hasAttribute('data-pruebas') && window.isSecureContext && 'serviceWorker' in navigator) {
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  }
  navigator.serviceWorker.register('./sw.js').catch(console.error);
}
