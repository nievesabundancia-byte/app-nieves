import { areas } from '../modulos/inicio/contenido.js';
import { boton, duracion, nodo, vistaReto } from '../modulos/contenido/vista-reto.js';

const porId = id => document.getElementById(id);
const api = '/api/contenido/admin';
const formReto = porId('form-reto');
const formAudio = porId('form-audio');
const principal = porId('inicio-panel');
const dialogoAudio = porId('dialogo-audio');
const dialogoPrevio = porId('dialogo-previo');
const reproductor = porId('prueba-audio');
let biblioteca = [], reto, audio, vincular, duracionLocal, archivoLocal, ocupado = false;
const pendientes = new WeakMap();

async function pedir(ruta = '', metodo = 'GET', datos) {
  const respuesta = await fetch(api + ruta, {
    method: metodo,
    ...(datos && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })
  });
  const cuerpo = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw new Error([cuerpo.error || 'No se pudo completar la operación.', ...(cuerpo.faltan ?? [])].join('\n'));
  return cuerpo;
}

function archivoURL(clave) {
  return clave ? api + '/archivos/' + clave : '';
}

async function subir(input, tipo, aviso) {
  const file = input.files[0];
  if (!file) return;
  let pendiente = pendientes.get(input);
  if (pendiente?.file !== file) {
    pendiente = { file, id: crypto.randomUUID() };
    pendientes.set(input, pendiente);
  }
  if (pendiente.clave) return pendiente.clave;
  const barra = nodo('progress', '', 'subida');
  barra.max = 100;
  barra.setAttribute('aria-label', 'Subida de ' + tipo);
  aviso.replaceChildren(nodo('span', 'Subiendo ' + tipo + '…'), barra);
  const resultado = await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', api + '/archivos/' + tipo + '/' + pendiente.id);
    xhr.setRequestHeader('Content-Type', file.type || (file.name.toLowerCase().endsWith('.mp3') ? 'audio/mpeg' : 'application/octet-stream'));
    xhr.upload.onprogress = e => { if (e.lengthComputable) barra.value = e.loaded / e.total * 100; };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try { resolve(JSON.parse(xhr.responseText)); } catch { reject(new Error('Respuesta de subida no válida.')); }
      } else reject(new Error(xhr.status < 500 && xhr.responseText.length < 180 ? xhr.responseText : 'No se pudo subir el archivo. Puedes reintentar guardando de nuevo.'));
    };
    xhr.onerror = xhr.onabort = () => reject(new Error('Se interrumpió la subida. Puedes reintentar guardando de nuevo.'));
    xhr.send(file);
  });
  pendiente.clave = resultado.archivo;
  aviso.textContent = 'Archivo subido.';
  return resultado.archivo;
}

async function operar(aviso, tarea) {
  if (ocupado) return;
  ocupado = true;
  const controles = [...document.querySelectorAll('button, input, select, textarea')].filter(el => !el.disabled);
  for (const el of controles) el.disabled = true;
  aviso.textContent = 'Guardando…';
  try {
    await tarea();
  } catch (causa) {
    aviso.textContent = causa.message;
    aviso.scrollIntoView({ block: 'nearest' });
  } finally {
    for (const el of controles) el.disabled = false;
    ocupado = false;
  }
}

function listar() {
  for (const [tipo, destino] of [['audio', 'lista-audios'], ['reto', 'lista-retos']]) {
    const lista = porId(destino);
    lista.replaceChildren();
    for (const item of biblioteca.filter(x => x.tipo === tipo)) {
      const tarjeta = nodo('article', '', 'panel-inicio');
      const acciones = nodo('div', '', 'acciones-panel');
      tarjeta.append(nodo('h3', item.titulo || 'Sin título'),
        nodo('p', [item.estado === 'borrador' ? 'Borrador' : 'Publicado', item.acceso === 'premium' ? 'Premium' : 'Gratuito',
          tipo === 'reto' ? item.dias.length + ' días' : duracion(item.duracion)].filter(Boolean).join(' · ')));
      if (item.estado === 'borrador') acciones.append(boton('Editar borrador', () => tipo === 'reto' ? abrirReto(item) : abrirAudio(item)));
      if (tipo === 'audio' && item.estado === 'publicado') acciones.append(boton('Editar audio', () => abrirAudio(item)));
      if (tipo === 'reto') {
        acciones.append(boton('Previsualizar', () => previsualizar(item)));
        acciones.append(boton('Duplicar reto', () => operar(porId('aviso-panel'), async () => {
          abrirReto(await pedir('/' + item.id + '/duplicar', 'POST'));
          await refrescar();
          porId('aviso-panel').textContent = 'Copia guardada como borrador.';
        })));
      }
      tarjeta.append(acciones);
      lista.append(tarjeta);
    }
    if (!lista.childElementCount) lista.append(nodo('p', tipo === 'reto' ? 'Todavía no hay retos.' : 'Todavía no hay audios.'));
  }
}

