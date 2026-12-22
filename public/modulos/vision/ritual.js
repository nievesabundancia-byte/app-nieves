import { anchoPanel } from './formatos.js';
import { casillas, ocupada } from './casillas.js';
import { nodo, boton } from '../contenido/vista-reto.js';
import { guia, selector, pararGuia } from './guia.js';

export const pasos = ['', 'Conecta con tu alma', 'Define tu gran visión', 'Encuentra tus imágenes',
  'Da forma a tu realidad', 'Decreta tu realidad', 'Mi contrato con el Universo', 'Activa tu visión'];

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
    ['guiada','Creación guiada','Nieves te acompaña en siete pasos, desde tu deseo hasta la activación de tu visión.','Comenzar mi ritual de creación'],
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
  grupo.append(nodo('legend','¿Cómo eliges sentirte?'));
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
  const identidad = nodo('label','¿Qué versión de ti vive esa realidad?');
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

export function dibujarMapa(caja,panel,añadir) {
  caja.replaceChildren();
  caja.hidden = !panel.verMapa || !panel.mapa || panel.mapa==='libre';
  if (caja.hidden) return;
  caja.dataset.tipo = panel.mapa;
  const ancho = anchoPanel(panel.formato);
  const zonas = casillas(panel.mapa,ancho);
  const botones = zonas.map((c,i)=>{
    const nombre = mapas[panel.mapa][2][i];
    const zona = nodo('span');
    Object.assign(zona.style,{
      left:c.x/ancho*100+'%', top:c.y/1920*100+'%',
      width:c.w/ancho*100+'%', height:c.h/1920*100+'%'
    });
    const mas = boton(nombre,()=>añadir(c),'');
    const etiqueta = panel.mapa==='deseo' && i ? nombre+' '+i : nombre;
    mas.setAttribute('aria-label','Añadir foto en '+etiqueta);
    zona.append(mas);
    caja.append(zona);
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
  const ids = Object.keys(mapas);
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

export function acompañar(paso,panel,cuenta,cambiar,abierto) {
  const caja = nodo('details','','v-acompanar');
  caja.open = abierto;
  const cabecera = nodo('summary','Nieves te guía');
  cabecera.append(nodo('span',pasos[paso]));
  caja.append(cabecera);
  if (paso===3) {
    caja.append(nodo('p','Elige imágenes en las que puedas reconocerte. ¿Qué ves y qué sientes? Puedes subirlas aquí o añadirlas por zonas en el siguiente paso.'));
    if (panel.emociones?.length) caja.append(nodo('strong','Quieres sentirte '+panel.emociones.join(', ').toLowerCase()+'.'));
  } else if (paso===4) {
    caja.append(opcionesMapa(panel,cambiar));
  } else {
    caja.append(nodo('p','Escribe en presente desde la persona que ya vive tu visión. Puedes añadir una palabra, una cifra o una fecha. En «Más herramientas» encontrarás decretos y códigos.'));
  }
  caja.append(guia(({3:'imagenes',4:'composicion',5:'decretos'})[paso],cuenta));
  return caja;
}

const declaracion = [
  'Hoy elijo abrirme a la realidad que he representado en mi panel visionario.',
  'Me permito recibir, expandirme y convertirme en la persona capaz de vivir y sostener esta visión.',
  'Me comprometo a actuar en coherencia con mis deseos, reconocer las oportunidades y confiar en el proceso de creación.',
  'Me abro a que esta visión se materialice de esta forma o de una forma aún más extraordinaria.'
].join('\n\n');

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
  texto.value = propuesta?.texto ?? declaracion;
  texto.readOnly = true;
  nombre.value = propuesta?.nombre || '';
  function actualizar() {
    const sellado = panel.contrato && !panel.propuesta;
    const dia = new Date(sellado ? panel.contrato.fecha : Date.now());
    fecha.textContent = (sellado ? 'Intención sellada el ' : '')+dia.toLocaleDateString('es-ES',{dateStyle:'long'});
    sellar.hidden = !!sellado;
    seguir.classList.toggle('accion',!!sellado);
  }
  nombre.oninput = texto.oninput = ()=>{
    panel.propuesta = {nombre:nombre.value,texto:texto.value};
    actualizar();
    marcar();
  };
  actualizar();
  caja.append(nodo('h2',pasos[6]),nodo('p','Haz tuya esta declaración si resuena contigo. Es opcional y queda fuera de la imagen.'),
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
export function contemplar(vista,canvas,audios) {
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
    dialogo.append(bloque,audios);
  }
  vista.append(dialogo);
  dialogo.onclose = ()=>{
    if (audios) pararGuia();
    hueco.replaceWith(canvas);
    dialogo.remove();
  };
  dialogo.showModal();
  audios?.querySelector('.v-audio:first-of-type button')?.click();
}
