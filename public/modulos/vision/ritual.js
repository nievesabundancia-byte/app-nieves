import { anchoPanel } from './formatos.js';
import { casillas, ocupada } from './casillas.js';
import { nodo, boton } from '../contenido/vista-reto.js';
import { guia, selector, pararGuia } from './guia.js';

export const pasos = ['', 'Conecta con tu alma', 'Define tu gran visión', 'Crea tu panel',
  'Decreta tu realidad', 'Mi contrato con el Universo', 'Activa tu visión'];

export function portada(empezar) {
  const portada = nodo('div','','v-portada');
  const muestra = nodo('div','','v-muestra');
  for (const estilo of ['equilibrio','collage','protagonista']) {
    const img = nodo('img');
    img.src = new URL('./'+estilo+'.webp',import.meta.url);
    img.alt = '';
    muestra.append(img);
  }
  portada.append(nodo('p','Toda creación comienza con una visión.','v-intro'),muestra);
  const caminos = nodo('div','','v-caminos');
  for (const [modo,titulo,texto,cta] of [
    ['guiada','Creación guiada','Nieves te acompaña en seis pasos, desde tu deseo hasta la activación de tu visión.','Comenzar mi ritual de creación'],
    ['libre','Creación libre','Entra directamente en el editor y crea a tu ritmo.','Crear mi panel']
  ]) {
    const ficha = nodo('section');
    ficha.append(nodo('h2',titulo),nodo('p',texto),boton(cta,()=>empezar(modo),modo==='guiada' ? 'accion' : ''));
    caminos.append(ficha);
  }
  portada.append(caminos);
  return portada;
}

export function conectar(cuenta) {
  const caja = nodo('section','','v-conexion');
  caja.append(nodo('div','','v-paisaje'),nodo('h2',pasos[1]),
    nodo('p','Respira despacio. Deja por un momento lo que los demás esperan de ti.'),
    nodo('blockquote','¿Qué elegirías vivir si supieras que todo es posible para ti?'),
    guia('bienvenida',cuenta));
  return caja;
}

export function intencion(form,panel,marcar) {
  const grupo = nodo('fieldset');
  grupo.append(nodo('legend','¿Cómo quieres sentirte?'));
  panel.emociones ??= [];
  for (const emocion of ['Libre','Amada','Próspera','Poderosa','Plena','Vital','En paz','Realizada']) {
    const opcion = boton(emocion,()=>{
      panel.emociones = panel.emociones.includes(emocion)
        ? panel.emociones.filter(e=>e!==emocion) : [...panel.emociones,emocion];
      opcion.setAttribute('aria-pressed',panel.emociones.includes(emocion));
      marcar();
    },'');
    opcion.setAttribute('aria-pressed',panel.emociones.includes(emocion));
    grupo.append(opcion);
  }
  const identidad = nodo('label','¿En quién quieres convertirte?');
  const campo = nodo('textarea');
  campo.placeholder = 'Si te apetece, describe cómo eres en esa vida…';
  campo.rows = 2;
  campo.value = panel.identidad || '';
  campo.oninput = ()=>{ panel.identidad = campo.value; };
  identidad.append(campo);
  form.append(grupo,identidad,nodo('small','Tus respuestas se guardan con el panel y no aparecen en la imagen.'));
}

const mapas = {
  vision: ['Mi gran visión','Empieza por tu deseo central. Alrededor puedes incluir lo que te hace sentir y lo que te permite aportar.',
    ['Expansión','Propósito','Amor','Tu gran visión','Vitalidad','Experiencias','Estilo de vida']],
  identidad: ['Mi nueva identidad','Arriba, lo que deseas. En el centro, quién eres. Abajo, cómo actúas desde esa identidad.',
    ['Tener','Ser','Hacer']],
  deseo: ['Un deseo, una realidad','Destaca una escena y rodea esa imagen con los detalles que la hacen tuya. Puedes empezar con tres fotos.',
    ['Mi deseo','Detalles','Detalles','Detalles','Detalles']],
  bagua: ['Las nueve áreas de expansión','Usa las nueve zonas del mapa Bagua como inspiración. Elige solo las que te interesen.',
    ['Prosperidad','Éxito','Amor','Familia','Yo','Creatividad','Sabiduría','Profesión','Guías']],
  libre: ['Lienzo libre','Organiza tus fotos como quieras. Puedes usar una plantilla visual en «Estilo».',[]]
};

