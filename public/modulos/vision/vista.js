import { seccionActiva } from '../navegacion.js';
import { leerDeseo } from '../inicio/datos.js';
import { nodo, boton } from '../contenido/vista-reto.js';
import { biblioteca, categorias } from './datos.js';
import { lienzo, imagen, incorporar, organizar, limitar, dibujar, arrastrar } from './lienzo.js';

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
    const ver = accion('', () => editar(panel,5), 'v-mini');
    ver.setAttribute('aria-label','Vista previa de ' + panel.nombre);
    ver.append(miniatura);
    ficha.append(ver,nodo('h2',panel.nombre),nodo('small',categorias[panel.categoria]),
      accion('Editar',()=>editar(panel,4)),accion('Descargar PNG',()=>descargar(panel,miniatura)));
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
  const anterior = accion('Volver',()=>paso === 1 ? salir() : ir(paso-1));
  const cerrar = accion('Cerrar',salir);
  const barra = nodo('div','','v-barra');
  const etiqueta = nodo('strong');
  barra.append(anterior,etiqueta,cerrar);
  const subir = nodo('input');
  subir.type = 'file';
  subir.accept = 'image/*';
  subir.hidden = true;
  let elegido = elementos.at(-1), reemplazo, cambios = false, ocupado = false;
  function salir() {
    if (ocupado || (cambios && !confirm('¿Salir sin guardar los cambios?'))) return;
    for (const foto of fotos.keys()) {
      if (!originales.has(foto)) fotos.delete(foto);
    }
    galeria();
  }
  function pintar() {
    dibujar(canvas,elementos,fotos,paso === 5 ? null : elegido);
  }
  function elegir(e) {
    elegido = e;
    controles();
    pintar();
  }
  let repintado;
  function mover() {
    cambios = panel.manual = true;
    if (!repintado) repintado = requestAnimationFrame(() => {
      repintado = null;
      pintar();
    });
  }
  arrastrar(canvas,()=>paso === 5 ? [] : elementos,elegir,mover);
  function actualizar(e) {
    cambios = true;
    if (!panel.manual) organizar(elementos);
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
  subir.onchange = async () => {
    ocupado = vista.inert = true;
    estado.textContent = 'Preparando imágenes…';
    try {
      const nuevas = [];
      for (const archivo of subir.files) {
        const foto = await incorporar(archivo);
        fotos.set(foto,await imagen(foto));
        nuevas.push({foto});
      }
      if (!nuevas.length) return;
      if (reemplazo) reemplazo.foto = nuevas[0].foto;
      else nuevas.forEach(agregar);
      actualizar(reemplazo || nuevas.at(-1));
      estado.textContent = '';
    } catch { aviso('No se pudo abrir la imagen. Prueba con una foto JPEG, PNG o WebP.'); }
    finally { ocupado = vista.inert = false; }
  };
  function texto(e) {
    const dialogo = nodo('dialog');
    const campo = nodo('textarea');
    campo.rows = 4;
    campo.placeholder = 'Una frase, una intención o una cifra…';
    campo.value = e?.texto || '';
    const aceptar = principal(e ? 'Aplicar' : 'Añadir',()=>{
      if (!campo.value.trim()) return campo.focus();
      const item = e || {};
      item.texto = campo.value.trim();
      if (!e) agregar(item);
      actualizar(item);
      dialogo.close();
    });
    dialogo.append(nodo('h2',e ? 'Editar texto' : 'Añadir texto'),campo,aceptar,accion('Cancelar',()=>dialogo.close()));
    vista.append(dialogo);
    dialogo.onclose = () => dialogo.remove();
    dialogo.showModal();
    campo.focus();
  }
  function controles() {
    zona.classList.toggle('v-vacia',!elementos.length);
    herramientas.replaceChildren();
    if (paso === 5) return;
    const acciones = nodo('div','','v-insertar');
    if (paso === 2 || paso === 4) acciones.append(accion('＋ Fotos',()=>seleccionarFoto()));
    if (paso === 3 || paso === 4) acciones.append(accion('＋ Texto',()=>texto()));
    let actualizarPrincipal;
    if (elegido?.foto && (paso === 2 || paso === 4)) {
      const fotosPanel = elementos.filter(item => item.foto);
      if (fotosPanel.length > 1) {
        let mayor;
        const destacar = accion('Principal',()=>{
          [mayor.foto,elegido.foto] = [elegido.foto,mayor.foto];
          cambios = true;
          elegir(mayor);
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
    if (paso === 4) acciones.append(accion('Ordenar',()=>{
      if (panel.manual && elementos.length && !confirm('¿Volver a la composición automática? Se reajustarán los tamaños y las posiciones.')) return;
      panel.manual = false;
      actualizar(elegido);
    }));
    if (!elementos.length && paso !== 4) {
      acciones.prepend(nodo('p',paso === 2 ? 'Elige una o varias fotos para tu panel.' : 'Añade una frase o una intención.'));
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
    tamano.min = e.foto ? 50 : 22;
    tamano.max = e.foto ? Math.floor(Math.min(1080,1920*e.w/e.h)) : 155;
    tamano.value = e.foto ? e.w : e.tamano;
    tamano.oninput = () => {
      if (e.foto) {
        const w = tamano.valueAsNumber, h = w*e.h/e.w;
        e.x += (e.w-w)/2;
        e.y += (e.h-h)/2;
        Object.assign(e,{w,h});
        actualizarPrincipal?.();
      } else e.tamano = tamano.valueAsNumber;
      limitar(e);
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
    capas.append(accion(e.foto ? 'Sustituir' : 'Editar texto',()=>e.foto ? seleccionarFoto(e) : texto(e)),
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
  function ir(numero) {
    paso = numero;
    etiqueta.textContent = paso+' de 5 · '+['Deseo','Imágenes','Textos','Composición','Vista previa'][paso-1];
    siguiente.textContent = paso === 5 ? 'Guardar panel' : 'Continuar';
    if (paso === 1) return mostrar(barra,datos(),siguiente);
    zona.replaceChildren(canvas,herramientas);
    mostrar(barra,zona,subir,siguiente);
    zona.classList.toggle('v-previa',paso === 5);
    canvas.style.touchAction = paso === 5 ? 'auto' : 'none';
    if (paso !== 5) vista.append(nodo('small','Toca un elemento para seleccionarlo y arrástralo para moverlo.'));
    controles();
    pintar();
    if (paso === 5) {
      herramientas.append(accion('Descargar PNG',()=>descargar(panel,canvas)));
      if (original && !cambios) siguiente.textContent = 'Editar panel';
    }
  }
  async function avanzar() {
    if (ocupado) return;
    if (paso === 5 && original && !cambios) return ir(4);
    if (paso === 1) {
      if (!panel.categoria) return aviso('Elige el área de tu deseo.');
      panel.nombre = panel.nombre.trim() || categorias[panel.categoria];
    }
    if (paso >= 3 && !elementos.length) return aviso('Añade una foto o un texto para crear tu panel.');
    if (paso < 5) return ir(paso+1);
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
