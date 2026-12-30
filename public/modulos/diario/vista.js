import { usuaria } from '../cuenta.js';
import { nodo, boton as crearBoton } from '../contenido/vista-reto.js';
import { abrirLocal, abrirAnterior } from './datos.js';
import { modalidades } from './modalidades.js';
import { seccionActiva } from '../navegacion.js';

const boton = (texto, accion, clase = '') => crearBoton(texto, accion, clase);
const diario = document.querySelector('#diario');
const vista = diario.querySelector('#diario-vista');
const aviso = diario.querySelector('#diario-aviso');
const titulo = diario.querySelector('h1');
const dos = numero => String(numero).padStart(2, '0');
const fecha = (d = new Date()) => [d.getFullYear(), dos(d.getMonth()+1), dos(d.getDate())].join('-');
const local = dia => new Date(dia + 'T12:00:00');
const formato = (dia, opciones) => local(dia).toLocaleDateString('es-ES', opciones);
const completa = dia => formato(dia, { dateStyle: 'long' });
const icono = trazo => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + trazo + '"/></svg>';
let sesion, mes, seleccion, retoPendiente;
document.addEventListener('diario-reto',({detail})=>{
  retoPendiente=detail;
  if(sesion?.protegido) iniciar();
  else if(sesion) abrirReto();
});
function abrirReto(){
  const {clave,pregunta}=retoPendiente;
  retoPendiente=null;
  editar(null,{tipo:'libre',fecha:fecha(),clave:'reto-'+clave,pregunta});
}
let generacion = 0, reintentar;
window.addEventListener('online',()=>reintentar?.());

function pantalla(editando = false) {
  generacion++;
  reintentar=null;
  aviso.textContent = '';
  titulo.hidden = editando;
  vista.replaceChildren();
  if (seccionActiva() === 'diario') window.scrollTo(0, 0);
}

async function iniciar() {
  sesion?.cerrar?.();
  sesion = null;
  seleccion = null;
  mes = fecha().slice(0,7);
  pantalla();
  const turno = generacion;
  try {
    const local = await abrirLocal();
    if (turno !== generacion) return local.cerrar?.();
    sesion = local;
    if(retoPendiente)return abrirReto();
    calendario();
  } catch {
    aviso.textContent = 'No se pudo abrir tu diario. Comprueba la conexión e inténtalo de nuevo.';
    vista.append(boton('Reintentar', iniciar));
  }
}

function accesoAnterior() {
  pantalla();
  const turno = generacion;
  const form = nodo('form', '', 'd-acceso');
  form.innerHTML = `
    <h2>Diario anterior</h2>
    <label>Nombre del diario<input name="cuenta" required maxlength="80" autocomplete="username"></label>
    <label>Contraseña<input name="clave" type="password" required autocomplete="current-password"></label>
    <button class="d-oro">Abrir diario</button>`;
  form.append(boton('Volver al calendario', iniciar));
  form.onsubmit = async ev => {
    ev.preventDefault();
    const campos = form.elements;
    form.querySelectorAll('button').forEach(b => b.disabled = true);
    try {
      const resultado = await abrirAnterior(campos.cuenta.value, campos.clave.value);
      if (turno !== generacion) return;
      seleccion = null;
      sesion = { ...resultado, protegido: true };
      calendario();
    } catch (error) {
      if (turno === generacion) aviso.textContent = error.message;
      form.querySelectorAll('button').forEach(b => b.disabled = false);
    }
  };
  vista.append(form);
}

