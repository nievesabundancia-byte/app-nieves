import { cartaDiaria, fechaLocal, hastaMedianoche } from './diario.js';

const porId = id => document.getElementById(id);
const mazo = porId('mazo');
const elegida = porId('elegida');
const estado = porId('estado');
const reintentar = porId('reintentar');
const canal = 'BroadcastChannel' in window ? new BroadcastChannel('bendiciones') : null;
let catalogo, dia, temporizador, revision = 0, ocupada = false;

function repartir() {
  const baraja = [...catalogo];
  for (let i = baraja.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [baraja[i], baraja[j]] = [baraja[j], baraja[i]];
  }
  elegida.hidden = true;
  mazo.hidden = false;
  mazo.classList.remove('pausado');
  mazo.replaceChildren();
  for (const [i, carta] of baraja.slice(0, 3).entries()) {
    const boton = document.createElement('button');
    boton.className = 'carta';
    boton.type = 'button';
    boton.dataset.carta = carta.id;
    boton.setAttribute('aria-label', 'Elegir carta ' + (i + 1));
    boton.addEventListener('click', () => elegir(boton, carta));
    mazo.append(boton);
  }
  estado.textContent = 'Toca la carta que te llame.';
}

function revelar(carta, origen) {
  mazo.hidden = true;
  elegida.hidden = false;
  porId('titulo').textContent = carta.titulo;
  porId('mensaje').textContent = carta.mensaje;
  porId('ilustracion').src = carta.ilustracion;
  estado.textContent = 'Tu bendición de hoy. Mañana te espera otra carta.';
  if (!origen) return;
  elegida.focus({ preventScroll: true });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    elegida.animate([{ opacity: .6 }, { opacity: 1 }], 150);
    return;
  }
  const destino = elegida.getBoundingClientRect();
  const dx = origen.x + origen.width / 2 - destino.x - destino.width / 2;
  const dy = origen.y + origen.height / 2 - destino.y - destino.height / 2;
  const inicio = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + origen.angulo + 'deg) scale(' +
    origen.ancho / destino.width + ',' + origen.alto / destino.height + ')';
  elegida.animate([{ transform: inicio }, { transform: 'none' }], { duration: 360, easing: 'ease-out' });
  elegida.querySelector('.giro').animate([
    { transform: 'rotateY(-180deg)' }, { transform: 'rotateY(0)' }
  ], { delay: 330, duration: 510, easing: 'ease-in-out', fill: 'backwards' });
}

function fallo() {
  mazo.hidden = true;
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
  origen.ancho = boton.offsetWidth;
  origen.alto = boton.offsetHeight;
  origen.angulo = parseFloat(getComputedStyle(boton).getPropertyValue('--angulo'));
  try {
    const guardada = await cartaDiaria(dia, carta);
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
    ocupada = false;
    mazo.hidden = true;
    elegida.hidden = true;
  }
  const fecha = porId('fecha');
  fecha.dateTime = dia;
  fecha.textContent = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' }).format(new Date());
  reintentar.hidden = true;
  try {
    if (!catalogo) {
      const respuesta = await fetch('./modulos/cartas/catalogo.json');
      if (!respuesta.ok) throw new Error('Catálogo no disponible');
      catalogo = await respuesta.json();
    }
    const guardada = await cartaDiaria(hoy);
    if (turno !== revision) return;
    if (hoy !== fechaLocal()) return sincronizar();
    if (guardada) revelar(guardada);
    else if (cambio || mazo.hidden || !mazo.childElementCount) repartir();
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
  navigator.serviceWorker.register('./sw.js').catch(console.error);
}
