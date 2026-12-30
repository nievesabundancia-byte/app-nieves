import { usuaria } from '../cuenta.js';
import { areas, dias, practicaGeneral, meditaciones } from './contenido.js';
import { actualizarInicio, leerDeseo, guardarDeseo, leerCamino, iniciarCamino, completarDia } from './datos.js';
import { seccionActiva } from '../navegacion.js';
import { duracion } from '../contenido/vista-reto.js';
import { abrirReproductor, reproductorAbierto } from '../contenido/reproductor.js';

const porId = id => document.getElementById(id);
const bienvenida = porId('bienvenida-inicio');
const formulario = porId('formulario-deseo');
const resumen = porId('resumen-inicio');
const camino = porId('camino-inicio');
const opciones = porId('opciones-deseo');
const elegirArea = porId('elegir-area');
const escribir = porId('escribir-deseo');
const campo = porId('texto-deseo');
const aviso = porId('aviso-inicio');
let deseo, progreso, area, guardando = false;
let audiosPublicados = [], consultando = false;

// Los accesos de Inicio son los mismos con y sin deseo guardado.
for (const enlace of resumen.querySelectorAll('a.carta-inicio')) bienvenida.append(enlace.cloneNode(true));

export async function editarDeseo() {
  await listo;
  if (seccionActiva() === 'inicio' && formulario.hidden) abrirFormulario(!!deseo);
}

