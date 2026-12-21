import { abrirDatos } from '../datos.js';

export const categorias = {
  abundancia: 'Dinero y abundancia',
  amor: 'Amor y pareja',
  salud: 'Salud y vitalidad',
  hogar: 'Hogar y propiedades',
  viajes: 'Viajes y experiencias',
  exito: 'Éxito y negocios',
  familia: 'Familia y relaciones',
  belleza: 'Belleza y magnetismo',
  crecimiento: 'Espiritualidad y crecimiento',
  otro: 'Otro deseo'
};

async function api(id, panel) {
  const ruta = '/api/paneles' + (id ? '?id=' + encodeURIComponent(id) : '');
  const r = await fetch(ruta, panel ? {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(panel)
  } : { cache: 'no-store' });
  if (r.status === 413) throw new Error('El archivo es demasiado grande. Prueba con fotos de menor resolución.');
  const datos = await r.json();
  if (!r.ok) throw new Error(datos.error);
  return datos;
}

// Los borradores no reemplazan la versión guardada ni salen del dispositivo.
function clave(cuenta) {
  return cuenta.local ? 'b:local:' : 'b:cuenta:'+encodeURIComponent(cuenta.propietario)+':';
}

export async function borradores(cuenta,panel,eliminar=false) {
  const db = await abrirDatos();
  const prefijo = clave(cuenta);
  return new Promise((resolve,reject)=>{
    const tx = db.transaction('paneles',panel ? 'readwrite' : 'readonly');
    const tabla = tx.objectStore('paneles');
    let lectura;
    if (!panel) lectura = tabla.getAll(IDBKeyRange.bound(prefijo,prefijo+'\uffff'));
    else if (eliminar) tabla.delete(prefijo+panel.id);
    else tabla.put(panel,prefijo+panel.id);
    tx.oncomplete = ()=>resolve(lectura?.result);
    tx.onabort = ()=>reject(new Error('No se pudo conservar el borrador. Comprueba el espacio disponible.'));
  });
}

// Temporal. Solo el editor local de la web de pruebas admite proyectos adicionales.
const pruebaLocal = location.hostname === 'manifiesta-con-nieves-prueba.pages.dev';
const prefijoPrueba = 'prueba:';

async function enDispositivo(panel) {
  const db = await abrirDatos();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('paneles', panel ? 'readwrite' : 'readonly');
    const tabla = tx.objectStore('paneles');
    const id = !panel || panel.id === 'principal' ? 'principal' : prefijoPrueba+panel.id;
    const lectura = tabla.get(id);
    const extras = !panel && pruebaLocal
      ? tabla.getAll(IDBKeyRange.bound(prefijoPrueba,prefijoPrueba+'\uffff')) : null;
    let resultado;
    lectura.onsuccess = () => {
      resultado = lectura.result;
      if (!panel) return;
      if (resultado?.version !== panel.version) {
        reject(new Error('El panel ha cambiado en otra pestaña. Vuelve a abrirlo.'));
        return;
      }
      resultado = { ...panel, version: crypto.randomUUID(), modificado: new Date().toISOString() };
      tabla.put(resultado, id);
    };
    tx.oncomplete = () => resolve(panel ? resultado : [resultado,...(extras?.result || [])].filter(Boolean));
    tx.onabort = () => reject(new Error('No se pudo guardar. Comprueba el espacio disponible.'));
  });
}

export async function biblioteca() {
  const cuenta = await api();
  if (cuenta.local) {
    const paneles = await enDispositivo();
    return {
      ...cuenta, pruebaLocal, editorCompleto:pruebaLocal, propietario: paneles[0]?.propietario || crypto.randomUUID(),
      paneles, guardar: enDispositivo
    };
  }
  const paneles = [];
  for (const id of cuenta.ids) {
    const panel = await api(id);
    if (panel.propietario !== cuenta.propietario) throw new Error('Vuelve a abrir tu sesión.');
    paneles.push(panel);
  }
  paneles.sort((a,b) => b.modificado.localeCompare(a.modificado));
  return { ...cuenta, editorCompleto:cuenta.premium, paneles, guardar: panel => api(panel.id, panel) };
}