async function refrescar() {
  biblioteca = await pedir();
  listar();
}

function abrirAudio(item = {}, indice) {
  formAudio.reset();
  audio = { tipo: 'audio', id: crypto.randomUUID(), acceso: 'gratis', ...item };
  const publicado = audio.estado === 'publicado';
  vincular = indice;
  porId('titulo-editor-audio').textContent = audio.titulo ? 'Editar audio' : 'Nuevo audio';
  for (const nombre of ['titulo', 'descripcion', 'practica', 'tema', 'acceso']) formAudio.elements[nombre].value = audio[nombre] || '';
  for (const input of formAudio.querySelectorAll('[name="areas"]')) input.checked = !!audio.areas?.includes(input.value);
  for (const nombre of ['archivo', 'portada', 'acceso']) formAudio.elements[nombre].disabled = publicado;
  porId('guardar-audio').textContent = publicado ? 'Guardar cambios' : 'Guardar borrador';
  porId('publicar-audio').hidden = publicado;
  porId('publicar-audio').disabled = publicado;
  porId('estado-audio').textContent = publicado ? 'Publicado' : audio.estado === 'borrador' ? 'Borrador' : '';
  porId('aviso-audio').textContent = '';
  reproducirMuestra(archivoURL(audio.archivo), audio.duracion);
  dialogoAudio.showModal();
}

function reproducirMuestra(src, segundos = 0) {
  reproductor.onloadedmetadata = null;
  reproductor.onerror = null;
  reproductor.pause();
  reproductor.hidden = !src;
  if (src) reproductor.src = src;
  else reproductor.removeAttribute('src');
  reproductor.load();
  duracionLocal = segundos;
  porId('duracion-audio').textContent = segundos ? 'Duración del audio · ' + duracion(segundos) : '';
}

formAudio.elements.archivo.addEventListener('change', () => {
  if (archivoLocal) URL.revokeObjectURL(archivoLocal);
  const file = formAudio.elements.archivo.files[0];
  if (!file) return reproducirMuestra(archivoURL(audio.archivo), audio.duracion);
  archivoLocal = URL.createObjectURL(file);
  reproducirMuestra(archivoLocal);
  porId('duracion-audio').textContent = 'Leyendo duración…';
  reproductor.onloadedmetadata = () => {
    duracionLocal = Number.isFinite(reproductor.duration) ? reproductor.duration : 0;
    porId('duracion-audio').textContent = duracionLocal ? 'Duración del audio · ' + duracion(duracionLocal) : 'No se pudo detectar la duración.';
  };
  reproductor.onerror = () => { porId('duracion-audio').textContent = 'El navegador no pudo leer el audio.'; };
});

formAudio.addEventListener('submit', evento => {
  evento.preventDefault();
  const aviso = porId('aviso-audio');
  operar(aviso, async () => {
    const valores = Object.fromEntries([...formAudio.elements].filter(el =>
      ['titulo', 'descripcion', 'practica', 'tema', 'acceso'].includes(el.name)).map(el => [el.name, el.value]));
    valores.areas = [...formAudio.querySelectorAll('[name="areas"]:checked')].map(el => el.value);
    const nueva = { ...audio, ...valores };
    const publicado = audio.estado === 'publicado';
    if (!publicado) {
      nueva.archivo = await subir(formAudio.elements.archivo, 'audio', aviso) || audio.archivo;
      nueva.portada = await subir(formAudio.elements.portada, 'portada', aviso) || audio.portada;
      nueva.duracion = duracionLocal;
    }
    audio = await (audio.revision ? pedir('/' + audio.id, 'PUT', nueva) : pedir('', 'POST', nueva));
    if (!publicado && evento.submitter?.value === 'publicar') audio = await pedir('/' + audio.id + '/publicar', 'POST', { revision: audio.revision });
    await refrescar();
    if (vincular !== undefined) {
      reto.dias[vincular].audio = audio.id;
      pintarDias();
    }
    dialogoAudio.close();
    porId('aviso-panel').textContent = publicado ? 'Cambios guardados.' :
      audio.estado === 'publicado' ? 'Audio publicado.' : 'Audio guardado como borrador.';
  });
});

