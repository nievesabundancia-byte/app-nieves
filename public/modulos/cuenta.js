import { combinarCambios } from './sincronizar.js';
const activa = typeof document !== 'undefined' && document.documentElement.hasAttribute('data-pruebas');
const canal = activa && 'BroadcastChannel' in window ? new BroadcastChannel('nieves-sesion') : null;
let actual;
export let stripe;
export const pagoStripe=(plan,accion,hasta)=>pedir('stripe','POST',{plan,accion,hasta});
export let correoDisponible=false, metodos={};
export const empezarAcceso=(proveedor,correo,nombre)=>pedir('iniciar','POST',{proveedor,correo,nombre});
const pendientes = new Set();
const fallos = new Map();
function actualizarEstado() {
  if (!actual) return;
  const aviso = document.getElementById('estado-guardado');
  if (!aviso) return;
  aviso.hidden = !fallos.size;
  if (fallos.size) aviso.textContent = 'Cambios sin guardar en ' + [...new Set(fallos.values())].join(', ') + '. Vuelve a esa sección antes de salir.';
}
if (activa) window.addEventListener('beforeunload',evento=>{
  if (!actual || document.body.hidden || (!pendientes.size && !fallos.size)) return;
  evento.preventDefault();
  evento.returnValue = true;
});
export function vigilar(promesa) {
  pendientes.add(promesa);
  const retirar = () => pendientes.delete(promesa);
  promesa.then(retirar,retirar);
  return promesa;
}
const mensajeRed = 'No se pudo conectar con tu cuenta. Comprueba la conexión e inténtalo otra vez.';

function reiniciar(ruta) {
  document.body.hidden = true;
  pendientes.clear();
  fallos.clear();
  history.replaceState(null,'','/'+ruta);
  location.reload();
}

async function pedir(ruta, metodo='GET', cuerpo) {
  const headers = {};
  if(ruta==='sesion' && new URLSearchParams(location.search).get('pago')==='volver') headers['X-Volver-Stripe']='1';
  if (actual) headers['X-Cuenta'] = actual.id;
  if (cuerpo) headers['Content-Type'] = 'application/json';
  let respuesta, datos;
  const body = JSON.stringify(cuerpo);
  try {
    respuesta = await fetch('/api/cuenta/'+ruta,{
      method:metodo, headers, body, cache:'no-store', credentials:'same-origin',redirect:'error',
      keepalive:metodo==='PUT' && body.length<12000,
      signal:AbortSignal.timeout(cuerpo?.valor || ruta.startsWith('copias/') ? 60000 : 15000)
    });
    datos = await respuesta.json();
  } catch { throw new Error(mensajeRed); }
  if (!respuesta.ok) {
    if (actual && [401,403].includes(respuesta.status)) reiniciar('#perfil');
    throw Object.assign(new Error(datos.error || mensajeRed),{status:respuesta.status});
  }
  return datos;
}

if (activa) {
  try {
    const sesion=await pedir('sesion');
    actual=sesion.usuaria;
    stripe=sesion.stripe;
    correoDisponible=sesion.correoDisponible;
    metodos=sesion.metodos||{};
  }
  catch {
    // No mezclar una sesión sin verificar con los datos del navegador.
    const aviso = document.createElement('p');
    aviso.textContent = mensajeRed+' ';
    const reintentar = document.createElement('button');
    reintentar.textContent = 'Reintentar';
    reintentar.onclick = () => location.reload();
    aviso.append(reintentar);
    document.body.replaceChildren(aviso);
    throw new Error(mensajeRed);
  }
  if (canal) canal.onmessage = () => reiniciar('#perfil');
  window.addEventListener('pageshow',evento=>{ if(evento.persisted) reiniciar('#perfil'); });
  async function comprobarSesion(){
    if (document.hidden) return;
    try {
      const anterior=actual?.nombre;
      const datos = await pedir('sesion');
      if (datos.usuaria?.id !== actual?.id) reiniciar('#perfil');
      else if(actual) {
        if(anterior===actual.nombre) mostrarNombre(datos.usuaria.nombre);
        actual.premium=datos.usuaria.premium;
        actual.planStripe=datos.usuaria.planStripe;
        actual.stripeHasta=datos.usuaria.stripeHasta;
        actual.stripeSinRenovacion=datos.usuaria.stripeSinRenovacion;
        actual.stripeIndisponible=datos.usuaria.stripeIndisponible;
      }
    } catch { /* No descartar borradores por una interrupción de red. */ }
  }
  document.addEventListener('visibilitychange',comprobarSesion);
  window.addEventListener('online',comprobarSesion);
  window.addEventListener('focus',comprobarSesion);
  if(actual)setInterval(comprobarSesion,60000);
}

