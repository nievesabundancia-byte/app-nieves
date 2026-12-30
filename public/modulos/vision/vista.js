import { recorteCentrado } from './casillas.js';
import { pasos, pasoGuardado, elegirPlantilla, portada, conectar, intencion, contrato, acompañar, pistaFotos, palabrasDelPanel, dibujarMapa, opcionesMapa, contemplar } from './ritual.js';
import { historial } from './historial.js';
import { selector, guia, pararGuia, activacion, mostrarDecretos, mostrarCodigos } from './guia.js';
import { formatosPanel, cambiarFormato, anchoPanel, exportar, preparar } from './formatos.js';
import { seccionActiva } from '../navegacion.js';
import { leerDeseo } from '../inicio/datos.js';
import { nodo, boton } from '../contenido/vista-reto.js';
import { biblioteca, categorias, borradores } from './datos.js';
import { arrastrar, escalar } from './gestos.js';
import { abrirRecorte } from './recorte.js';
import { estilos, formatos, regionFoto, situar } from './composiciones.js';
import { lienzo, imagen, incorporar, organizar, dibujar } from './lienzo.js';

const vista = document.querySelector('#vision');
const estado = document.querySelector('#vision-estado');
const accion = (texto, fn, clase = '') => boton(texto, fn, clase);
const principal = (texto, fn) => accion(texto, fn, 'accion');
let cuenta, deseo, activo, turno = 0;
const fotos = new Map();

function mostrar(...nodos) {
  pararGuia();
  vista.replaceChildren(...nodos);
  estado.textContent = '';
  window.scrollTo(0,0);
}
function aviso(texto) {
  estado.textContent = texto;
  estado.scrollIntoView({ block:'nearest' });
}
function suscribir() {
  const d = nodo('dialog','','v-premium');
  const url = cuenta.recursos?.suscripcion;
  const enlace = principal('Suscríbete a Manifiesta con Nieves',async()=>{
    if (!url) return;
    if (activo) {
      try { await guardarActivo?.(); }
      catch { return aviso('No se pudo guardar el borrador.'); }
    }
    location.assign(url);
  });
  enlace.disabled = !url;
  d.append(nodo('h2','Lleva tu visión contigo.'),
    nodo('p','Descarga tu panel para utilizarlo como fondo de pantalla, imprimirlo y tenerlo siempre presente.'),
    nodo('small','Premium incluye paneles ilimitados y la activación profunda. Tu primer panel se puede guardar y consultar gratis.'),enlace);
  if (!url) d.append(nodo('small','La suscripción estará disponible próximamente.'));
  d.append(accion('Volver a mis paneles',()=>d.close()));
  vista.append(d);
  d.onclose = ()=>d.remove();
  d.showModal();
}

async function descargar(panel,canvas) {
  if (!cuenta.premium) return suscribir();
  try {
    if (!await exportar(canvas,panel.nombre)) suscribir();
  } catch (error) { aviso(error.message); }
}

let pendientes = [], guardarActivo;
async function cargar() {
  const actual = ++turno;
  mostrar(nodo('p','Abriendo tus paneles…'));
  try {
    const [datos, inicio] = await Promise.all([biblioteca(), leerDeseo(), document.fonts.load('600 52px Outfit')]);
    const locales = await borradores(datos);
    if (actual !== turno) return;
    fotos.clear();
    cuenta = datos;
    deseo = inicio;
    pendientes = locales.filter(b=>cuenta.premium || b.id==='principal');
    for (const panel of [...cuenta.paneles,...pendientes]) {
      panel.formato ||= 'movil';
      for (const e of panel.elementos) {
        e.id ||= crypto.randomUUID();
        if (e.foto && !fotos.has(e.foto)) {
          const foto = await imagen(e.foto);
          if (actual !== turno) return;
          fotos.set(e.foto,foto);
        }
      }
    }
    galeria();
  } catch {
    if (actual === turno) mostrar(nodo('p','No se pudieron abrir tus paneles. Comprueba tu conexión.'),accion('Reintentar',cargar));
  }
}

async function duplicar(origen) {
  if (!cuenta.premium) return suscribir();
  const copia = structuredClone(origen);
  delete copia.version;
  delete copia.contrato;
  delete copia.propuesta;
  copia.id = crypto.randomUUID();
  let numero = 1;
  do {
    copia.nombre = origen.nombre + (numero === 1 ? ' (copia)' : ' (copia '+numero+')');
    numero++;
  } while (cuenta.paneles.some(p=>p.nombre===copia.nombre));
  copia.creado = new Date().toISOString();
  for (const item of copia.elementos) item.id = crypto.randomUUID();
  vista.inert = true;
  try {
    await cuenta.guardar(copia);
    await cargar();
  } catch (error) { aviso(error.message); }
  finally { vista.inert = false; }
}

const fecha = valor => new Date(valor).toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'});

