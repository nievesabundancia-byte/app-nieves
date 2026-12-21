let apertura;

export function abrirDatos() {
  apertura ??= new Promise((resolve, reject) => {
    const solicitud = indexedDB.open('manifiesta-con-nieves', 4);
    solicitud.onupgradeneeded = evento => {
      if (evento.oldVersion < 4) solicitud.result.createObjectStore('paneles');
      if (evento.oldVersion < 1) solicitud.result.createObjectStore('bendiciones');
      if (evento.oldVersion < 3) solicitud.result.createObjectStore('diarios');
      if (evento.oldVersion < 2) solicitud.result.createObjectStore('inicio');
    };
    solicitud.onsuccess = () => {
      const db = solicitud.result;
      db.onversionchange = () => {
        db.close();
        apertura = undefined;
      };
      resolve(db);
    };
    solicitud.onerror = () => reject(solicitud.error);
  }).catch(error => {
    apertura = undefined;
    throw error;
  });
  return apertura;
}