export const usuaria = actual;
function mostrarNombre(nombre){
  if(actual.nombre===nombre)return;
  actual.nombre=nombre;
  document.dispatchEvent(new Event('cambio-nombre'));
}
export async function actualizarNombre(nombre,anterior){
  const guardado=await vigilar(pedir('perfil','PUT',{nombre,anterior}));
  mostrarNombre(guardado.nombre);
}
export async function copiasCuenta(seccion,datos){
  await Promise.allSettled([...pendientes]);
  if(fallos.size || pendientes.size)throw new Error('Hay cambios sin guardar. Revisa el aviso de guardado y vuelve a intentarlo.');
  const ruta='copias/'+seccion;
  if(!datos)return pedir(ruta);
  const respuesta=await vigilar(pedir(ruta,'PUT',datos));
  if(datos.accion==='restaurar'){
    await Promise.allSettled([...pendientes]);
    if(fallos.size || pendientes.size)throw new Error('Copia restaurada. Revisa los cambios pendientes antes de recargar.');
    reiniciar('#perfil');
  }
  return respuesta;
}
export function usuarioVisible(){
  if(actual.metodo==='muestra')return 'Ejemplo sin correo';
  const correo=actual.correo;
  return !correoDisponible && /^[a-z0-9][a-z0-9._-]{2,62}@example\.invalid$/.test(correo) ? correo.split('@')[0] : correo;
}
export async function resumenCuenta() {
  await Promise.allSettled([...pendientes]);
  return pedir('resumen');
}
export const favoritos = async()=> (await pedir('favoritos')).favoritos;
async function derivar(correo,clave) {
  correo = correo.trim().toLowerCase();
  const bytes = texto=>new TextEncoder().encode(texto);
  const base = await crypto.subtle.importKey('raw',bytes(clave.normalize('NFC')),'PBKDF2',false,['deriveBits']);
  const resultado = await crypto.subtle.deriveBits({
    name:'PBKDF2',hash:'SHA-256',salt:bytes('nieves:staging:v1:'+correo),iterations:600000
  },base,256);
  return Array.from(new Uint8Array(resultado),b=>b.toString(16).padStart(2,'0')).join('');
}

export async function identificar(registro,nombre,correo,clave,codigo) {
  const credencial=await derivar(correo,clave);
  await pedir(registro?'registro':'acceso','POST',{nombre,correo,credencial,codigo});
  try { sessionStorage.removeItem('nieves.perfil.vista'); } catch {}
  canal?.postMessage('cambio');
  reiniciar('#inicio');
}

export const solicitarCodigo=(correo,uso)=>pedir('codigo','POST',{correo,uso});
export async function recuperar(correo,clave,codigo) {
  await pedir('recuperar','POST',{correo,credencial:await derivar(correo,clave),codigo});
}
export async function seguridad(accion,clave,nueva,confirmar) {
  await Promise.all([...pendientes]);
  const datos=actual.metodo?{confirmar}:{actual:await derivar(actual.correo,clave),confirmar};
  if(nueva) datos.nueva=await derivar(actual.correo,nueva);
  const respuesta=await pedir(accion,'POST',datos);
  if(accion==='salir-otras') return;
  if(accion==='respaldo')return respuesta.codigo;
  canal?.postMessage('cambio');
  reiniciar('#perfil');
}

export async function salirCuenta(todas=false) {
  await Promise.allSettled([...pendientes]);
  if(fallos.size && !confirm('Hay cambios sin guardar. ¿Cerrar sesión y perder esos cambios?')) throw new Error('Sigues con la sesión iniciada.');
  await pedir(todas?'salir-todas':'salir','POST',{});
  canal?.postMessage('cambio');
  reiniciar('#perfil');
}

// Cada vista conserva la versión que realmente abrió. Un dispositivo desactualizado recibe un conflicto.
export const abrirListado = () => pedir('vision');

export async function abrirRegistro(ruta) {
  const lectura = await pedir(ruta);
  const fusionable=['diario','retos','camino'].includes(ruta);
  const seccion=({
    diario:'Diario',retos:'Retos',camino:'ALMAS',panel:'Visión',borrador:'Visión',
    deseo:'Mi deseo',avisos:'Notificaciones',audio:'Audios',carta:'Cartas'
  })[ruta.split('/')[0]];
  let version = lectura.version;
  let base = fusionable ? structuredClone(lectura.valor) : null;
  let remoto = base;
  let cola = Promise.resolve();
  const registro={
    valor:lectura.valor, version,
    escribir(valor) {
      const copia = structuredClone(valor);
      cola = cola.catch(()=>{}).then(async()=>{
        let valor=copia, resultado;
        try {
          if (fusionable && remoto!==base) valor=combinarCambios(ruta,base,copia,remoto);
          try {
            resultado=await pedir(ruta,'PUT',{valor,version});
          } catch(error) {
            if(error.status!==409 || !fusionable) throw error;
            const reciente=await pedir(ruta);
            valor=combinarCambios(ruta,base,copia,reciente.valor);
            resultado=await pedir(ruta,'PUT',{valor,version:reciente.version});
          }
          if (fusionable) { base=copia; remoto=valor; }
          version = registro.version = resultado.version;
          registro.valor=resultado.valor ?? valor;
          fallos.delete(ruta);
          return {valor:registro.valor,version};
        } catch(error) {
          fallos.set(ruta,seccion);
          throw error;
        } finally { actualizarEstado(); }
      });
      return vigilar(cola);
    }
  };
  return registro;
}
