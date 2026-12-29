const activa = typeof document !== 'undefined' && document.documentElement.hasAttribute('data-pruebas');
const canal = activa && 'BroadcastChannel' in window ? new BroadcastChannel('nieves-sesion') : null;
let actual;
export let correoDisponible=false;
const pendientes = new Set();
export function vigilar(promesa) {
  pendientes.add(promesa);
  const retirar = () => pendientes.delete(promesa);
  promesa.then(retirar,retirar);
  return promesa;
}
const mensajeRed = 'No se pudo conectar con tu cuenta. Comprueba la conexión e inténtalo otra vez.';

function reiniciar(ruta) {
  document.body.hidden = true;
  history.replaceState(null,'','/'+ruta);
  location.reload();
}

async function pedir(ruta, metodo='GET', cuerpo) {
  const headers = {};
  if (actual) headers['X-Cuenta'] = actual.id;
  if (cuerpo) headers['Content-Type'] = 'application/json';
  let respuesta, datos;
  try {
    respuesta = await fetch('/api/cuenta/'+ruta,{
      method:metodo, headers, body:JSON.stringify(cuerpo), cache:'no-store', credentials:'same-origin',keepalive:metodo==='PUT' && ruta.startsWith('audio/'),
      signal:AbortSignal.timeout(cuerpo?.valor ? 60000 : 15000)
    });
    datos = await respuesta.json();
  } catch { throw new Error(mensajeRed); }
  if (!respuesta.ok) {
    if (actual && [401,403].includes(respuesta.status)) reiniciar('#perfil');
    throw new Error(datos.error || mensajeRed);
  }
  return datos;
}

if (activa) {
  try {
    const sesion=await pedir('sesion');
    actual=sesion.usuaria;
    correoDisponible=sesion.correoDisponible;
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
      const datos = await pedir('sesion');
      if (datos.usuaria?.id !== actual?.id) reiniciar('#perfil');
    } catch { /* No descartar borradores por una interrupción de red. */ }
  }
  document.addEventListener('visibilitychange',comprobarSesion);
  if(actual)setInterval(comprobarSesion,60000);
}

export const usuaria = actual;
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
  const datos={actual:await derivar(actual.correo,clave),confirmar};
  if(nueva) datos.nueva=await derivar(actual.correo,nueva);
  const respuesta=await pedir(accion,'POST',datos);
  if(accion==='respaldo')return respuesta.codigo;
  canal?.postMessage('cambio');
  reiniciar('#perfil');
}

export async function salirCuenta(todas=false) {
  await Promise.all([...pendientes]);
  await pedir(todas?'salir-todas':'salir','POST',{});
  canal?.postMessage('cambio');
  reiniciar('#perfil');
}

// Cada vista conserva la versión que realmente abrió. Un dispositivo desactualizado recibe un conflicto.
export async function abrirRegistro(ruta) {
  const lectura = await pedir(ruta);
  let version = lectura.version;
  let cola = Promise.resolve();
  const registro={
    valor:lectura.valor, version,
    escribir(valor) {
      const copia = structuredClone(valor);
      cola = cola.catch(()=>{}).then(async()=>{
        const resultado = await pedir(ruta,'PUT',{valor:copia,version});
        version = registro.version = resultado.version;
        registro.valor=resultado.valor ?? copia;
        return {valor:resultado.valor ?? copia,version};
      });
      return vigilar(cola);
    }
  };
  return registro;
}