// Los borradores anteriores al ritual y los de siete pasos usaban índices distintos.
export function pasoGuardado(borrador) {
  const { paso, modo, versionRitual } = borrador;
  if (versionRitual === 2) return paso;
  if (!modo) return [null,2,3,3,4,3,6][paso] || 2;
  return [null,1,2,3,3,4,5,6][paso] || 1;
}

function distribuirZonas(caja,tipo,ancho) {
  caja.dataset.tipo = tipo;
  const zonas = casillas(tipo,ancho);
  for (const c of zonas) {
    const zona = nodo('span');
    Object.assign(zona.style,{
      left:c.x/ancho*100+'%', top:c.y/1920*100+'%',
      width:c.w/ancho*100+'%', height:c.h/1920*100+'%'
    });
    caja.append(zona);
  }
  return zonas;
}

const plantillas = {
  vision: 'Coloca tu gran visión en el centro y rodéala con las distintas áreas de tu vida.',
  identidad: 'Imagina qué quieres tener, quién quieres ser y cómo quieres actuar.',
  deseo: 'Elige un objetivo concreto y destaca los detalles que lo hacen tuyo.'
};

// Conservar la guía de los paneles y borradores anteriores sin ofrecerla en proyectos nuevos.
export function plantillasDisponibles(panel) {
  return panel.mapa==='bagua'
    ? {...plantillas,bagua:'Conserva las nueve áreas de tu panel actual.'}
    : plantillas;
}

export function elegirPlantilla(panel,cuenta,elegir) {
  const caja = nodo('section','','v-plantillas');
  const lista = nodo('div','','v-lista-plantillas');
  caja.append(nodo('h2','Elige tu plantilla'),
    nodo('p',panel.elementos.length ? 'Tus fotos y textos conservarán su posición.' : 'Después podrás añadir tus fotos con el botón + de cada zona.'),
    guia('imagenes',cuenta),lista);
  for (const [id,descripcion] of Object.entries(plantillasDisponibles(panel))) {
    const titulo = mapas[id][0];
    const opcion = boton('',()=>elegir(id),'v-plantilla');
    const dibujo = nodo('span','','v-esquema');
    dibujo.setAttribute('aria-hidden','true');
    const ancho = anchoPanel(panel.formato);
    dibujo.style.aspectRatio = ancho+'/1920';
    distribuirZonas(dibujo,id,ancho);
    const detalle = nodo('span',descripcion);
    detalle.id = 'v-explica-'+id;
    opcion.setAttribute('aria-label',titulo);
    opcion.setAttribute('aria-describedby',detalle.id);
    opcion.setAttribute('aria-pressed',String(panel.mapa===id));
    opcion.append(dibujo,nodo('strong',titulo),detalle);
    lista.append(opcion);
  }
  return caja;
}

export function dibujarMapa(caja,panel,añadir) {
  caja.replaceChildren();
  caja.hidden = !panel.verMapa || !panel.mapa || panel.mapa==='libre';
  if (caja.hidden) return;
  const zonas = distribuirZonas(caja,panel.mapa,anchoPanel(panel.formato));
  const botones = zonas.map((c,i)=>{
    const nombre = mapas[panel.mapa][2][i];
    const zona = caja.children[i];
    const mas = boton(nombre,()=>añadir(c),'');
    const etiqueta = panel.mapa==='deseo' && i ? nombre+' '+i : nombre;
    mas.setAttribute('aria-label','Añadir foto en '+etiqueta);
    zona.append(mas);
    return mas;
  });
  // Al mover o borrar una foto se libera el hueco, también al deshacer.
  function actualizar() {
    zonas.forEach((c,i)=>{
      const llena = ocupada(c,panel.elementos);
      if (botones[i].hidden!==llena) botones[i].hidden = llena;
    });
  }
  actualizar();
  return actualizar;
}