function galeria() {
  activo = guardarActivo = null;
  const lista = nodo('div','','v-galeria');
  function accionesBorrador(ficha,panel) {
    ficha.append(nodo('small',(cuenta.local ? 'Borrador en este dispositivo · ' : 'Borrador en tu cuenta · ')+fecha(panel.actualizado)),
      principal('Continuar borrador',()=>editar(panel,panel.paso,true)),
      accion('Descartar borrador',async()=>{
        if (!confirm('¿Descartar estos cambios? El panel guardado se conservará.')) return;
        try { await borradores(cuenta,panel,true); await cargar(); } catch (e) { aviso(e.message); }
      }));
  }
  for (const panel of pendientes) {
    if (cuenta.paneles.some(p=>p.id===panel.id)) continue;
    const ficha = nodo('article','','v-borrador');
    ficha.append(nodo('h2',panel.nombre || 'Mi visión'));
    accionesBorrador(ficha,panel);
    lista.append(ficha);
  }
  for (const panel of cuenta.paneles) {
    const ficha = nodo('article');
    const miniatura = lienzo(panel.formato,true);
    dibujar(miniatura,panel.elementos,fotos);
    const borrador = pendientes.find(b=>b.id===panel.id);
    const ver = accion('', () => editar(panel,6,false,'libre'), 'v-mini');
    ver.setAttribute('aria-label','Vista previa de ' + panel.nombre);
    ver.append(miniatura);
    ficha.append(ver,nodo('h2',panel.nombre),nodo('small',categorias[panel.categoria]+' · '+formatosPanel[panel.formato].nombre),
      nodo('small','Creado '+fecha(panel.creado)+' · Guardado '+fecha(panel.modificado)));
    const botones = nodo('div','','v-opciones');
    if (borrador) accionesBorrador(ficha,borrador);
    else botones.append(accion('Editar',()=>editar(panel,3,false,'libre')),
      accion('Revisar con Nieves',()=>editar(panel,1,false,'guiada')));
    if (cuenta.premium) botones.append(accion('Duplicar',()=>duplicar(panel)));
    function abrir(activar) {
      // La miniatura no tiene resolución suficiente para la contemplación.
      const grande = lienzo(panel.formato);
      dibujar(grande,panel.elementos,fotos);
      contemplar(vista,grande,activar ? activacion(cuenta,suscribir) : null,panel);
    }
    botones.prepend(accion('Contemplar',()=>abrir(false)));
    botones.append(accion('Descargar',()=>cuenta.premium ? editar(panel,6,false,'libre') : suscribir()));
    ficha.append(principal('Activar mi visión',()=>abrir(true)),botones);
    if (panel.contrato) {
      const dato = nodo('details','','v-sello');
      dato.append(nodo('summary','Mi contrato con el Universo'),nodo('p',panel.contrato.texto),
        nodo('small',panel.contrato.nombre+' · '+fecha(panel.contrato.fecha)));
      ficha.append(dato);
    }
    lista.append(ficha);
  }
  const cabecera = [nodo('strong','Llama a tu Gran Visión','v-seccion')];
  function elegirModo() {
    const volver = lista.childElementCount ? [accion('Volver a mis paneles',galeria)] : [];
    mostrar(...cabecera,portada(modo=>editar(null,modo==='libre' ? 3 : 1,false,modo)),...volver);
  }
  if (!lista.childElementCount) return elegirModo();
  if (cuenta.premium) cabecera.push(nodo('h2','Mis paneles visionarios'));
  const crear = principal('Crear otro panel',()=>cuenta.premium ? elegirModo() : suscribir());
  mostrar(...cabecera,lista,...(cuenta.premium || cuenta.paneles.length ? [crear] : []),nodo('small', cuenta.local ?
    'Guardado en este navegador. Quien use este perfil podrá ver tu panel.' : 'Panel y borradores guardados en tu cuenta.'));
}

