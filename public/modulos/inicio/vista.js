import { areas, dias } from './contenido.js';
import { leerDeseo, guardarDeseo, leerCamino, iniciarCamino, completarDia } from './datos.js';
import { seccionActiva } from '../navegacion.js';

const porId = id => document.getElementById(id);
const bienvenida = porId('bienvenida-inicio');
const formulario = porId('formulario-deseo');
const resumen = porId('resumen-inicio');
const camino = porId('camino-inicio');
const opciones = porId('opciones-deseo');
const escribir = porId('escribir-deseo');
const campo = porId('texto-deseo');
const audio = porId('audio-practica');
const aviso = porId('aviso-inicio');
let deseo, progreso, area, guardando = false;

function mostrar(panel, foco) {
  for (const vista of [bienvenida, formulario, resumen, camino]) vista.hidden = vista !== panel;
  if (panel !== resumen) audio.pause();
  aviso.hidden = true;
  if (foco && seccionActiva() === 'inicio') {
    foco.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function avisar(mensaje) {
  aviso.textContent = mensaje;
  aviso.hidden = false;
  aviso.scrollIntoView({ block: 'nearest' });
}

function panelPrincipal() {
  return deseo ? resumen : bienvenida;
}

function abrirFormulario(editar = false) {
  area = deseo?.area;
  campo.value = deseo?.texto ?? '';
  campo.setCustomValidity('');
  escribir.hidden = true;
  porId('elegir-area').hidden = false;
  mostrar(formulario, opciones.firstElementChild);
  if (editar) pasarADeseo(area);
}

function pasarADeseo(id) {
  area = id;
  porId('area-elegida').textContent = areas[id].nombre;
  porId('elegir-area').hidden = true;
  escribir.hidden = false;
  campo.focus();
}

for (const [id, contenido] of Object.entries(areas)) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.textContent = contenido.nombre;
  boton.addEventListener('click', () => pasarADeseo(id));
  opciones.append(boton);
}

porId('aprender').addEventListener('click', () => abrirFormulario());
porId('editar-deseo').addEventListener('click', () => abrirFormulario(true));
porId('cambiar-area').addEventListener('click', () => {
  escribir.hidden = true;
  porId('elegir-area').hidden = false;
  opciones.firstElementChild.focus();
});
porId('cancelar-deseo').addEventListener('click', () => mostrar(panelPrincipal(), deseo ? porId('titulo-deseo') : porId('aprender')));
campo.addEventListener('input', () => campo.setCustomValidity(''));

formulario.addEventListener('submit', evento => {
  evento.preventDefault();
  if (!area || escribir.hidden) return;
  const texto = campo.value.trim();
  if (!texto) {
    campo.setCustomValidity('Escribe tu deseo antes de guardarlo.');
    campo.reportValidity();
    return;
  }
  guardar(async () => {
    deseo = await guardarDeseo(area, texto);
    actualizarResumen();
    mostrar(resumen, porId('titulo-deseo'));
  });
});

async function guardar(operacion) {
  if (guardando) return;
  guardando = true;
  try {
    await operacion();
  } catch {
    avisar('No se pudo guardar en este dispositivo. Inténtalo de nuevo.');
  } finally {
    guardando = false;
  }
}

function actualizarResumen() {
  const contenido = areas[deseo.area];
  porId('mi-area').textContent = contenido.nombre;
  porId('mi-deseo').textContent = deseo.texto;
  porId('mi-practica').textContent = contenido.practica || 'La práctica para esta área estará disponible próximamente.';
  porId('mi-decreto').textContent = contenido.decreto || 'El decreto para esta área estará disponible próximamente.';
  const fuente = contenido.audio || null;
  if (audio.getAttribute('src') !== fuente) {
    audio.pause();
    if (fuente) audio.setAttribute('src', fuente);
    else audio.removeAttribute('src');
    audio.load();
  }
  audio.hidden = !fuente;
  const acabado = progreso?.completados >= dias.length;
  porId('titulo-camino').textContent = acabado ? 'Has completado tu camino' : progreso ? 'Continúa tu camino' : 'Empieza tu camino';
  porId('progreso-inicio').textContent = progreso
    ? `${progreso.completados} de ${dias.length} días completados.`
    : '10 días de acompañamiento para trabajar tu deseo.';
  porId('abrir-camino').textContent = progreso ? 'Retomar recorrido' : 'Empezar';
  porId('abrir-camino').hidden = acabado;
}

function mostrarDia() {
  const indice = progreso.completados;
  const actividad = dias[indice];
  if (!actividad) {
    mostrar(resumen, porId('titulo-camino'));
    return;
  }
  const titulo = porId('titulo-dia');
  titulo.textContent = `Día ${indice + 1} de ${dias.length} · ${actividad.titulo}`;
  porId('paso-dia').textContent = actividad.paso;
  porId('practica-dia').textContent = actividad.practica;
  mostrar(camino, titulo);
}

porId('abrir-camino').addEventListener('click', () => guardar(async () => {
  progreso = await iniciarCamino();
  actualizarResumen();
  mostrarDia();
}));
porId('completar-dia').addEventListener('click', () => guardar(async () => {
  if (progreso.completados >= dias.length) return;
  progreso = await completarDia(progreso.completados);
  actualizarResumen();
  mostrarDia();
}));
porId('cerrar-camino').addEventListener('click', () => mostrar(resumen, porId('abrir-camino')));
porId('contenido').addEventListener('cambioseccion', () => {
  if (seccionActiva() !== 'inicio') audio.pause();
});

async function iniciar() {
  try {
    [deseo, progreso] = await Promise.all([leerDeseo(), leerCamino()]);
    if (deseo && areas[deseo.area]) actualizarResumen();
    else deseo = undefined;
    mostrar(panelPrincipal());
  } catch {
    mostrar(bienvenida);
    if (seccionActiva() === 'inicio') avisar('No se pudieron leer los datos guardados en este dispositivo.');
  }
}
iniciar();