const diaNuevo = () => ({ titulo: '', texto: '', ejercicio: '', audio: '' });
function abrirReto(item = {}) {
  reto = { tipo: 'reto', id: crypto.randomUUID(), acceso: 'gratis', dias: [], ...structuredClone(item) };
  formReto.reset();
  for (const campo of ['titulo', 'descripcion', 'acceso']) formReto.elements[campo].value = reto[campo] || '';
  porId('portada-estado').textContent = reto.portada ? 'Portada guardada.' : '';
  porId('titulo-editor-reto').textContent = reto.titulo || 'Nuevo reto';
  principal.hidden = true;
  formReto.hidden = false;
  pintarDias();
  window.scrollTo(0, 0);
}

function campoDia(dia, nombre, etiqueta, multilinea) {
  const label = nodo('label', etiqueta);
  const campo = nodo(multilinea ? 'textarea' : 'input');
  if (multilinea) campo.rows = 4;
  campo.value = dia[nombre];
  campo.addEventListener('input', () => { dia[nombre] = campo.value; });
  label.append(campo);
  return label;
}

function tieneContenido(dia) {
  return Object.values(dia).some(valor => valor.trim());
}

function pintarDias() {
  const editor = porId('editor-dias');
  editor.replaceChildren();
  formReto.elements.numeroDias.value = reto.dias.length;
  porId('dias-reto').textContent = 'Duración del reto · ' + reto.dias.length + ' días';
  for (const [indice, dia] of reto.dias.entries()) {
    const bloque = nodo('fieldset', '', 'panel-inicio');
    const leyenda = nodo('legend', 'Día ' + (indice + 1));
    const labelAudio = nodo('label', 'Audio opcional');
    const selector = nodo('select');
    selector.append(new Option('Sin audio', ''));
    for (const item of biblioteca.filter(x => x.tipo === 'audio')) selector.append(
      new Option((item.titulo || 'Sin título') + (item.estado === 'borrador' ? ' · Borrador' : ''), item.id));
    selector.value = dia.audio;
    selector.addEventListener('change', () => { dia.audio = selector.value; detalle.textContent = detalleAudio(dia.audio); });
    labelAudio.append(selector);
    const detalle = nodo('p', detalleAudio(dia.audio));
    const acciones = nodo('div', '', 'acciones-panel');
    const subirAudio = boton('Subir audio para este día', () => abrirAudio({}, indice));
    const subirDia = boton('Subir día', () => moverDia(indice, -1));
    subirDia.disabled = indice === 0;
    const bajarDia = boton('Bajar día', () => moverDia(indice, 1));
    bajarDia.disabled = indice === reto.dias.length - 1;
    const borrar = boton('Borrar día', () => {
      if (tieneContenido(dia) && !window.confirm('¿Borrar el día ' + (indice + 1) + ' y su contenido?')) return;
      reto.dias.splice(indice, 1);
      pintarDias();
    });
    acciones.append(subirAudio, subirDia, bajarDia, borrar);
    bloque.append(leyenda, campoDia(dia, 'titulo', 'Título del día'), campoDia(dia, 'texto', 'Texto de Nieves', true),
      campoDia(dia, 'ejercicio', 'Acción o ejercicio', true), labelAudio, detalle, acciones);
    editor.append(bloque);
  }
}

function detalleAudio(id) {
  const item = biblioteca.find(x => x.id === id);
  return item?.duracion ? 'Duración del audio · ' + duracion(item.duracion) : '';
}

function moverDia(indice, paso) {
  const [dia] = reto.dias.splice(indice, 1);
  reto.dias.splice(indice + paso, 0, dia);
  pintarDias();
}

function establecerDias(cantidad) {
  if (cantidad < reto.dias.length && reto.dias.slice(cantidad).some(tieneContenido) &&
      !window.confirm('¿Borrar los días que sobran y su contenido?')) {
    formReto.elements.numeroDias.value = reto.dias.length;
    return;
  }
  while (reto.dias.length < cantidad) reto.dias.push(diaNuevo());
  reto.dias.length = cantidad;
  pintarDias();
}

