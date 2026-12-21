import { seccionActiva } from '../navegacion.js';
import { leerDeseo } from '../inicio/datos.js';
import { nodo, boton } from '../contenido/vista-reto.js';
import { biblioteca, categorias } from './datos.js';
import { arrastrar, escalar } from './gestos.js';
import { abrirRecorte } from './recorte.js';
import { estilos, formatos, regionFoto } from './composiciones.js';
import { lienzo, imagen, incorporar, organizar, dibujar } from './lienzo.js';

const vista = document.querySelector('#vision');
const estado = document.querySelector('#vision-estado');
const accion = (texto, fn, clase = '') => boton(texto, fn, clase);
const principal = (texto, fn) => accion(texto, fn, 'accion');
let cuenta, deseo, activo, turno = 0;
const fotos = new Map();

function mostrar(...nodos) {
  vista.replaceChildren(...nodos);
  estado.textContent = '';
  window.scrollTo(0,0);
}
function aviso(texto) {
  estado.textContent = texto;
  estado.scrollIntoView({ block:'nearest' });
}
// La galería y el último paso ya tienen el lienzo limpio a resolución completa.
function descargar(panel,salida) {
  salida.toBlob(blob => {
    if (!blob) return aviso('No se pudo crear la imagen. Inténtalo otra vez.');
    const a = nodo('a');
    a.href = URL.createObjectURL(blob);
    a.download = panel.nombre + '.png';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href),60000);
  }, 'image/png');
}

