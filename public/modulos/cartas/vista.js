import { crearCarrusel } from './carrusel.js';
import { cartaDiaria, fechaLocal, hastaMedianoche } from './diario.js';

const porId = id => document.getElementById(id);
const mazo = porId('mazo');
const elegida = porId('elegida');
const giro = elegida.querySelector('.giro');
const estado = porId('estado');
const reintentar = porId('reintentar');
const controles = porId('controles');
const escuchar = porId('escuchar');
const pregunta = porId('pregunta');
const preguntaOriginal = pregunta.textContent;
const pocoMovimiento = matchMedia('(prefers-reduced-motion: reduce)');
const prueba = new URLSearchParams(location.search).get('prueba') === '1';
const canal = !prueba && 'BroadcastChannel' in window ? new BroadcastChannel('bendiciones') : null;
const carrusel = crearCarrusel(mazo, elegir, pocoMovimiento);
porId('anterior').addEventListener('click', () => carrusel.pasar(-1));
porId('siguiente').addEventListener('click', () => carrusel.pasar(1));
let catalogo, dia, temporizador, revision = 0, ocupada = false;

if (prueba) {
  porId('titulo-guia').textContent = 'Modo de prueba';
  porId('regla').textContent = 'Puedes elegir tantas veces como quieras. Tu carta del día se guarda por separado.';
  porId('otra').addEventListener('click', evento => {
    detenerLectura();
    cancelarAnimaciones();
    mostrarLectura(false);
    mazo.classList.remove('pausado');
    estado.textContent = 'Modo de prueba';
    if (evento.detail === 0) carrusel.enfocar();
  });
}

function mostrarLectura(visible) {
  const titulo = prueba ? 'Tu carta' : 'Tu carta de hoy';
  pregunta.textContent = visible ? titulo : preguntaOriginal;
  porId('otra').hidden = !prueba || !visible;
  porId('invitacion').hidden = visible;
  porId('fecha').hidden = !visible;
  mazo.hidden = visible;
  controles.hidden = visible || catalogo.length < 2;
  elegida.hidden = !visible;
  escuchar.hidden = !visible || !('speechSynthesis' in window);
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
function finLectura() {
  lectura = null;
  escuchar.querySelector('span').textContent = 'Escuchar mensaje';
  porId('simbolo').setAttribute('d', 'M6 4v16l14-8z');
}

function detenerLectura() {
  if (!lectura) return;
  finLectura();
  speechSynthesis.cancel();
}

escuchar.addEventListener('click', () => {
  if (lectura) return detenerLectura();
  const voz = new SpeechSynthesisUtterance(porId('titulo').textContent + '. ' + porId('mensaje').textContent);
  voz.lang = 'es-ES';
  voz.rate = .94;
  lectura = voz;
  voz.onend = () => {
    if (lectura === voz) finLectura();
  };
  voz.onerror = () => {
    if (lectura !== voz) return;
    finLectura();
    avisar('No se pudo reproducir el mensaje.');
  };
  escuchar.querySelector('span').textContent = 'Detener lectura';
  porId('simbolo').setAttribute('d', 'M5 5h14v14H5z');
  speechSynthesis.speak(voz);
});

let aviso;
function avisar(texto) {
  porId('aviso').textContent = texto;
  clearTimeout(aviso);
  aviso = setTimeout(() => { porId('aviso').textContent = ''; }, 3200);
}

porId('ayuda').addEventListener('click', () => porId('guia').showModal());
porId('compartir').addEventListener('click', async () => {
  const url = new URL(prueba ? './?prueba=1' : './', location.href).href;
  try {
    if (navigator.share) {
      await navigator.share({ title: document.title, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    avisar('Enlace de la app copiado');
  } catch (error) {
    if (error.name === 'AbortError') return;
    const dialogo = porId('enlace');
    const campo = dialogo.querySelector('input');
    campo.value = url;
    dialogo.showModal();
    campo.select();
  }
});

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
  mostrarLectura(true);
  porId('titulo').textContent = carta.titulo;
  porId('mensaje').textContent = carta.mensaje;
  const imagen = porId('ilustracion');
  imagen.width = carta.ancho;
  imagen.height = carta.alto;
  giro.style.setProperty('--proporcion', carta.ancho / carta.alto);
  imagen.src = carta.ilustracion;
  estado.textContent = prueba ? 'Modo de prueba' : 'Mañana podrás elegir otra carta.';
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
  porId('mensaje').animate([{ opacity: 0 }, { opacity: 1 }],
    { delay: 390, duration: 220, fill: 'backwards' });
}

function fallo() {
  porId('otra').hidden = true;
  mazo.hidden = true;
  controles.hidden = true;
  escuchar.hidden = true;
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
      prueba ? carta : cartaDiaria(dia, carta),
      pocoMovimiento.matches ? null : new Promise(resolve => setTimeout(resolve, 270))
    ]);
    if (turno !== revision) return;
    if (dia !== fechaLocal()) return sincronizar();
    revelar(guardada, guardada.id === carta.id ? origen : null);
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
    escuchar.hidden = true;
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
    const guardada = await cartaDiaria(hoy);
    if (turno !== revision) return;
    if (hoy !== fechaLocal()) return sincronizar();
    if (guardada) revelar(guardada);
    else if (cambio || mazo.hidden) repartir();
  } catch {
    if (turno === revision) fallo();
  }
}

reintentar.addEventListener('click', sincronizar);
window.addEventListener('pageshow', sincronizar);
window.addEventListener('focus', sincronizar);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) sincronizar();
});
if (canal) canal.onmessage = sincronizar;
sincronizar();
if (window.isSecureContext && 'serviceWorker' in navigator) {
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  }
  navigator.serviceWorker.register('./sw.js').catch(console.error);
}