function recogerReto() {
  for (const campo of ['titulo', 'descripcion', 'acceso']) reto[campo] = formReto.elements[campo].value;
}

function previsualizar(item) {
  const file = item === reto ? formReto.elements.portada.files[0] : null;
  const local = file ? URL.createObjectURL(file) : null;
  vistaReto(porId('vista-previa'), item, {
    imagen: local || archivoURL(item.portada),
    resolverAudio(id) {
      const item = biblioteca.find(x => x.id === id);
      return item && { ...item, reproducir: item.archivo ? async () => archivoURL(item.archivo) : null };
    }
  });
  if (local) dialogoPrevio.addEventListener('close', () => URL.revokeObjectURL(local), { once: true });
  dialogoPrevio.showModal();
}

if (formReto) {
  formReto.elements.numeroDias.addEventListener('change', () => establecerDias(Math.min(90, Math.max(0, parseInt(formReto.elements.numeroDias.value, 10) || 0))));
  porId('anadir-dia').addEventListener('click', () => establecerDias(Math.min(90, reto.dias.length + 1)));
  porId('previsualizar').addEventListener('click', () => { recogerReto(); previsualizar(reto); });
  formReto.addEventListener('submit', evento => {
    evento.preventDefault();
    const aviso = porId('aviso-panel');
    operar(aviso, async () => {
      recogerReto();
      reto.portada = await subir(formReto.elements.portada, 'portada', aviso) || reto.portada;
      reto = await (reto.revision ? pedir('/' + reto.id, 'PUT', reto) : pedir('', 'POST', reto));
      if (evento.submitter.value === 'publicar') reto = await pedir('/' + reto.id + '/publicar', 'POST', { revision: reto.revision });
      await refrescar();
      aviso.textContent = reto.estado === 'publicado' ? 'Reto publicado.' : 'Borrador guardado.';
      formReto.hidden = true;
      principal.hidden = false;
      window.scrollTo(0, 0);
    });
  });
}

porId('nuevo-reto').addEventListener('click', () => abrirReto());
porId('nuevo-audio').addEventListener('click', () => abrirAudio());
porId('cerrar-reto').addEventListener('click', () => { formReto.hidden = true; principal.hidden = false; });
porId('cerrar-audio').addEventListener('click', () => dialogoAudio.close());
dialogoAudio.addEventListener('cancel', evento => { if (ocupado) evento.preventDefault(); });
dialogoAudio.addEventListener('close', () => {
  reproducirMuestra('');
  if (archivoLocal) URL.revokeObjectURL(archivoLocal);
  archivoLocal = null;
});
dialogoPrevio.addEventListener('close', () => porId('vista-previa').replaceChildren());

for (const [id, area] of Object.entries(areas)) {
  const label = nodo('label');
  const input = nodo('input');
  input.type = 'checkbox';
  input.name = 'areas';
  input.value = id;
  label.append(input, ' ' + area.nombre);
  porId('areas-audio').append(label);
}
refrescar().catch(causa => { porId('aviso-panel').textContent = causa.message; });

const mtmv = porId('mtmv');
const preguntas = mtmv.querySelector('textarea');
const publicarPreguntas = mtmv.querySelector('button');
const estadoPreguntas = mtmv.querySelector('p');
let versionPreguntas;

async function bibliotecaDiario(publicar) {
  preguntas.disabled = publicarPreguntas.disabled = true;
  estadoPreguntas.textContent = publicar ? 'Publicando…' : 'Cargando…';
  try {
    const respuesta = await fetch(api + '/preguntas', publicar ? {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'If-Match': versionPreguntas },
      body: JSON.stringify(preguntas.value.split('\n').map(linea => linea.trim()).filter(Boolean))
    } : {});
    const lista = await respuesta.json();
    if (!respuesta.ok) throw new Error(lista.error);
    versionPreguntas = respuesta.headers.get('ETag');
    preguntas.value = lista.join('\n');
    estadoPreguntas.textContent = publicar ? 'Biblioteca publicada' : '';
  } catch (error) {
    estadoPreguntas.textContent = error.message;
  } finally {
    preguntas.disabled = publicarPreguntas.disabled = !versionPreguntas;
  }
}
mtmv.ontoggle = () => {
  if (mtmv.open && !versionPreguntas) bibliotecaDiario(false);
};
publicarPreguntas.onclick = () => bibliotecaDiario(true);
