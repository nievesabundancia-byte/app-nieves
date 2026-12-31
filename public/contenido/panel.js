import { origen } from './traspaso.js';
import { enviar } from './enviar.js';
import { actividades, ficha, calendario, portadaReto } from '../modulos/contenido/programa.js';
import { encuadres } from './encuadres.js';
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
        if(item.estado==='publicado'){
          const ajustes=nodo('details');
          ajustes.append(nodo('summary','Orden y etiquetas'));
          const valores={};
          for(const [k,t] of [['nuevo','Nuevo'],['destacado','Destacado'],['orden','Orden en el catálogo']]){
            const label=nodo('label',t);
            const el=nodo('input');
            el.type=k==='orden'?'number':'checkbox';
            el.value=item[k]||0;el.checked=!!item[k];
            valores[k]=el;
            label.append(el);ajustes.append(label);
          }
          ajustes.append(boton('Guardar ajustes',()=>operar(porId('aviso-panel'),async()=>{
            await pedir('/'+item.id,'PUT',{revision:item.revision,nuevo:valores.nuevo.checked,destacado:valores.destacado.checked,orden:valores.orden.value});
            await refrescar();
            porId('aviso-panel').textContent='Ajustes guardados.';
          })));
          tarjeta.append(ajustes);
        }
        acciones.append(boton('Previsualizar', () => previsualizar(item)));
        acciones.append(boton('Duplicar reto', () => operar(porId('aviso-panel'), async () => {
          abrirReto(await pedir('/' + item.id + '/duplicar', 'POST'));
          await refrescar();
          porId('aviso-panel').textContent = 'Copia guardada como borrador.';
        })));
      }
      if (location.origin === origen && item.estado === 'publicado') {
        acciones.append(boton('Pasar a producción', () => enviar(item, biblioteca, porId('aviso-panel'))));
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
      vincular.audio = audio.id;
      pintarDias();
    }
    dialogoAudio.close();
    porId('aviso-panel').textContent = publicado ? 'Cambios guardados.' :
      audio.estado === 'publicado' ? 'Audio publicado.' : 'Audio guardado como borrador.';
  });
});

const diaNuevo = () => ({ titulo:'', resumen:'', actividades:[{tipo:'lectura',titulo:'Enseñanza de Nieves'}] });
const campos=['titulo','subtitulo','descripcion','acceso','inicio','fin','orden','final'];
const banderas=['nuevo','destacado','progresivo'];
const fotosDia=new WeakMap();
let versiones;
function abrirReto(item = {}) {
  reto = { tipo: 'reto', id: crypto.randomUUID(), acceso: 'gratis', dias: [], ...structuredClone(item) };
  formReto.reset();
  versiones=encuadres(formReto,reto,archivoURL);
  for(const d of reto.dias) {
    d.actividades=actividades(d);
    d.resumen??=d.titulo;
  }
  for(const campo of banderas)formReto.elements[campo].checked=!!reto[campo];
  for (const campo of campos) formReto.elements[campo].value = reto[campo] || '';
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
  campo.value = dia[nombre]||'';
  campo.maxLength=({titulo:140,resumen:400,felicitacion:1200})[nombre]||15000;
  campo.addEventListener('input', () => { dia[nombre] = campo.value; });
  label.append(campo);
  return label;
}

function tieneContenido(dia) {
  return dia.titulo || dia.resumen || dia.imagen || fotosDia.has(dia) || dia.felicitacion || dia.actividades.some(a=>a.texto||a.audio||a.titulo);
}