function calendario(mensaje = '') {
  pantalla();
  const { entradas, borradores } = sesion.datos;
  const marcados = new Set(entradas.map(e => e.fecha));
  const inicio = local(mes + '-01');
  const cabecera = nodo('div', '', 'd-mes');
  function flecha(delta) {
    const b = boton('', () => {
      const destino = local(mes + '-01');
      destino.setMonth(destino.getMonth() + delta);
      mes = fecha(destino).slice(0,7);
      seleccion = null;
      calendario();
    });
    b.innerHTML = icono(delta < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7');
    b.setAttribute('aria-label', delta < 0 ? 'Mes anterior' : 'Mes siguiente');
    return b;
  }
  cabecera.append(flecha(-1), nodo('h2', formato(fecha(inicio), {month:'long',year:'numeric'})), flecha(1));
  const grid = nodo('div', '', 'd-grid');
  for (const letra of 'LMXJVSD') grid.append(nodo('span', letra));
  for (let d = 1; inicio.getDate() === d; d++, inicio.setDate(d)) {
    const dia = fecha(inicio);
    const b = boton(String(d), () => {
      seleccion = seleccion === dia ? null : dia;
      calendario();
    });
    if (d === 1) b.style.gridColumnStart = inicio.getDay() || 7;
    b.setAttribute('aria-label', completa(dia) + (marcados.has(dia) ? ', con entradas' : ''));
    if (marcados.has(dia)) b.className = 'anotado';
    if (dia === fecha()) b.setAttribute('aria-current','date');
    b.setAttribute('aria-pressed', seleccion === dia);
    grid.append(b);
  }
  const nueva = boton('Nueva entrada ＋', () => editar(), 'd-oro');
  nueva.setAttribute('aria-label', 'Nueva entrada');
  vista.append(cabecera, grid, nueva);
  if (mensaje) {
    const confirmacion = nodo('p', mensaje, 'd-confirmacion');
    confirmacion.setAttribute('role','status');
    vista.append(confirmacion);
  }
  for (const [clave, borrador] of Object.entries(borradores)) {
    vista.append(boton('Retomar borrador · ' + modalidades[borrador.tipo].nombre + ' · ' + completa(borrador.fecha),
      () => editar(entradas.find(e => e.id === clave), {...borrador,clave}), 'd-retomar'));
  }
  vista.append(nodo('h2', 'Entradas anteriores'));
  if (seleccion) vista.append(boton(completa(seleccion) + ' · Ver todas', () => { seleccion = null; calendario(); }));
  const lista = entradas.filter(e => !seleccion || e.fecha === seleccion)
    .sort((a,b) => b.fecha.localeCompare(a.fecha) || b.creada.localeCompare(a.creada));
  if (!lista.length) vista.append(nodo('p', seleccion ? 'Este día está en blanco. Escribe una entrada para recordarlo.' :
    'Tu primera página está en blanco. Empieza con lo que quieras recordar de hoy.', 'd-vacio'));
  for (const entrada of lista) {
    const fila = boton('', () => leer(entrada), 'd-fila');
    const dia = nodo('time', String(local(entrada.fecha).getDate()));
    dia.dateTime = entrada.fecha;
    dia.append(nodo('small', formato(entrada.fecha,{month:'short'})));
    const detalle = nodo('span');
    detalle.append(nodo('strong', modalidades[entrada.tipo].nombre), nodo('small', entrada.contenido));
    fila.append(dia, detalle, nodo('span','›'));
    vista.append(fila);
  }
  if (sesion.protegido) vista.prepend(boton('Cerrar diario anterior', iniciar, 'd-cerrar'));
  if (sesion.anteriores) vista.append(boton('Abrir diario anterior', accesoAnterior, 'd-cerrar'));
}

function barra(texto, volver, accion, ejecutar) {
  const superior = nodo('div', '', 'd-barra');
  const cerrar = boton('×', volver);
  cerrar.setAttribute('aria-label','Volver al calendario');
  const principal = boton(accion, ejecutar, 'd-oro');
  superior.append(cerrar, nodo('h2', texto), principal);
  vista.append(superior);
  return principal;
}

function leer(entrada) {
  pantalla(true);
  barra('Mi entrada', () => calendario(), 'Editar', () => editar(entrada));
  const ficha = nodo('article', '', 'd-lectura');
  ficha.append(nodo('small', completa(entrada.fecha)), nodo('h2', modalidades[entrada.tipo].nombre));
  for (const {pregunta, valor} of entrada.respuestas) {
    if (!valor.trim()) continue;
    if (pregunta) ficha.append(nodo('strong', pregunta));
    ficha.append(nodo('p', valor));
  }
  vista.append(ficha);
}

function editar(original, borrador) {
  pantalla(true);
  const turno = generacion;
  const { datos, escribir } = sesion;
  const dia = original?.fecha || borrador?.fecha || seleccion || fecha();
  const tipo = original?.tipo || borrador?.tipo || 'libre';
  const clave = original?.id || borrador?.clave || dia + ':' + tipo;
  const modo = modalidades[tipo];
  const base = datos.borradores[clave] || original;
  const respuestas = structuredClone(base?.respuestas || (modo.preguntas || ['']).map(pregunta => ({ pregunta, valor: '' })));
  if(borrador?.pregunta && !base) respuestas[0].pregunta=borrador.pregunta;
  const entrada = { id: base?.id || crypto.randomUUID(), propietario: datos.propietario,
    creada: base?.creada || new Date().toISOString(), fecha: dia, tipo, respuestas };
  let estado = Promise.resolve();
  let guardando = false;
  const guardar = barra(original ? 'Editar entrada' : 'Nueva entrada', async () => {
    if (guardando) return;
    try {
      const resultado=await estado;
      if (turno === generacion) {
        if (usuaria && resultado) sesion.datos=structuredClone(resultado.valor);
        calendario();
      }
    } catch { aviso.textContent = 'No se pudo guardar el borrador. Reintenta antes de salir.'; }
  }, 'Guardar', confirmar);
  const selector = nodo('div', '', 'd-modos');
  if (!original) {
    for (const [id, opcion] of Object.entries(modalidades)) {
      const b = boton('', async () => {
        if (id === tipo || guardando) return;
        try {
          await estado;
          if (turno === generacion) editar(null, { tipo: id, fecha: dia });
        } catch { aviso.textContent = 'Revisa el almacenamiento antes de cambiar de modalidad.'; }
      });
      b.innerHTML = icono(opcion.icono);
      b.append(nodo('span', opcion.nombre));
      b.setAttribute('aria-pressed', id === tipo);
      selector.append(b);
    }
    vista.append(selector);
    const activa = selector.querySelector('[aria-pressed=true]');
    selector.scrollLeft = activa.offsetLeft - (selector.clientWidth - activa.offsetWidth)/2;
  } else vista.append(nodo('h2', modo.nombre));
  vista.append(nodo('small', completa(dia)));
  if (modo.texto) vista.append(nodo('p', modo.texto, 'd-guia'));
  const campos = nodo('div', '', 'd-campos');
  vista.append(campos);
  const indicador = nodo('small');
  vista.append(indicador);
  const copia=boton('Guardar como entrada nueva',async()=>{
    if(guardando || !entrada.contenido)return;
    guardando=vista.inert=true;
    let nueva;
    try {
      await estado.catch(()=>{});
      nueva=await abrirLocal();
      const nota={...entrada,id:crypto.randomUUID(),creada:new Date().toISOString()};
      nueva.datos.entradas.push(nota);
      const resultado=await nueva.escribir(nueva.datos);
      if(turno!==generacion)return;
      nueva.datos=structuredClone(resultado.valor);
      sesion.cerrar();
      sesion=nueva;
      calendario('Hemos guardado las dos versiones por separado.');
    }catch(error){aviso.textContent=error.message;}
    finally {
      if(nueva!==sesion)nueva?.cerrar();
      guardando=vista.inert=false;
    }
  },'d-oro');
  copia.hidden=true;
  vista.append(copia);
  function informarError(error) {
    if(usuaria && error.status===409 && entrada.contenido) {
      copia.hidden=false;
      aviso.textContent='La entrada cambió en otro dispositivo. Puedes conservar tu texto como una entrada nueva.';
    }else aviso.textContent=error.message;
  }

  function actualizar() {
    entrada.modificada = new Date().toISOString();
    entrada.contenido = respuestas.map(r => r.valor.trim()).filter(Boolean).join('\n');
    guardar.disabled = !entrada.contenido;
  }
  function autoguardar() {
    actualizar();
    if (!entrada.contenido && !original) delete datos.borradores[clave];
    else datos.borradores[clave] = entrada;
    reintentar=null;
    indicador.textContent = 'Guardando…';
    const pendiente = estado = escribir(datos);
    pendiente.then(() => {
      if (pendiente === estado && turno === generacion) indicador.textContent = datos.borradores[clave] ? 'Borrador guardado' : '';
    }, error => {
      if (turno === generacion && estado===pendiente) {
        if(usuaria && !error.status)reintentar=()=>{
          if(guardando || turno!==generacion)return;
          aviso.textContent='';
          autoguardar();
        };
        indicador.textContent='No se pudo guardar el borrador.';
        informarError(error);
      }
    });
  }
  function campo(r, indice) {
    const etiqueta = nodo('label', r.pregunta);
    const esFecha = tipo === 'deseos' && indice === 3;
    const input = nodo(esFecha ? 'input' : 'textarea');
    if (esFecha) input.type = 'date';
    else {
      input.rows = r.pregunta || tipo === 'gratitud' ? 3 : 12;
      input.placeholder = 'Empieza a escribir...';
    }
    input.setAttribute('aria-label', r.pregunta || (tipo === 'gratitud' ? 'Motivo ' + (indice+1) : modo.nombre));
    input.value = r.valor;
    input.oninput = () => { r.valor = input.value; autoguardar(); };
    etiqueta.append(input);
    campos.append(etiqueta);
    return input;
  }
  if (tipo === 'preguntas' && !base) {
    respuestas.length = 0;
    cargarPreguntas();
  } else respuestas.forEach(campo);
  if (tipo === 'gratitud') {
    vista.insertBefore(boton('＋ Añadir motivo', () => {
      const r = { pregunta:'', valor:'' };
      respuestas.push(r);
      campo(r, respuestas.length-1).focus();
    }), indicador);
  }
  actualizar();
  async function cargarPreguntas() {
    indicador.textContent = 'Cargando preguntas…';
    try {
      const respuesta = await fetch('/api/contenido/preguntas');
      if (!respuesta.ok) throw new Error();
      const lista = await respuesta.json();
      if (turno !== generacion) return;
      indicador.textContent = lista.length ? '' : 'Aquí encontrarás las preguntas y ejercicios de MTMV cuando estén disponibles.';
      for (const pregunta of lista) {
        const r = { pregunta, valor:'' };
        campo(r, respuestas.push(r)-1);
      }
    } catch {
      indicador.textContent = 'No se pudo cargar la biblioteca. Vuelve a intentarlo con conexión.';
    }
  }
  async function confirmar() {
    if (guardando || !entrada.contenido) return;
    guardando = true;
    guardar.disabled = true;
    vista.inert = true;
    const borradores = { ...datos.borradores };
    delete borradores[clave];
    const siguiente = { ...datos, borradores, entradas: [...datos.entradas.filter(e => e.id !== entrada.id), entrada] };
    try {
      estado = escribir(siguiente);
      sesion.enviar?.();
      const resultado=await estado;
      if (turno !== generacion) return;
      sesion.datos = usuaria ? structuredClone(resultado.valor) : siguiente;
      seleccion = dia;
      mes = dia.slice(0,7);
      calendario('Entrada guardada');
    } catch (error) {
      informarError(error);
      guardar.disabled = false;
      guardando = false;
    } finally { vista.inert = false; }
  }
}
function activar() {
  if (seccionActiva() !== 'diario') return sesion?.enviar?.();
  if (!sesion || (usuaria && vista.querySelector('.d-grid'))) iniciar();
}
document.getElementById('contenido').addEventListener('cambioseccion', activar);
window.addEventListener('pagehide', () => {
  sesion?.cerrar?.();
  sesion = null;
  pantalla();
});
window.addEventListener('pageshow', activar);
activar();
