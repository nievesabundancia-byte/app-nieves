import { usuaria, abrirRegistro } from '../cuenta.js';
import { abrirDatos } from '../datos.js';

export function fechaLocal(ahora = new Date()) {
  const partes = [ahora.getFullYear(), ahora.getMonth() + 1, ahora.getDate()];
  return partes.map(n => String(n).padStart(2, '0')).join('-');
}

export function hastaMedianoche(ahora = new Date()) {
  const siguiente = new Date(ahora);
  siguiente.setHours(24, 0, 0, 0);
  return siguiente.getTime() - ahora.getTime();
}

// La lectura y la primera escritura comparten una transacción, incluso entre pestañas.
export async function cartaDiaria(fecha, candidata, catalogo) {
  if (usuaria) {
    const registro = await abrirRegistro('carta/'+fecha);
    const id = registro.valor || (candidata && (await registro.escribir(candidata.id)).valor);
    return id ? catalogo.find(carta=>carta.id===id) : undefined;
  }
  const db = await abrirDatos();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('bendiciones', candidata ? 'readwrite' : 'readonly');
    const tabla = tx.objectStore('bendiciones');
    const consulta = tabla.get(fecha);
    let carta;
    consulta.onsuccess = () => {
      carta = consulta.result;
      if (!carta && candidata) {
        carta = candidata;
        tabla.add(carta, fecha);
      }
    };
    tx.oncomplete = () => resolve(carta);
    tx.onabort = () => reject(tx.error || new Error('Elección interrumpida'));
  });
}