function mostrar(panel, foco) {
  for (const vista of [bienvenida, formulario, resumen, camino]) vista.hidden = vista !== panel;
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

let revision=0;
function abrirFormulario(editar = false) {
  revision++;
  area = deseo?.area;
  campo.value = deseo?.texto ?? '';
  campo.setCustomValidity('');
  mostrar(formulario);
  mostrarPaso(editar ? 2 : 1);
}

function mostrarPaso(paso) {
  for (const boton of opciones.children) {
    boton.setAttribute('aria-pressed', String(boton.dataset.area === area));
  }
  elegirArea.hidden = paso === 2;
  escribir.hidden = paso === 1;
  porId('paso-deseo').textContent = 'Paso ' + paso + ' de 2';
  porId('barra-progreso-deseo').value = paso;
  if (paso === 2) porId('area-elegida').textContent = areas[area].nombre;
  const titulo = porId(paso === 1 ? 'titulo-area' : 'titulo-texto-deseo');
  titulo.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

for (const [id, contenido] of Object.entries(areas)) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.dataset.area = id;
  boton.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${contenido.icono}"/></svg>
    <span>${contenido.nombre}</span>`;
  boton.addEventListener('click', () => {
    area = id;
    mostrarPaso(2);
  });
  opciones.append(boton);
}

porId('aprender').addEventListener('click', () => abrirFormulario());
porId('editar-deseo').addEventListener('click', () => abrirFormulario(true));
porId('cambiar-area').addEventListener('click', () => mostrarPaso(1));
porId('atras-deseo').addEventListener('click', () => {
  if (!escribir.hidden) mostrarPaso(1);
  else mostrar(panelPrincipal(), deseo ? porId('editar-deseo') : porId('aprender'));
});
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
    const primerDeseo = !deseo;
    deseo = await guardarDeseo(area, texto);
    actualizarResumen(primerDeseo);
    consultarAudios(primerDeseo);
    mostrar(resumen, porId(primerDeseo ? 'titulo-camino' : 'titulo-deseo'));
  });
});

async function guardar(operacion) {
  if (guardando) return;
  revision++;
  guardando = true;
  try {
    await operacion();
  } catch (error) {
    avisar(usuaria ? error.message : 'No se pudo guardar en este dispositivo. Inténtalo de nuevo.');
  } finally {
    guardando = false;
  }
}

function actualizarResumen(presentarCamino = false) {
  const contenido = areas[deseo.area];
  porId('mi-area').textContent = contenido.nombre;
  porId('mi-deseo').textContent = deseo.texto;
  const asociado = audiosPublicados.find(item => item.areas?.includes(deseo.area));
  const tituloPractica = asociado?.titulo || contenido.tituloPractica || 'Un pequeño paso para hoy';
  porId('titulo-practica').textContent = tituloPractica;
  porId('duracion-practica').textContent = asociado ? duracion(asociado.duracion) : contenido.duracion || '2 min aprox.';
  porId('mi-practica').textContent = asociado?.descripcion || contenido.practica || practicaGeneral;
  porId('decreto-inicio').hidden = !contenido.decreto;
  porId('mi-decreto').textContent = contenido.decreto || '';
  const foto = porId('foto-practica');
  const imagen = asociado?.portada || contenido.foto;
  foto.hidden = !imagen;
  foto.alt = asociado ? '' : 'Nieves García Porcel';
  if (imagen) foto.src = imagen;
  else foto.removeAttribute('src');
  mostrarAudios({
    id: asociado?.id,
    fuente: asociado?.audio || contenido.audio,
    titulo: tituloPractica,
    descripcion: asociado?.descripcion || contenido.practica || practicaGeneral,
    practica: asociado?.practica
  });
  const entrenamientos = porId('entrenamientos-inicio');
  entrenamientos.replaceChildren();
  for (const { titulo, url } of contenido.entrenamientos ?? []) {
    const item = document.createElement('li');
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.textContent = titulo;
    item.append(enlace);
    entrenamientos.append(item);
  }
  entrenamientos.hidden = !entrenamientos.childElementCount;
  const acabado = progreso?.completados >= dias.length;
  porId('titulo-camino').textContent = acabado ? 'Has completado tu camino' : 'Tu camino de 10 días';
  const textoCamino = porId('deseo-camino');
  textoCamino.textContent = deseo.texto;
  textoCamino.hidden = !presentarCamino;
  porId('progreso-inicio').hidden = presentarCamino && !progreso;
  porId('progreso-inicio').textContent = progreso
    ? (acabado ? dias.length + ' días completados.' : 'Siguiente paso · Día ' + (progreso.completados + 1) + ' de ' + dias.length)
    : '10 días de acompañamiento para trabajar tu deseo.';
  porId('abrir-camino').textContent = progreso ? 'Continúa tu camino' : 'Empieza tu camino';
  porId('abrir-camino').hidden = acabado;
}

function botonEscuchar(datos) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'accion';
  boton.textContent = 'Escuchar';
  boton.addEventListener('click', () => abrirReproductor(datos));
  return boton;
}

function mostrarAudios(practicaActual) {
  const controles = porId('controles-practica');
  controles.replaceChildren();
  if (practicaActual.fuente) controles.append(botonEscuchar(practicaActual));
  const lista = porId('lista-meditaciones');
  lista.replaceChildren();
  const destacadas = audiosPublicados
    .filter(audio => /meditaci[oó]n/i.test(audio.practica || ''))
    .map(audio => ({ ...audio, duracion: duracion(audio.duracion) }));
  for (const { id, titulo, descripcion, practica, duracion, audio: fuente } of [...meditaciones, ...destacadas]) {
    if (!fuente) continue;
    const tarjeta = document.createElement('article');
    tarjeta.className = 'panel-inicio';
    const encabezado = document.createElement('h3');
    encabezado.textContent = titulo;
    tarjeta.append(encabezado);
    if (duracion) {
      const texto = document.createElement('p');
      texto.className = 'duracion';
      texto.textContent = duracion;
      tarjeta.append(texto);
    }
    tarjeta.append(botonEscuchar({ id, titulo, descripcion, practica, fuente }));
    lista.append(tarjeta);
  }
  porId('meditaciones-inicio').hidden = !lista.childElementCount;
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
  if (seccionActiva() === 'inicio') {
    consultarAudios();
    if(usuaria) refrescar();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') consultarAudios();
});

async function consultarAudios(presentarCamino = false) {
  if (seccionActiva() !== 'inicio' || consultando) return;
  consultando = true;
  try {
    const respuesta = await fetch('/api/contenido/catalogo');
    if (!respuesta.ok) return;
    const datos = await respuesta.json();
    if (!Array.isArray(datos)) return;
    audiosPublicados = datos.filter(item => item.tipo === 'audio' && item.acceso === 'gratis' && item.audio);
    const practica = porId('practica-bienvenida');
    const audio = audiosPublicados[0];
    practica.hidden = !audio;
    practica.querySelector('button')?.remove();
    if (audio) {
      practica.querySelector('h3').textContent = audio.titulo;
      practica.querySelector('p').textContent = duracion(audio.duracion);
      practica.append(botonEscuchar({ ...audio, fuente: audio.audio }));
    }
    if (!resumen.hidden && seccionActiva() === 'inicio' && !reproductorAbierto()) actualizarResumen(presentarCamino);
  } catch {
    // Conserva las prácticas incluidas en la app si el catálogo no está disponible.
  } finally {
    consultando = false;
  }
}

async function refrescar() {
  await listo;
  const turno=++revision;
  const vigente=()=>turno===revision && seccionActiva()==='inicio' && formulario.hidden && camino.hidden && !guardando;
  if(!vigente())return;
  try {
    const datos=await actualizarInicio(vigente);
    if(!datos || !vigente())return;
    [deseo,progreso]=datos;
    if(deseo) actualizarResumen();
    mostrar(panelPrincipal());
  } catch {
    if(vigente())avisar('No se pudo actualizar Inicio. Comprueba tu conexión.');
  }
}
async function iniciar() {
  try {
    [deseo, progreso] = await Promise.all([leerDeseo(), leerCamino()]);
    if (deseo && areas[deseo.area]) actualizarResumen();
    else deseo = undefined;
    mostrar(panelPrincipal());
    consultarAudios();
  } catch {
    mostrar(bienvenida);
    if (seccionActiva() === 'inicio') avisar('No se pudieron leer tus datos. Vuelve a abrir Inicio para reintentar.');
  }
}
const listo = iniciar();
