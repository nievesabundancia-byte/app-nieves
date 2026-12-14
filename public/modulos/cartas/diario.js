export function fechaLocal(ahora = new Date()) {
  const partes = [ahora.getFullYear(), ahora.getMonth() + 1, ahora.getDate()];
  return partes.map(n => String(n).padStart(2, '0')).join('-');
}

export function hastaMedianoche(ahora = new Date()) {
  const siguiente = new Date(ahora);
  siguiente.setHours(24, 0, 0, 0);
  return siguiente.getTime() - ahora.getTime();
}

let apertura;
function abrir() {
  apertura ??= new Promise((resolve, reject) => {
    const solicitud = indexedDB.open('manifiesta-con-nieves', 1);
    solicitud.onupgradeneeded = () => solicitud.result.createObjectStore('bendiciones');
    solicitud.onsuccess = () => resolve(solicitud.result);
    solicitud.onerror = () => reject(solicitud.error);
  }).catch(error => {
    apertura = undefined;
    throw error;
  });
  return apertura;
}

// La lectura y la primera escritura comparten una transacción, incluso entre pestañas.
export async function cartaDiaria(fecha, candidata) {
  const db = await abrir();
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
