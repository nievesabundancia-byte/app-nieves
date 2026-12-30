import { usuaria, abrirRegistro, vigilar } from '../cuenta.js';
import { abrirDatos } from '../datos.js';

const codificar = texto => new TextEncoder().encode(texto);
const aleatorio = longitud => crypto.getRandomValues(new Uint8Array(longitud));

async function registro(nombre, cambio) {
  const db = await abrirDatos();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('diarios', cambio ? 'readwrite' : 'readonly');
    const tabla = tx.objectStore('diarios');
    const lectura = tabla.get(nombre);
    lectura.onsuccess = () => {
      if (!cambio) return;
      if (lectura.result?.version !== cambio.anterior) {
        reject(new Error('El diario cambió en otra ventana. Copia tus cambios y vuelve a entrar.'));
        return;
      }
      tabla.put(cambio.nuevo, nombre);
    };
    tx.oncomplete = () => resolve(lectura.result);
    tx.onabort = () => reject(new Error('No se pudo acceder al almacenamiento de este navegador.'));
  });
}

// Las cuentas anteriores usan claves de texto. El diario del navegador usa una clave numérica.
export async function abrirLocal() {
  if (usuaria) {
    const diario = await abrirRegistro('diario');
    const datos = structuredClone(diario.valor) || {propietario:usuaria.id, entradas:[], borradores:{}};
    // Agrupar pulsaciones rápidas en un guardado. Guardar o cerrar espera la misma escritura.
    let pendiente, temporizador;
    function enviar() {
      if (!pendiente) return;
      clearTimeout(temporizador);
      const {resolve,reject,estado}=pendiente;
      pendiente=null;
      diario.escribir(estado).then(resolve,reject);
    }
    const ocultar=()=>{ if (document.hidden) enviar(); };
    function escribir(estado) {
      if (!pendiente) {
        pendiente = {};
        pendiente.promise = vigilar(new Promise((resolve,reject)=>Object.assign(pendiente,{resolve,reject})));
      }
      clearTimeout(temporizador);
      pendiente.estado=estado;
      temporizador=setTimeout(enviar,300);
      const resultado=pendiente.promise;
      if (document.hidden) enviar();
      return resultado;
    }
    document.addEventListener('visibilitychange',ocultar);
    window.addEventListener('pagehide',enviar);
    return {datos,escribir,enviar,cerrar(){
      enviar();
      document.removeEventListener('visibilitychange',ocultar);
      window.removeEventListener('pagehide',enviar);
    }};
  }
  const db = await abrirDatos();
  const tabla = db.transaction('diarios').objectStore('diarios');
  const cantidad = tabla.count(IDBKeyRange.lowerBound(''));
  const anteriores = await new Promise((resolve, reject) => {
    cantidad.onsuccess = () => resolve(cantidad.result > 0);
    cantidad.onerror = () => reject(cantidad.error);
  });
  const guardado = await registro(0);
  const datos = guardado?.datos ?? { propietario: crypto.randomUUID(), entradas: [], borradores: {} };
  return { ...sesionDiario(0, guardado?.version, datos, estado => ({ datos: estado })), anteriores };
}

export async function abrirAnterior(nombre, secreto) {
  const cuenta = nombre.trim().normalize('NFC').toLowerCase();
  const guardado = await registro(cuenta);
  const errorAcceso = new Error('Comprueba tu nombre y contraseña en este dispositivo.');
  if (!guardado) throw errorAcceso;
  const { sal } = guardado;
  const base = await crypto.subtle.importKey('raw', codificar(secreto), 'PBKDF2', false, ['deriveKey']);
  const clave = await crypto.subtle.deriveKey({
    name: 'PBKDF2', salt: sal, iterations: 600000, hash: 'SHA-256'
  }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const parametros = iv => ({ name: 'AES-GCM', iv, additionalData: codificar(cuenta) });
  let datos;
  try {
    const bytes = await crypto.subtle.decrypt(parametros(guardado.iv), clave, guardado.cifrado);
    datos = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw errorAcceso;
  }
  return sesionDiario(cuenta, guardado.version, datos, async estado => {
    const iv = aleatorio(12);
    const cifrado = await crypto.subtle.encrypt(parametros(iv), clave, codificar(JSON.stringify(estado)));
    return { sal, iv, cifrado };
  });
}

function sesionDiario(cuenta, version, datos, preparar) {
  let cola = Promise.resolve();
  function escribir(estado) {
    const copia = structuredClone(estado);
    cola = cola.catch(() => {}).then(async () => {
      const nuevo = { ...await preparar(copia), version: crypto.randomUUID() };
      await registro(cuenta, { anterior: version, nuevo });
      version = nuevo.version;
    });
    return cola;
  }
  return { datos, escribir };
}