async function cargar() {
  const actual = ++turno;
  mostrar(nodo('p','Abriendo tus paneles…'));
  try {
    const [datos, inicio] = await Promise.all([biblioteca(), leerDeseo(), document.fonts.load('600 52px Outfit')]);
    if (actual !== turno) return;
    fotos.clear();
    cuenta = datos;
    deseo = inicio;
    for (const panel of cuenta.paneles) {
      for (const e of panel.elementos) {
        if (e.foto) {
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

function galeria() {
  activo = null;
  const intro = nodo('p','Da forma a la vida que deseas experimentar. Reúne imágenes, palabras e intenciones que representen tus deseos y mantén presente la visión de aquello que quieres manifestar.', 'v-intro');
  const lista = nodo('div','','v-galeria');
  for (const panel of cuenta.paneles) {
    const ficha = nodo('article');
    const miniatura = lienzo();
    dibujar(miniatura,panel.elementos,fotos);
    const ver = accion('', () => editar(panel,6), 'v-mini');
    ver.setAttribute('aria-label','Vista previa de ' + panel.nombre);
    ver.append(miniatura);
    ficha.append(ver,nodo('h2',panel.nombre),nodo('small',categorias[panel.categoria]),
      accion('Editar',()=>editar(panel,5)),accion('Descargar mi Panel Visionario',()=>descargar(panel,miniatura)));
    lista.append(ficha);
  }
  if (!lista.childElementCount) {
    const plantilla = nodo('div','','v-plantilla');
    plantilla.setAttribute('aria-hidden','true');
    plantilla.innerHTML = '<i></i><i></i><i></i><i></i>';
    lista.append(plantilla);
  }
  const crear = principal('Crear mi Panel Visionario', () => {
    if (cuenta.paneles.length && !cuenta.premium) {
      const dialogo = nodo('dialog','','v-premium');
      dialogo.append(nodo('h2','Un panel para cada deseo'),
        nodo('p','Con la suscripción anual podrás crear todos los paneles que quieras. Puedes seguir editando y descargando tu primer panel.'),
        principal('Volver a mis paneles',()=>dialogo.close()));
      vista.append(dialogo);
      dialogo.onclose = () => dialogo.remove();
      dialogo.showModal();
    } else editar();
  });
  mostrar(intro,lista,crear,nodo('small', cuenta.local ?
    'Guardado en este navegador. Quien use este perfil podrá ver tu panel.' : 'Guardado en tu cuenta.'));
}

function editar(original, paso = 1) {
  const panel = original ? structuredClone(original) : {
    id: cuenta.paneles.length ? crypto.randomUUID() : 'principal',
    propietario: cuenta.propietario, creado:new Date().toISOString(),
    nombre:'', categoria:'', deseo:'', elementos:[], manual:false
  };
  activo = panel;
  const elementos = panel.elementos;
  const canvas = lienzo();
  const originales = new Set(fotos.keys());
  const herramientas = nodo('div','','v-herramientas');
  const zona = nodo('div','','v-zona');
  const siguiente = principal('Continuar', avanzar);
  const anterior = accion('Volver',()=>{
    if (paso === 1) return salir();
    ir(paso === 2 && volverAComposicion ? 5 : paso-1);
  });
  const cerrar = accion('Cerrar',salir);
  const barra = nodo('div','','v-barra');
  const etiqueta = nodo('strong');
  barra.append(anterior,etiqueta,cerrar);
  const subir = nodo('input');
  subir.type = 'file';
  subir.accept = 'image/*';
  subir.hidden = true;
  let volverAComposicion = false;
  let elegido = elementos.at(-1), reemplazo, cambios = false, ocupado = false;
  function salir() {
    if (ocupado || (cambios && !confirm('¿Salir sin guardar los cambios?'))) return;
    for (const foto of fotos.keys()) {
      if (!originales.has(foto)) fotos.delete(foto);
    }
    galeria();
  }
  function pintar() {
    dibujar(canvas,elementos,fotos,paso === 6 ? null : elegido);
  }
  function elegir(e) {
    elegido = e;
    controles();
    pintar();
  }
  let repintado, actualizarPrincipal;
  function mover() {
    cambios = panel.manual = true;
    actualizarPrincipal?.();
    const rango = herramientas.querySelector('input[type=range]');
    if (rango) rango.value = elegido.foto ? elegido.w : elegido.tamano;
    if (!repintado) repintado = requestAnimationFrame(() => {
      repintado = null;
      pintar();
    });
  }
  function editarElemento(e) {
    if (e.foto) seleccionarFoto(e);
    else texto(e);
  }
  arrastrar(canvas,()=>paso === 6 ? [] : elementos,()=>elegido,elegir,mover,editarElemento);
  function actualizar(e) {
    cambios = true;
    if (!panel.manual) organizar(elementos,panel.estilo,fotos);
    elegir(e);
  }
  function agregar(e) {
    if (panel.manual) {
      // Escalonar las nuevas piezas sin alterar ninguna posición ya elegida.
      const n = elementos.length;
      if (e.foto) {
        const foto = fotos.get(e.foto);
        const escala = Math.min(580/foto.width,760/foto.height);
        e.w = foto.width*escala;
        e.h = foto.height*escala;
        e.x = n%2 ? 80 : 1000-e.w;
      } else {
        e.x = 100;
        e.w = 880;
        e.tamano = 62;
      }
      e.y = 160 + (n*340)%970;
    }
    elementos.push(e);
  }
  function seleccionarFoto(e) {
    reemplazo = e;
    subir.multiple = !e;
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
      if (reemplazo) {
        reemplazo.foto = nuevas[0].foto;
        delete reemplazo.recorte;
        delete reemplazo.recorteAnterior;
        delete reemplazo.marcoOriginal;
        if (panel.manual) encajar(reemplazo);
      } else nuevas.forEach(agregar);
      actualizar(reemplazo || nuevas.at(-1));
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
    const formatoTexto = nodo('label','Estilo del texto');
    const alineacion = nodo('label','Alineación');
    formatoTexto.append(estilo);
    alineacion.append(alinear);
    const anchoTexto = nodo('label','Ancho del texto');
    const ancho = nodo('input');
    ancho.type = 'range';
    ancho.min = 140;
    ancho.max = 1080;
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
      const item = e || {};
      item.texto = campo.value.trim();
      const cambiaFormato = item.formato !== estilo.value;
      item.formato = estilo.value;
      item.alineacion = alinear.value;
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
    dialogo.append(nodo('h2',e ? 'Editar texto' : 'Añadir texto'),campo,formatoTexto,alineacion,anchoTexto,aceptar,accion('Cancelar',()=>dialogo.close()));
    vista.append(dialogo);
    dialogo.onclose = () => dialogo.remove();
    dialogo.showModal();
    campo.focus();
  }
  function controles() {
    zona.classList.toggle('v-vacia',!elementos.length);
    herramientas.replaceChildren();
    if (paso === 6) return;
    const acciones = nodo('div','','v-insertar');
    if (paso === 3 || paso === 5) acciones.append(accion('＋ Fotos',()=>seleccionarFoto()));
    if (paso === 4 || paso === 5) acciones.append(accion('＋ Texto',()=>texto()));
    actualizarPrincipal = null;
    if (elegido?.foto && (paso === 3 || paso === 5)) {
      const fotosPanel = elementos.filter(item => item.foto);
      if (fotosPanel.length > 1) {
        let mayor;
        const destacar = accion('Principal',()=>{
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
    if (elegido?.foto) acciones.append(accion('Recortar',()=>recortar(elegido),'v-recortar'));
    if (paso === 5) acciones.append(accion('Estilo',()=>{
      volverAComposicion = true;
      ir(2);
    }));
    if (!elementos.length && paso !== 5) {
      acciones.prepend(nodo('p',paso === 3 ? 'Elige una o varias fotos para tu panel.' : 'Añade una frase o una intención.'));
    }
    herramientas.append(acciones);
    if (!elegido) return;
    const e = elegido;
    const ajuste = nodo('div','','v-ajuste');
    const lista = nodo('select');
    lista.setAttribute('aria-label','Seleccionar elemento');
    let numero = 0;
    elementos.forEach((item,i)=>lista.add(new Option(item.foto ? 'Foto '+(++numero) : item.texto.slice(0,24),i,false,item===e)));
    lista.onchange = () => elegir(elementos[lista.selectedIndex]);
    const tamano = nodo('input');
    tamano.type = 'range';
    tamano.setAttribute('aria-label','Tamaño');
    tamano.min = e.foto ? 50 : 18;
    tamano.max = e.foto ? Math.floor(Math.min(1080,1920*e.w/e.h)) : 200;
    tamano.value = e.foto ? e.w : e.tamano;
    tamano.oninput = () => {
      if (e.foto) {
        escalar(e,{...e},tamano.valueAsNumber/e.w,{x:e.x+e.w/2,y:e.y+e.h/2});
      } else e.tamano = tamano.valueAsNumber;
      mover();
    };
    tamano.title = e.foto ? 'Tamaño de la foto' : 'Tamaño del texto';
    const escala = nodo('label','Tamaño');
    escala.append(tamano);
    ajuste.append(lista,escala);
    const capas = nodo('div','','v-capas');
    function ordenarCapa(delante) {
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
    capas.append(accion(e.foto ? 'Sustituir' : 'Editar texto',()=>editarElemento(e)),
      atras,delante,accion('Eliminar',()=>{
        elementos.splice(elementos.indexOf(e),1);
        actualizar(elementos.at(-1));
      }));
    herramientas.append(ajuste,capas);
  }
  function datos() {
    const form = nodo('div','','v-datos');
    form.innerHTML = '<label>Área del deseo<select><option value="">Elige un área</option></select></label><label>Nombre del panel<input maxlength="120" placeholder="Mi visión"></label><label>Mi deseo<textarea rows="4" placeholder="Describe la vida que deseas…"></textarea></label>';
    const area = form.querySelector('select');
    const nombre = form.querySelector('input');
    const descripcion = form.querySelector('textarea');
    for (const [id,label] of Object.entries(categorias)) area.add(new Option(label,id));
    area.value = panel.categoria;
    nombre.value = panel.nombre;
    descripcion.value = panel.deseo;
    function recoger() {
      cambios = true;
      Object.assign(panel,{ categoria:area.value, nombre:nombre.value, deseo:descripcion.value });
    }
    form.oninput = recoger;
    if (deseo) form.prepend(accion('Usar mi deseo de Inicio',()=>{
      area.value = ({ vitalidad:'salud', manifestar:'crecimiento' })[deseo.area] || deseo.area;
      descripcion.value = deseo.texto;
      recoger();
    }));
    return form;
  }
  function elegirEstilo() {
    const titulo = nodo('h2','¿Cómo quieres crear tu Panel Visionario?');
    const subtitulo = nodo('p','Elige el estilo que mejor represente tu visión. Podrás personalizarlo después.');
    const opciones = nodo('div','','v-estilos');
    for (const [id,nombre] of Object.entries(estilos)) {
      const boton = accion('',()=>{
        if (panel.estilo !== id || volverAComposicion) {
          if (panel.manual && elementos.length && !confirm('¿Reorganizar el panel? Conservarás todas las fotos y los textos. Se ajustarán sus posiciones y tamaños.')) return;
          panel.estilo = id;
          panel.manual = false;
          cambios = true;
          organizar(elementos,id,fotos);
        }
        ir(volverAComposicion ? 5 : 3);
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
  function ir(numero) {
    paso = numero;
    etiqueta.textContent = paso+' de 6 · '+['Deseo','Estilo','Imágenes','Textos','Composición','Vista previa'][paso-1];
    siguiente.textContent = paso === 6 ? 'Guardar panel' : 'Continuar';
    if (paso !== 2) volverAComposicion = false;
    if (paso === 1) return mostrar(barra,datos(),siguiente);
    if (paso === 2) return elegirEstilo();
    zona.replaceChildren(canvas,herramientas);
    mostrar(barra,zona,subir,siguiente);
    zona.classList.toggle('v-previa',paso === 6);
    canvas.style.cursor = '';
    canvas.style.touchAction = paso === 6 ? 'auto' : 'none';
    if (paso !== 6) vista.append(nodo('small','Arrastra para mover, usa las esquinas o dos dedos para ajustar el tamaño y toca dos veces para editar.'));
    controles();
    pintar();
    if (paso === 6) {
      herramientas.append(accion('Descargar mi Panel Visionario',()=>descargar(panel,canvas)),
        nodo('small','PNG · 1080 × 1920 px'));
      vista.append(nodo('small','Guarda tu Panel Visionario y tenlo siempre presente.'));
      if (original && !cambios) siguiente.textContent = 'Editar panel';
    }
  }
  async function avanzar() {
    if (ocupado) return;
    if (paso === 6 && original && !cambios) return ir(5);
    if (paso === 1) {
      if (!panel.categoria) return aviso('Elige el área de tu deseo.');
      panel.nombre = panel.nombre.trim() || categorias[panel.categoria];
    }
    if (paso >= 4 && !elementos.length) return aviso('Añade una foto o un texto para crear tu panel.');
    if (paso < 6) return ir(paso+1);
    ocupado = vista.inert = true;
    try {
      await cuenta.guardar(panel);
      activo = null;
      if (seccionActiva() !== "descubre") return;
      await cargar();
      if (cuenta && !estado.textContent && vista.querySelector('article')) estado.textContent = 'Panel guardado';
    } catch (error) { aviso(error.message); }
    finally { ocupado = vista.inert = false; }
  }
  ir(paso);
}

function activar() {
  if (seccionActiva() !== 'descubre') {
    turno++;
    if (!activo) {
      fotos.clear();
      cuenta = null;
      vista.replaceChildren();
    }
  } else if (!activo) cargar();
}
document.querySelector('#contenido').addEventListener('cambioseccion',activar);
activar();