export function opcionesMapa(panel,cambiar) {
  const caja = nodo('div','','v-elegir-mapa');
  const ids = [...Object.keys(plantillasDisponibles(panel)),'libre'];
  const lista = selector('Guía de composición',ids.map(id=>mapas[id][0]));
  const texto = nodo('p');
  const alternar = boton('',()=>{panel.verMapa = !panel.verMapa; actualizar(); cambiar();},'');
  function actualizar() {
    const id = panel.mapa || 'libre';
    lista.selectedIndex = ids.indexOf(id);
    texto.textContent = mapas[id][1] + (panel.verMapa && id!=='libre' ? ' Pulsa el + de una zona para añadir una foto.' : '');
    alternar.hidden = id==='libre';
    alternar.textContent = panel.verMapa ? 'Ocultar guía' : 'Mostrar guía';
  }
  lista.onchange = ()=>{
    panel.mapa = ids[lista.selectedIndex];
    panel.verMapa = panel.mapa!=='libre';
    actualizar();
    cambiar();
  };
  actualizar();
  caja.append(lista,texto,alternar);
  return caja;
}

function respuestas(panel) {
  const limpiar = valor=>typeof valor==='string' ? valor.trim() : '';
  const emociones = Array.isArray(panel.emociones) ? panel.emociones.map(limpiar).filter(Boolean) : [];
  return {
    deseo:limpiar(panel.deseo),
    sentir:new Intl.ListFormat('es').format(emociones).toLowerCase(),
    identidad:limpiar(panel.identidad)
  };
}

export function palabrasDelPanel(panel) {
  const {deseo,sentir,identidad} = respuestas(panel);
  return [
    ['Mi deseo',deseo],
    ['Cómo quiero sentirme',sentir && 'Me siento '+sentir+'.'],
    ['Quién quiero ser',identidad]
  ].filter(([,frase])=>frase);
}

export function pistaFotos(panel) {
  const {deseo,sentir,identidad} = respuestas(panel);
  if (sentir) return 'Elige imágenes que te hagan sentir '+sentir+'.';
  if (deseo) return 'Busca una imagen que represente tu deseo «'+deseo+'».';
  if (identidad) return 'Elige una imagen en la que puedas reconocerte como «'+identidad+'».';
  return '';
}

export function acompañar(paso,panel,cuenta,abierto) {
  const caja = nodo('details','','v-acompanar');
  caja.open = abierto;
  const cabecera = nodo('summary','Nieves te guía');
  cabecera.append(nodo('span',paso===3 ? mapas[panel.mapa][0] : pasos[paso]));
  caja.append(cabecera);
  if (paso===3) {
    caja.append(nodo('p',mapas[panel.mapa][1]));
    const {deseo,identidad} = respuestas(panel);
    if (deseo) caja.append(nodo('p','Tu deseo · '+deseo));
    if (identidad) caja.append(nodo('p','Quién quieres ser · '+identidad));
  } else {
    caja.append(nodo('p','Escribe en presente desde la persona que ya vive tu visión. Puedes añadir una palabra, una cifra o una fecha.'));
  }
  caja.append(guia(paso===3 ? 'composicion' : 'decretos',cuenta));
  return caja;
}

const declaracion = [
  'Hoy elijo abrirme a la realidad que he representado en mi panel visionario.',
  'Me permito recibir, expandirme y convertirme en la persona capaz de vivir y sostener esta visión.',
  'Me comprometo a actuar en coherencia con mis deseos, reconocer las oportunidades y confiar en el proceso de creación.',
  'Me abro a que esta visión se materialice de esta forma o de una forma aún más extraordinaria.'
];

export function declaracionPersonal(panel) {
  const {deseo,sentir,identidad} = respuestas(panel);
  if (!deseo && !sentir && !identidad) return declaracion.join('\n\n');
  return [
    deseo ? 'Me abro a vivir este deseo.\n«'+deseo+'»' : declaracion[0],
    sentir && 'Hoy elijo sentirme '+sentir+'.',
    identidad && 'Así me veo en esta nueva etapa.\n«'+identidad+'»',
    ...declaracion.slice(2)
  ].filter(Boolean).join('\n\n');
}