function editar(original, paso, reanudado = false, modo = original?.modo || 'guiada') {
  if (reanudado) paso = pasoGuardado(original);
  const libre = modo==='libre';
  const panel = original ? structuredClone(original) : {
    id: [...cuenta.paneles,...pendientes].some(p=>p.id==='principal') ? crypto.randomUUID() : 'principal',
    formato:'movil', estilo:'protagonista',
    propietario: cuenta.propietario, creado:new Date().toISOString(),
    nombre:libre ? 'Mi visión' : '', categoria:libre ? 'otro' : '', deseo:'', elementos:[], manual:false
  };
  panel.modo = modo;
  delete panel.paso;
  delete panel.versionRitual;
  delete panel.enPlantillas;
  delete panel.actualizado;
  if (!cuenta.premium && panel.formato!=='movil') cambiarFormato(panel,'movil');
  activo = panel;
  const elementos = panel.elementos;
  const canvas = lienzo(panel.formato);
  const herramientas = nodo('div','','v-herramientas');
  const zona = nodo('div','','v-zona');
  const siguiente = principal('Continuar', avanzar);
  const anterior = accion('Volver',()=>{
    if (volverAlPaso) return ir(volverAlPaso);
    if (paso===1 || (libre && paso===3)) return salir();
    if (!libre && paso===3 && !enPlantillas) return ir(3,true);
    ir(libre ? 3 : paso-1);
  });
  const cerrar = accion('Cerrar',salir);
  const barra = nodo('div','','v-barra');
  const etiqueta = nodo('strong');
  barra.append(anterior,etiqueta,cerrar);
  const subir = nodo('input');
  subir.type = 'file';
  subir.accept = 'image/*';
  subir.hidden = true;
  let volverAlPaso, enPlantillas = false;
  let elegido = libre ? elementos.at(-1) : null, reemplazo, cambios = reanudado, ocupado = false;
  let temporizador, enCurso, guardando = false, sinGuardar=false;
  const memoria = historial(panel,()=>elegido,e=>{
    baseFormato = null;
    preparar(canvas,panel.formato);
    elegido = libre ? e : null;
    marcar();
    ir(paso);
  });
  const mapa = nodo('div','','v-mapa');
  mapa.setAttribute('role','group');
  mapa.setAttribute('aria-label','Añadir fotos por zonas');
  let destino, actualizarCasillas;
  function prepararMapa() {
    if (!libre && paso!==3) {
      mapa.hidden = true;
      mapa.replaceChildren();
      actualizarCasillas = null;
      return;
    }
    actualizarCasillas = dibujarMapa(mapa,panel,c=>seleccionarFoto(null,c));
  }
  function refrescarMapa() {
    prepararMapa();
    controles();
    pintar();
    marcar();
  }
  const bandeja = nodo('section','','v-bandeja');
  bandeja.hidden = true;
  function abrirHerramienta(nombre,mostrarContenido) {
    const extras = herramientas.querySelector('details');
    if (extras) extras.open = false;
    const cerrar = accion('Cerrar',()=>{bandeja.hidden = true; bandeja.replaceChildren();});
    const cabecera = nodo('div','','v-barra');
    cabecera.append(nodo('strong',nombre),cerrar);
    const cuerpo = nodo('div','','v-contenido');
    bandeja.replaceChildren(cabecera,cuerpo);
    bandeja.hidden = false;
    mostrarContenido(cuerpo);
    bandeja.scrollIntoView({block:'nearest'});
  }
  function agregarFrase(e) {
    memoria.guardar();
    agregar(e);
    actualizar(e);
  }
  function decretos() {
    abrirHerramienta('Decretos',caja=>mostrarDecretos(caja,cuenta.recursos?.decretos || [],d=>{
      agregarFrase({texto:d.texto,decreto:d.id});
    }));
  }
  function misPalabras() {
    const frases = palabrasDelPanel(panel);
    if (!frases.length) return;
    const caja = nodo('div','','v-mis-palabras');
    caja.append(nodo('strong','Tus palabras'));
    for (const [titulo,frase] of frases) {
      const capa = elementos.find(e=>e.texto===frase);
      const opcion = accion('',()=>capa ? elegir(capa) : agregarFrase({texto:frase}));
      opcion.setAttribute('aria-label',(capa ? 'Seleccionar ' : 'Añadir ')+titulo.toLowerCase()+' · '+frase);
      opcion.append(nodo('span',frase),nodo('span',capa ? 'Ver' : '＋'));
      caja.append(opcion);
    }
    herramientas.append(caja);
  }
  function codigos() {
    abrirHerramienta('Códigos de manifestación',caja=>mostrarCodigos(caja,cuenta.recursos?.codigos || [],(codigo,img)=>{
      // Conservar el canal alfa y la resolución de la geometría original.
      const copia = document.createElement('canvas');
      copia.width = img.naturalWidth;
      copia.height = img.naturalHeight;
      copia.getContext('2d').drawImage(img,0,0);
      const foto = copia.toDataURL('image/png');
      fotos.set(foto,copia);
      const lado = Math.min(anchoPanel(panel.formato)*.62,960);
      const k = lado/Math.max(copia.width,copia.height);
      const w = copia.width*k, h = copia.height*k;
      const e = {id:crypto.randomUUID(),codigo:codigo.id,nombre:codigo.titulo,foto,w,h,
        x:(anchoPanel(panel.formato)-w)/2,y:(1920-h)/2,giro:0,opacidad:1,marco:0};
      situar(e,elementos,anchoPanel(panel.formato));
      memoria.guardar();
      elementos.push(e);
      bandeja.hidden = true;
      actualizar(e);
    }));
  }
  function marcar() {
    cambios = true;
    sinGuardar = true;
    clearTimeout(temporizador);
    temporizador = setTimeout(()=>guardarBorrador().catch(error=> {
      estado.textContent = 'Borrador sin guardar. '+error.message;
    }),500);
  }
  async function guardarBorrador() {
    clearTimeout(temporizador);
    if (!sinGuardar || guardando || activo !== panel) return enCurso;
    sinGuardar=false;
    const envio=enCurso=borradores(cuenta,{...panel,paso,versionRitual:2,enPlantillas,actualizado:new Date().toISOString(),estado:'borrador'});
    try {
      await envio;
      if (envio===enCurso && estado.textContent.startsWith('Borrador sin guardar')) estado.textContent='Borrador guardado.';
    } catch(error) {
      if(envio===enCurso) sinGuardar=true;
      throw error;
    } finally { if(envio===enCurso) enCurso=null; }
  }
  guardarActivo = guardarBorrador;
  async function salir() {
    if (ocupado) return;
    ocupado = vista.inert = true;
    try {
      await guardarBorrador();
      activo = guardarActivo = null;
      await cargar();
    } catch(error) { aviso('Borrador sin guardar. '+error.message); }
    finally { ocupado = vista.inert = false; }
  }
  function aplicarEstilo(id) {
    baseFormato = null;
    organizar(elementos,id,fotos);
    if (panel.formato!=='movil') {
      const destino = panel.formato;
      panel.formato = 'movil';
      cambiarFormato(panel,destino);
      panel.manual = false;
    }
  }
  // Previsualizar cada formato a partir del último diseño editado, sin acumular reducciones.
  let baseFormato;
  function formatoSalida() {
    const grupo = nodo('div','','v-formatos');
    const formatos = Object.entries(formatosPanel);
    const opciones = selector('Formato del panel',formatos.map(([,f])=>f.nombre+' · '+f.w+' × '+f.h+(f.nombre==='Impresión A4' ? ' · 300 ppp' : '')));
    if (cuenta.premium) opciones.selectedIndex = formatos.findIndex(([id])=>id===panel.formato);
    else {
      opciones.add(new Option('Formatos de descarga · Premium',''),0);
      opciones.selectedIndex = 0;
    }
    opciones.onchange = ()=>{
      if (!cuenta.premium) {
        opciones.selectedIndex = 0;
        return suscribir();
      }
      const id = formatos[opciones.selectedIndex][0];
      memoria.guardar();
      baseFormato ??= { formato:panel.formato, manual:panel.manual, capas:elementos.map(e=>({...e})) };
      elementos.forEach((e,i)=>Object.assign(e,{escalaTexto:undefined},baseFormato.capas[i]));
      panel.formato = baseFormato.formato;
      panel.manual = baseFormato.manual;
      if (panel.formato !== id) cambiarFormato(panel,id);
      preparar(canvas,id);
      marcar();
      ir(paso);
    };
    grupo.append(opciones);
    return grupo;
  }

  function pintar() {
    dibujar(canvas,elementos,fotos,paso === 6 ? null : elegido);
    if (paso!==6) actualizarCasillas?.();
  }
  function elegir(e) {
    bandeja.hidden = true;
    elegido = e;
    controles();
    pintar();
  }
  let repintado, actualizarPrincipal;
  function mover() {
    baseFormato = null;
    panel.manual = true;
    marcar();
    actualizarPrincipal?.();
    const rango = herramientas.querySelector('input[aria-label="Tamaño"]');
    if (rango) rango.value = elegido.foto ? elegido.w : elegido.tamano;
    if (!repintado) repintado = requestAnimationFrame(() => {
      repintado = null;
      pintar();
    });
  }
  function editarElemento(e) {
    if (e.codigo) return;
    if (e.foto) seleccionarFoto(e);
    else texto(e);
  }
  arrastrar(canvas,()=>paso === 6 ? [] : elementos,()=>elegido,elegir,mover,editarElemento,()=>anchoPanel(panel.formato),memoria.guardar);
  function actualizar(e,plegar = true) {
    if (plegar) vista.querySelector('.v-acompanar')?.removeAttribute('open');
    baseFormato = null;
    marcar();
    if (!panel.manual) aplicarEstilo(panel.estilo);
    elegir(e);
  }
  function agregar(e) {
    e.id ||= crypto.randomUUID();
    if (panel.manual) {
      const ancho = anchoPanel(panel.formato);
      if (e.foto) {
        const foto = fotos.get(e.foto);
        const escala = Math.min(ancho*.66/foto.width,1060/foto.height);
        e.w = foto.width*escala;
        e.h = foto.height*escala;
      } else {
        e.w = Math.min(980,ancho*.85);
        e.tamano = 62;
        e.h = 114;
      }
      situar(e,elementos,ancho);
    }
    elementos.push(e);
  }
  function seleccionarFoto(e,casilla) {
    // No esperar a IndexedDB antes del clic. El selector requiere el gesto original.
    guardarBorrador().catch(()=>{estado.textContent='Borrador pendiente de guardar.';});
    reemplazo = e;
    destino = casilla;
    subir.multiple = !e && !casilla;
    subir.value = '';
    subir.click();
  }
  function encajar(e,ancho=e.w,alto=e.h) {
    const foto = regionFoto(e,fotos);
    const escala = Math.min(ancho/foto.width,alto/foto.height);
    e.x += (e.w-foto.width*escala)/2;
    e.y += (e.h-foto.height*escala)/2;
    e.w = foto.width*escala;
    e.h = foto.height*escala;
    e.completa = true;
  }
  function recortar(e) {
    abrirRecorte(vista,e,fotos.get(e.foto),recorte=>{
      if (!e.recorte && !recorte) return;
      if (e.recorte && recorte && ['x','y','w','h'].every(k=>Math.abs(e.recorte[k]-recorte[k])<1e-8)) return;
      // Usar de nuevo el marco disponible al deshacer, sin encoger la pieza
      // en cada recorte. Si se escaló a mano, respetar esa misma escala.
      memoria.guardar();
      const factor = e.marcoOriginal ? e.w/e.marcoOriginal.anchoAplicado : 1;
      const ancho = e.marcoOriginal ? e.marcoOriginal.ancho*factor : e.w;
      const alto = e.marcoOriginal ? e.marcoOriginal.alto*factor : e.h;
      e.recorteAnterior = e.recorte ?? null;
      e.recorte = recorte;
      if (panel.manual) {
        encajar(e,ancho,alto);
        e.marcoOriginal = recorte ? {ancho,alto,anchoAplicado:e.w} : null;
      }
      actualizar(e);
    });
  }
  subir.onchange = async () => {
    ocupado = vista.inert = true;
    estado.textContent = 'Preparando imágenes…';
    try {
      const nuevas = [];
      for (const archivo of subir.files) {
        const foto = await incorporar(archivo);
        fotos.set(foto,await imagen(foto));
        nuevas.push({foto,completa:true});
      }
      if (!nuevas.length) return;
      memoria.guardar();
      if (destino) {
        // La nueva foto es una capa normal. Conservar todas las posiciones actuales.
        const item = nuevas[0];
        panel.manual = true;
        elementos.push({...item,...destino,id:crypto.randomUUID(),marco:6,
          recorte:recorteCentrado(destino,fotos.get(item.foto))});
      } else if (reemplazo) {
        reemplazo.foto = nuevas[0].foto;
        delete reemplazo.recorte;
        delete reemplazo.recorteAnterior;
        delete reemplazo.marcoOriginal;
        if (panel.manual) encajar(reemplazo);
      } else {
        if (!elementos.length) panel.manual = false;
        nuevas.forEach(agregar);
      }
      actualizar(reemplazo || (libre ? elementos.at(-1) : null),!destino);
      estado.textContent = '';
    } catch { aviso('No se pudo abrir la imagen. Prueba con una foto JPEG, PNG o WebP.'); }
    finally { ocupado = vista.inert = false; }
  };
  function texto(e) {
    const dialogo = nodo('dialog','','v-texto');
    const estilo = nodo('select');
    estilo.add(new Option('Según la composición',''));
    for (const [id,label] of Object.entries(formatos)) estilo.add(new Option(label,id));
    estilo.value = e?.formato || '';
    const alinear = nodo('select');
    for (const [id,label] of Object.entries({left:'Izquierda',center:'Centro',right:'Derecha'})) alinear.add(new Option(label,id));
    alinear.value = e?.alineacion || 'center';
    const pesos = ['Automática','Ligera','Regular','Media','Seminegrita','Negrita'];
    const tipografia = selector('Tipografía Outfit',pesos);
    const valores = [null,300,400,500,600,700];
    tipografia.selectedIndex = valores.indexOf(e?.peso || null);
    const fuente = nodo('label','Tipografía · Outfit');
    fuente.append(tipografia);
    const colores = ['', '#092967','#a07931','#fff','#272c38'];
    const color = selector('Color del texto',['Automático','Azul marino','Dorado','Blanco','Grafito']);
    color.selectedIndex = colores.indexOf(e?.color || '');
    const tinta = nodo('label','Color');
    tinta.append(color);
    const detalles = nodo('details');
    detalles.append(nodo('summary','Tipografía y color'),fuente,tinta);
    const formatoTexto = nodo('label','Estilo del texto');
    const alineacion = nodo('label','Alineación');
    formatoTexto.append(estilo);
    alineacion.append(alinear);
    const anchoTexto = nodo('label','Ancho del texto');
    const ancho = nodo('input');
    ancho.type = 'range';
    ancho.min = 140;
    ancho.max = anchoPanel(panel.formato);
    ancho.value = e?.w || 880;
    anchoTexto.append(ancho);
    anchoTexto.hidden = !e;
    const campo = nodo('textarea');
    campo.rows = 3;
    campo.setAttribute('aria-label','Texto de la frase');
    campo.placeholder = 'Una frase, una intención o una cifra…';
    campo.value = e?.texto || '';
    const aceptar = principal(e ? 'Aplicar' : 'Añadir',()=>{
      if (!campo.value.trim()) return campo.focus();
      memoria.guardar();
      const item = e || {};
      item.texto = campo.value.trim();
      const cambiaFormato = item.formato !== estilo.value;
      item.formato = estilo.value;
      item.alineacion = alinear.value;
      item.color = colores[color.selectedIndex];
      item.peso = valores[tipografia.selectedIndex];
      if (e && panel.manual && estilo.value && cambiaFormato) {
        item.tamano = {titulo:94,secundario:46,dorado:58,blanco:62,marfil:62}[estilo.value];
      }
      if (!e) {
        agregar(item);
        if (panel.manual && item.formato === 'titulo') item.tamano = 94;
        if (panel.manual && item.formato === 'secundario') item.tamano = 46;
      }
      if (e && Math.abs(e.w-ancho.valueAsNumber) > .5) {
        panel.manual = true;
        item.x += (item.w-ancho.valueAsNumber)/2;
        item.w = ancho.valueAsNumber;
      }
      actualizar(item);
      dialogo.close();
    });
    dialogo.append(nodo('h2',e ? 'Editar texto' : 'Añadir texto'),campo,formatoTexto,alineacion,anchoTexto,detalles,aceptar,accion('Cancelar',()=>dialogo.close()));
    vista.append(dialogo);
    dialogo.onclose = () => dialogo.remove();
    dialogo.showModal();
    campo.focus();
  }
  function controles() {
    const palabras = !libre && paso===4;
    const vacio = !elementos.length && mapa.hidden && !palabras;
    zona.classList.toggle('v-sin-capas',!elementos.length);
    zona.classList.toggle('v-palabras',palabras);
    zona.classList.toggle('v-vacia',vacio);
    herramientas.replaceChildren();
    if (paso === 6) return;
    if (palabras) {
      if (!elegido) misPalabras();
      const opciones = nodo('div','','v-palabras-opciones');
      opciones.append(accion('Escribir una frase',()=>texto()),accion('Elegir un decreto',decretos),
        accion('Añadir un código',codigos));
      herramientas.append(opciones);
    }
    const acciones = nodo('div','','v-insertar');
    if (libre || (!palabras && mapa.hidden)) {
      acciones.append(accion('＋ Fotos',()=>seleccionarFoto()),accion('＋ Texto',()=>texto()));
    }
    if (!libre && elegido) acciones.append(accion('Listo',()=>elegir(null)));
    actualizarPrincipal = null;
    if (elegido?.foto && !elegido.codigo) {
      const fotosPanel = elementos.filter(item => item.foto && !item.codigo);
      if (fotosPanel.length > 1) {
        let mayor;
        const destacar = accion('Principal',()=>{
          memoria.guardar();
          for (const campo of ['foto','recorte','recorteAnterior']) {
            [mayor[campo],elegido[campo]] = [elegido[campo],mayor[campo]];
          }
          delete mayor.marcoOriginal;
          delete elegido.marcoOriginal;
          if (panel.manual) {
            encajar(mayor);
            encajar(elegido);
          }
          actualizar(mayor);
        });
        actualizarPrincipal = () => {
          mayor = fotosPanel.reduce((a,b) => a.w*a.h >= b.w*b.h ? a : b);
          destacar.disabled = mayor === elegido;
        };
        actualizarPrincipal();
        destacar.title = 'Colocar esta foto en el marco más grande';
        acciones.append(destacar);
      }
    }
    if (elegido?.foto && !elegido.codigo) acciones.append(accion('Recortar',()=>recortar(elegido),'v-recortar'));
    if (elementos.length && (libre || elegido)) acciones.append(accion('Estilo',()=>{
      volverAlPaso = paso;
      elegirEstilo();
    }));
    if (vacio) {
      acciones.prepend(nodo('p','Elige una o varias fotos para tu panel.'));
    }
    if (acciones.childElementCount) herramientas.append(acciones);
    if (libre || elegido) {
      const extras = nodo('details','','v-extras');
      const grupo = nodo('div','','v-opciones');
      if (!palabras) grupo.append(accion('Decretos',decretos),accion('Códigos de manifestación',codigos));
      if (!libre && !mapa.hidden) grupo.append(accion('＋ Fotos',()=>seleccionarFoto()),accion('＋ Texto',()=>texto()));
      if (libre) grupo.append(accion('Guía de composición',()=>{
        abrirHerramienta('Guía de composición',caja=>caja.append(opcionesMapa(panel,refrescarMapa)));
      }));
      grupo.append(formatoSalida());
      extras.append(nodo('summary','Más herramientas'),grupo);
      extras.ontoggle = ()=>{
        if (extras.open) extras.scrollIntoView({block:'nearest'});
      };
      herramientas.append(extras);
    }
    if (!elegido) {
      if (!libre && !palabras && elementos.length) {
        herramientas.append(nodo('small','Toca una foto para editarla.'));
      }
      return;
    }
    const e = elegido;
    const ajuste = nodo('div','','v-ajuste');
    const lista = nodo('select');
    lista.setAttribute('aria-label','Seleccionar elemento');
    let numero = 0;
    elementos.forEach((item,i)=>lista.add(new Option(item.codigo ? item.nombre : item.foto ? 'Foto '+(++numero) : item.texto.slice(0,24),i,false,item===e)));
    lista.onchange = () => elegir(elementos[lista.selectedIndex]);
    const tamano = nodo('input');
    tamano.type = 'range';
    tamano.setAttribute('aria-label','Tamaño');
    tamano.min = e.foto ? 50 : 18;
    tamano.max = e.foto ? Math.floor(Math.min(anchoPanel(panel.formato),1920*e.w/e.h)) : 200;
    tamano.value = e.foto ? e.w : e.tamano;
    function agrupar(rango) {
      let editando = false;
      rango.addEventListener('input',()=>{
        if (!editando) memoria.guardar();
        editando = true;
      });
      rango.onchange = rango.onblur = ()=>{editando = false;};
    }
    agrupar(tamano);
    tamano.oninput = () => {
      if (e.foto) {
        const centro = {x:e.x+e.w/2,y:e.y+e.h/2};
        escalar(e,{...e},tamano.valueAsNumber/e.w,centro,centro,anchoPanel(panel.formato));
      } else e.tamano = tamano.valueAsNumber;
      mover();
    };
    tamano.title = e.foto ? 'Tamaño de la foto' : 'Tamaño del texto';
    const escala = nodo('label','Tamaño');
    escala.append(tamano);
    ajuste.append(lista,escala);
    const capas = nodo('div','','v-capas');
    function ordenarCapa(delante) {
      memoria.guardar();
      elementos.splice(elementos.indexOf(e),1);
      if (delante) elementos.push(e);
      else elementos.unshift(e);
      mover();
      controles();
    }
    const atras = accion('Atrás',()=>ordenarCapa(false));
    atras.title = 'Enviar al fondo';
    atras.disabled = e === elementos[0];
    const delante = accion('Delante',()=>ordenarCapa(true));
    delante.title = 'Traer al frente';
    delante.disabled = e === elementos.at(-1);
    if (!e.codigo) capas.append(accion(e.foto ? 'Sustituir' : 'Editar texto',()=>editarElemento(e)));
    else {
      for (const [clave,label,max,min] of [['giro','Rotación',360,0],['opacidad','Opacidad',100,0]]) {
        const linea = nodo('label',label,'v-ajuste v-'+clave);
        const rango = nodo('input');
        rango.type = 'range';
        rango.min = min;
        rango.max = max;
        rango.value = clave==='giro' ? e.giro : e.opacidad*100;
        agrupar(rango);
        rango.oninput = ()=>{
          e[clave] = rango.valueAsNumber/(clave==='giro' ? 1 : 100);
          mover();
        };
        linea.append(rango);
        herramientas.append(linea);
      }
    }
    capas.append(atras,delante,accion('Eliminar',()=>{
        memoria.guardar();
        elementos.splice(elementos.indexOf(e),1);
        actualizar(libre ? elementos.at(-1) : null);
      }));
    herramientas.append(ajuste,capas);
    const extras = herramientas.querySelector('details');
    if (extras) herramientas.append(extras);
  }
  function datos() {
    const form = nodo('div','','v-datos');
    form.innerHTML = '<label>¿Qué quieres manifestar?<textarea rows="3" placeholder="Describe la vida que deseas…"></textarea></label>';
    const detalles = nodo('details');
    detalles.innerHTML = '<summary>Área y nombre del panel</summary><label>Área del deseo<select><option value="">Elige un área</option></select></label><label>Nombre del panel<input maxlength="120" placeholder="Mi visión"></label>';
    const area = detalles.querySelector('select');
    const nombre = detalles.querySelector('input');
    const descripcion = form.querySelector('textarea');
    for (const [id,label] of Object.entries(categorias)) area.add(new Option(label,id));
    area.value = panel.categoria;
    nombre.value = panel.nombre;
    descripcion.value = panel.deseo;
    function recoger() {
      marcar();
      Object.assign(panel,{ categoria:area.value, nombre:nombre.value, deseo:descripcion.value });
    }
    function sugerirNombre() {
      if (!nombre.value.trim() || nombre.value === categorias[panel.categoria] || nombre.value==='Mi visión') {
        nombre.value = categorias[area.value] || '';
      }
    }
    area.oninput = sugerirNombre;
    form.oninput = recoger;
    if (deseo) form.prepend(accion('Usar mi deseo de Inicio',()=>{
      area.value = ({ vitalidad:'salud', manifestar:'crecimiento' })[deseo.area] || deseo.area;
      sugerirNombre();
      descripcion.value = deseo.texto;
      recoger();
    }));
    form.prepend(nodo('h2',pasos[2]),nodo('p','Elige lo que quieres vivir, sin preocuparte todavía por cómo llegará.'),guia('deseo',cuenta));
    intencion(form,panel,marcar);
    form.append(detalles);
    return form;
  }
  function elegirEstilo() {
    const titulo = nodo('h2','Estilo del panel');
    const subtitulo = nodo('p','Elige la composición que más te guste. Después podrás personalizarla a tu manera.');
    const opciones = nodo('div','','v-estilos');
    for (const [id,nombre] of Object.entries(estilos)) {
      const boton = accion('',()=>{
        if (panel.estilo !== id || panel.manual) {
          if (panel.manual && elementos.length && !confirm('¿Reorganizar el panel? Conservarás todas las fotos y los textos. Se ajustarán sus posiciones y tamaños.')) return;
          memoria.guardar();
          panel.estilo = id;
          panel.manual = false;
          marcar();
          aplicarEstilo(id);
        }
        ir(volverAlPaso || 3);
      },'v-estilo');
      const ejemplo = nodo('img');
      ejemplo.src = new URL('./'+id+'.webp',import.meta.url);
      ejemplo.alt = '';
      boton.setAttribute('aria-pressed',String(panel.estilo === id));
      boton.append(ejemplo,nodo('strong',nombre));
      opciones.append(boton);
    }
    mostrar(barra,titulo,subtitulo,opciones);
  }
  function ir(numero, elegirMapa = false) {
    if (paso===6 && numero===3 && original && !cambios) {
      const borrador = pendientes.find(b=>b.id===panel.id);
      if (borrador) return editar(borrador,borrador.paso,true);
    }
    const abrir = numero===paso && vista.querySelector('.v-acompanar')?.open;
    if (!libre && (numero!==paso || elegirMapa)) elegido = null;
    paso = numero;
    enPlantillas = !libre && paso===3 && (elegirMapa || !panel.mapa || panel.mapa==='libre');
    volverAlPaso = null;
    bandeja.hidden = true;
    bandeja.replaceChildren();
    if (cambios) marcar();
    const total = pasos.length-1;
    etiqueta.textContent = libre ? (paso===6 ? 'Vista previa' : 'Creación libre') : 'Paso '+paso+' de '+total;
    barra.classList.toggle('v-progreso',!libre);
    barra.style.setProperty('--avance',paso/total*100+'%');
    siguiente.textContent = libre ? 'Ver mi panel' : [
      '', 'Estoy preparada', 'Crear mi panel', 'Añadir mis palabras', 'Continuar'
    ][paso] || '';
    if (paso===1) return mostrar(barra,conectar(cuenta),siguiente);
    if (paso===2) return mostrar(barra,datos(),siguiente);
    if (enPlantillas) return mostrar(barra,elegirPlantilla(panel,cuenta,id=>{
      panel.mapa = id;
      panel.verMapa = true;
      marcar();
      ir(3);
    }));
    if (paso===5) return mostrar(barra,contrato(panel,marcar,()=>ir(6)));
    zona.classList.toggle('v-previa',paso===6);
    canvas.style.cursor = '';
    canvas.style.touchAction = paso===6 ? 'auto' : 'none';
    if (paso===6) {
      controles();
      pintar();
      siguiente.textContent = libre ? 'Guardar panel' : 'Guardar mi panel';
      if (original && !cambios) {
        siguiente.textContent = pendientes.some(b=>b.id===panel.id) ? 'Continuar borrador' : 'Editar panel';
      }
      const activar = principal('Activar mi visión',()=>contemplar(vista,canvas,activacion(cuenta,suscribir),panel));
      const descargarPanel = accion(libre ? 'Descargar mi Panel Visionario' : 'Descargar',()=>descargar(panel,canvas));
      const otras = nodo('div','','v-opciones');
      otras.append(accion('Contemplar',()=>contemplar(vista,canvas)),accion('Recolocar elementos',()=>ir(3)));
      const opciones = [formatoSalida(),
        nodo('small',cuenta.premium ? 'PNG · '+canvas.width+' × '+canvas.height+' px' : 'Descarga Premium'),otras];
      herramientas.append(activar,siguiente,descargarPanel);
      if (libre) herramientas.append(...opciones);
      else {
        const detalles = nodo('details','','v-salida');
        detalles.append(nodo('summary','Más opciones'),...opciones);
        herramientas.append(detalles);
      }
      zona.replaceChildren(canvas,herramientas);
      return mostrar(barra,nodo('h2',pasos[6]),zona);
    }
    const fila = nodo('div','','v-ayuda');
    const complementos = [];
    if (libre) {
      const nombre = nodo('input');
      nombre.setAttribute('aria-label','Nombre del panel');
      nombre.maxLength = 120;
      nombre.placeholder = 'Nombre del panel';
      nombre.value = panel.nombre;
      nombre.oninput = ()=>{panel.nombre = nombre.value; marcar();};
      fila.append(nombre);
    } else {
      fila.append(acompañar(paso,panel,cuenta,abrir));
      if (paso===3) {
        const pista = pistaFotos(panel);
        if (pista) complementos.push(nodo('p',pista,'v-pista-fotos'));
        const opciones = nodo('div','','v-cambiar-plantilla');
        const alternar = accion('',()=>{
          panel.verMapa = !panel.verMapa;
          actualizarBoton();
          refrescarMapa();
        });
        function actualizarBoton() {
          alternar.textContent = panel.verMapa ? 'Ocultar guía' : 'Mostrar guía';
        }
        actualizarBoton();
        opciones.append(accion('Cambiar plantilla',()=>ir(3,true)),alternar);
        complementos.push(opciones);
      }
    }
    fila.append(memoria.barra);
    const soporte = nodo('div','','v-soporte');
    prepararMapa();
    soporte.append(canvas,mapa);
    controles();
    zona.replaceChildren(soporte,herramientas);
    mostrar(barra,fila,...complementos,bandeja,zona,subir,siguiente);
    pintar();
  }
  async function avanzar() {
    if (ocupado) return;
    if (paso===6 && original && !cambios) return ir(3);
    if (paso===2) {
      panel.categoria ||= 'otro';
      panel.nombre = panel.nombre.trim() || (panel.categoria==='otro' ? 'Mi visión' : categorias[panel.categoria]);
      return ir(3,true);
    }
    if ((paso>=4 || libre) && !elementos.length) return aviso('Añade una foto o un texto para crear tu panel.');
    if (paso<6) return ir(libre ? 6 : paso+1);
    panel.nombre = panel.nombre.trim() || 'Mi visión';
    ocupado = vista.inert = true;
    try {
      clearTimeout(temporizador);
      guardando = true;
      await cuenta.guardar({...panel,estado:'guardado'});
      activo = guardarActivo = null;
      let limpio = true;
      if (!cuenta.local) {
        try { await borradores(cuenta,panel,true); } catch { limpio = false; }
      }
      if (seccionActiva() !== 'panel') return;
      await cargar();
      if (cuenta && !estado.textContent && vista.querySelector('article')) estado.textContent = limpio ? 'Panel guardado' : 'Panel guardado. Puedes descartar el borrador.';
    } catch (error) { marcar(); aviso(error.message); }
    finally { guardando = ocupado = vista.inert = false; }
  }
  ir(paso,reanudado && original.enPlantillas);
}

function activar() {
  if (seccionActiva() !== 'panel') {
    vista.querySelector('.v-contemplar[open]')?.close();
    turno++;
    pararGuia();
    guardarActivo?.().catch(()=>{estado.textContent='Borrador pendiente de guardar.';});
    if (!activo) {
      fotos.clear();
      cuenta = null;
      vista.replaceChildren();
    }
  } else if (!activo) cargar();
}
window.addEventListener('online',()=>{
  guardarActivo?.().catch(error=>{estado.textContent='Borrador sin guardar. '+error.message;});
});
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) guardarActivo?.().catch(()=>{estado.textContent='Borrador pendiente de guardar.';});
});
document.querySelector('#contenido').addEventListener('cambioseccion',activar);
activar();