function pintarDias() {
  const editor = porId('editor-dias');
  editor.replaceChildren();
  formReto.elements.numeroDias.value = reto.dias.length;
  porId('dias-reto').textContent = 'Duración del reto · ' + reto.dias.length + ' días';
  for (const [indice, dia] of reto.dias.entries()) {
    const bloque = nodo('fieldset', '', 'panel-inicio');
    const leyenda = nodo('legend', 'Día ' + (indice + 1));
    const acciones = nodo('div', '', 'acciones-panel');
    bloque.append(leyenda,campoDia(dia,'titulo','Título del día'),campoDia(dia,'resumen','Descripción breve para la vista previa',true),
      campoDia(dia,'felicitacion','Felicitación del día (opcional)',true));
    const label=nodo('label',dia.imagen?'Sustituir imagen del día':'Imagen del día (opcional)');
    const archivo=fotosDia.get(dia)||nodo('input');
    archivo.type='file';archivo.accept=formReto.elements.portada.accept;
    archivo.onchange=()=>fotosDia.set(dia,archivo);
    label.append(archivo);
    bloque.append(label);
    for(const [j,a] of dia.actividades.entries()){
      const seccion=nodo('section');
      const tipo=nodo('select');
      tipo.setAttribute('aria-label','Tipo de actividad');
      for(const [k,v] of Object.entries({lectura:'Enseñanza',audio:'Audio',ejercicio:'Ejercicio'}))tipo.append(new Option(v,k));
      tipo.value=a.tipo;
      tipo.onchange=()=>{a.tipo=tipo.value;pintarDias();};
      seccion.append(nodo('b','Actividad '+(j+1)),tipo,campoDia(a,'titulo','Título de actividad (opcional)'));
      if(a.tipo==='audio'){
        const sel=nodo('select');
        sel.setAttribute('aria-label','Audio de la biblioteca');
        sel.append(new Option('Selecciona un audio',''));
        for(const x of biblioteca.filter(x=>x.tipo==='audio'))sel.append(new Option((x.titulo||'Sin título')+(x.estado==='borrador'?' · Borrador':''),x.id));
        sel.value=a.audio||'';
        const tiempo=nodo('p',detalleAudio(a.audio));
        sel.onchange=()=>{a.audio=sel.value;tiempo.textContent=detalleAudio(a.audio);};
        seccion.append(sel,tiempo,boton('Subir audio para este día',()=>abrirAudio({},a)));
      }else seccion.append(campoDia(a,'texto',a.tipo==='lectura'?'Texto de Nieves':'Acción o ejercicio',true));
      const fila=nodo('div','','acciones-panel');
      function mover(n){
        dia.actividades.splice(j,1);
        dia.actividades.splice(j+n,0,a);
        pintarDias();
      }
      if(j>0)fila.append(boton('Subir actividad',()=>mover(-1),''));
      if(j+1<dia.actividades.length)fila.append(boton('Bajar actividad',()=>mover(1),''));
      fila.append(boton('Eliminar actividad',()=>{
        if((a.texto||a.audio||a.titulo)&&!confirm('¿Eliminar esta actividad?'))return;
        dia.actividades.splice(j,1);pintarDias();
      },''));
      seccion.append(fila);
      bloque.append(seccion);
    }
    const agregar=boton('Añadir actividad',()=>{dia.actividades.push({tipo:'ejercicio'});pintarDias();});
    agregar.disabled=dia.actividades.length>=20;
    bloque.append(agregar);
    const subirDia = boton('Subir día', () => moverDia(indice, -1));
    subirDia.disabled = indice === 0;
    const bajarDia = boton('Bajar día', () => moverDia(indice, 1));
    bajarDia.disabled = indice === reto.dias.length - 1;
    const borrar = boton('Borrar día', () => {
      if (tieneContenido(dia) && !window.confirm('¿Borrar el día ' + (indice + 1) + ' y su contenido?')) return;
      reto.dias.splice(indice, 1);
      pintarDias();
    });
    acciones.append(subirDia, bajarDia, borrar);
    bloque.append(acciones);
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
  for (const campo of campos) reto[campo] = formReto.elements[campo].value;
  for (const campo of banderas) reto[campo]=formReto.elements[campo].checked;
}

porId('ancho-previo').onclick=evento=>{
  const ancho=dialogoPrevio.classList.toggle('ancho');
  evento.target.textContent=ancho?'Ver móvil':'Ver escritorio';
};
async function previsualizar(item) {
  const urls=[];
  const foto=(archivo,clave)=>{
    if(!archivo?.files[0])return archivoURL(clave);
    const src=URL.createObjectURL(archivo.files[0]);urls.push(src);return src;
  };
  const destino=porId('vista-previa');
  const r={...item,duracionDias:item.dias.length,avance:item.dias.map(d=>d.resumen||d.titulo)};
  try{
    const variantes=item===reto?await versiones():{};
    r.portada=foto(item===reto?formReto.elements.portada:null,item.portada);
    for(const tipo of ['vertical','horizontal','diaria'])r[tipo]=foto(variantes[tipo],item[tipo]);
    r.dias=item.dias.map(d=>({...d,imagen:foto(fotosDia.get(d),d.imagen)}));
    const poster=portadaReto(r,'vertical');
    poster.append(nodo('strong',r.titulo),nodo('span',r.dias.length+' días'));
    const vista=nodo('div');
    destino.replaceChildren(poster,ficha(r),vista);
    function dia(i){
      const contenido=nodo('div');
      vista.replaceChildren(calendario({...r,progresivo:false},{hechos:[]},i,dia,()=>contenido.scrollIntoView()),contenido);
      vistaReto(contenido,{...r,dias:[r.dias[i]]},{indice:i,resolverAudio(id){
        const x=biblioteca.find(x=>x.id===id);
        return x && {...x,reproducir:x.archivo?async()=>archivoURL(x.archivo):null};
      }});
    }
    if(r.dias.length)dia(0);
    dialogoPrevio.addEventListener('close',()=>urls.forEach(u=>URL.revokeObjectURL(u)),{once:true});
    dialogoPrevio.showModal();
  }catch(e){porId('aviso-panel').textContent=e.message;urls.forEach(u=>URL.revokeObjectURL(u));}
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
      const variantes=await versiones();
      for(const [tipo,input] of Object.entries(variantes))reto[tipo]=await subir(input,'portada',aviso);
      for(const d of reto.dias)if(fotosDia.has(d))d.imagen=await subir(fotosDia.get(d),'portada',aviso)||d.imagen;
      reto.portada = await subir(formReto.elements.portada, 'portada', aviso) || reto.portada;
      const guardado=await (reto.revision ? pedir('/' + reto.id, 'PUT', reto) : pedir('', 'POST', reto));
      reto.revision=guardado.revision;
      reto.estado=guardado.estado;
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
refrescar().then(()=>{
  porId('nuevo-reto').disabled=false;
  porId('nuevo-audio').disabled=false;
}).catch(causa => { porId('aviso-panel').textContent = causa.message; });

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
