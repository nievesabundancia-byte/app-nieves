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

export async function abrirDiario(nombre, secreto, crear) {
  const cuenta = nombre.trim().normalize('NFC').toLowerCase();
  if (!cuenta || !secreto.trim()) throw new Error('Escribe tu nombre y contraseña.');
  const guardado = await registro(cuenta);
  if (crear && guardado) throw new Error('Ese nombre ya existe. Abre tu diario o elige otro nombre.');
  const sal = guardado?.sal ?? aleatorio(16);
  const base = await crypto.subtle.importKey('raw', codificar(secreto), 'PBKDF2', false, ['deriveKey']);
  const clave = await crypto.subtle.deriveKey({
    name: 'PBKDF2', salt: sal, iterations: 600000, hash: 'SHA-256'
  }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const parametros = iv => ({ name: 'AES-GCM', iv, additionalData: codificar(cuenta) });
  let datos = { propietario: crypto.randomUUID(), entradas: [], borradores: {} };
  let version = guardado?.version;
  if (!crear) {
    try {
      const bytes = await crypto.subtle.decrypt(parametros(guardado.iv), clave, guardado.cifrado);
      datos = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      throw new Error('Comprueba tu nombre y contraseña en este dispositivo.');
    }
  }

  // Serializa el autoguardado y comprueba la versión dentro de la misma transacción.
  let cola = Promise.resolve();
  function escribir(estado) {
    const bytes = codificar(JSON.stringify(estado));
    cola = cola.catch(() => {}).then(async () => {
      const iv = aleatorio(12);
      const cifrado = await crypto.subtle.encrypt(parametros(iv), clave, bytes);
      const nuevo = { sal, iv, cifrado, version: crypto.randomUUID() };
      await registro(cuenta, { anterior: version, nuevo });
      version = nuevo.version;
    });
    return cola;
  }
  if (crear) await escribir(datos);
  return { datos, escribir };
}