export function contrato(panel,marcar,continuar) {
  const caja = nodo('section','','v-contrato');
  const nombre = nodo('input');
  nombre.placeholder = 'Escribe tu nombre';
  nombre.maxLength = 100;
  const firma = nodo('label','Mi nombre');
  firma.append(nombre);
  const texto = nodo('textarea');
  texto.setAttribute('aria-label','Declaración de intención');
  texto.rows = 8;
  const fecha = nodo('small');
  const sellar = boton('Sello mi intención',()=>{
    if (!texto.value.trim()) return texto.focus();
    if (!nombre.value.trim()) return nombre.focus();
    panel.contrato = {nombre:nombre.value.trim(),texto:texto.value.trim(),fecha:new Date().toISOString()};
    delete panel.propuesta;
    marcar();
    continuar();
  });
  const seguir = boton(panel.contrato ? 'Continuar' : 'Omitir por ahora',continuar,'');
  const editar = boton('Personalizar mi declaración',()=>{
    texto.readOnly = false;
    texto.focus();
    editar.hidden = true;
  },'');
  const propuesta = panel.propuesta || panel.contrato;
  const sugerida = declaracionPersonal(panel);
  // Solo el borrador automático sigue las respuestas al volver al paso 2.
  let automatica = !propuesta || !!panel.propuesta?.automatica;
  texto.value = automatica ? sugerida : propuesta.texto;
  texto.readOnly = true;
  nombre.value = propuesta?.nombre || '';
  function actualizar() {
    const sellado = panel.contrato && !panel.propuesta;
    const dia = new Date(sellado ? panel.contrato.fecha : Date.now());
    fecha.textContent = (sellado ? 'Intención sellada el ' : '')+dia.toLocaleDateString('es-ES',{dateStyle:'long'});
    sellar.hidden = !!sellado;
    seguir.classList.toggle('accion',!!sellado);
  }
  nombre.oninput = texto.oninput = evento=>{
    if (evento.target===texto) automatica = false;
    panel.propuesta = {nombre:nombre.value,texto:texto.value,automatica};
    actualizar();
    marcar();
  };
  actualizar();
  caja.append(nodo('h2',pasos[5]),nodo('p','Haz tuya esta declaración si resuena contigo. Es opcional y queda fuera de la imagen.'),
    texto,editar,firma,fecha,sellar,seguir);
  return caja;
}

const practica = [
  ['Contempla','Mira tu panel. Elige la imagen que más te llama hoy.'],
  ['Experimenta','Cierra los ojos un momento. ¿Qué oyes, qué ves y qué sientes en esa escena?'],
  ['Encarna','Reconoce quién eres en esa realidad. ¿Cómo te hablas? ¿Cómo te mueves?'],
  ['Confía','Respira y suelta por un momento la necesidad de saber cuándo y cómo sucederá.'],
  ['Actúa','Elige una acción sencilla que puedas hacer hoy desde esa versión de ti.']
];

// El lienzo de la vista previa vuelve a su sitio al cerrar. En la galería es temporal.
export function contemplar(vista,canvas,audios,panel = {}) {
  const dialogo = nodo('dialog','','v-contemplar');
  dialogo.setAttribute('aria-label',audios ? 'Activar mi visión' : 'Contemplar mi panel');
  const hueco = document.createComment('panel');
  canvas.before(hueco);
  const cerrar = boton('Cerrar',()=>dialogo.close(),'');
  dialogo.append(cerrar,canvas);
  if (audios) {
    const bloque = nodo('div','','v-practica');
    let indice = 0;
    const titulo = nodo('h2');
    const descripcion = nodo('p');
    const anterior = boton('Anterior',()=>{indice--; pintar();},'');
    const siguiente = boton('',()=>{
      if (indice===practica.length-1) dialogo.close();
      else { indice++; pintar(); }
    });
    function pintar() {
      titulo.textContent = (indice+1)+' de 5 · '+practica[indice][0];
      descripcion.textContent = practica[indice][1];
      anterior.disabled = !indice;
      siguiente.textContent = indice===practica.length-1 ? 'Terminar' : 'Siguiente';
    }
    pintar();
    bloque.append(titulo,descripcion,anterior,siguiente);
    const frases = palabrasDelPanel(panel);
    if (frases.length) {
      const recuerdo = nodo('section','','v-recordatorio');
      const lista = nodo('dl');
      for (const [titulo,frase] of frases) lista.append(nodo('dt',titulo),nodo('dd',frase));
      recuerdo.append(nodo('h2','Vuelve a tu intención'),lista,boton('Comenzar la práctica',()=>{
        recuerdo.replaceWith(bloque,audios);
        siguiente.focus();
        reproducir();
      }));
      dialogo.append(recuerdo);
    } else dialogo.append(bloque,audios);
  }
  vista.append(dialogo);
  dialogo.onclose = ()=>{
    if (audios) pararGuia();
    hueco.replaceWith(canvas);
    dialogo.remove();
  };
  dialogo.showModal();
  function reproducir() {
    audios.querySelector('.v-audio:first-of-type button')?.click();
  }
  if (audios && dialogo.contains(audios)) reproducir();
}
