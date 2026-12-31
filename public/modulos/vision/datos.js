import { usuaria, abrirRegistro, abrirListado } from '../cuenta.js';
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

// Las invitadas conservan sus borradores en el dispositivo.
function clave(cuenta) {
  return cuenta.local ? 'b:local:' : 'b:cuenta:'+encodeURIComponent(cuenta.propietario)+':';
}

export async function borradores(cuenta,panel,eliminar=false) {
  if (cuenta.borradoresCuenta) return cuenta.borradoresCuenta(panel,eliminar);
  if (cuenta.borrador) {
    if (!panel) return cuenta.borrador.valor ? [cuenta.borrador.valor] : [];
    await cuenta.borrador.escribir(eliminar ? null : panel);
    return;
  }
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

async function enDispositivo(panel) {
  if (panel && (panel.id !== 'principal' || panel.formato !== 'movil')) {
    throw new Error('Solo se puede guardar un panel vertical en este dispositivo.');
  }
  const db = await abrirDatos();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('paneles', panel ? 'readwrite' : 'readonly');
    const tabla = tx.objectStore('paneles');
    const lectura = tabla.get('principal');
    let resultado;
    lectura.onsuccess = () => {
      resultado = lectura.result;
      if (!panel) return;
      if (resultado?.version !== panel.version) {
        reject(new Error('El panel ha cambiado en otra pestaña. Vuelve a abrirlo.'));
        return;
      }
      resultado = { ...panel, version: crypto.randomUUID(), modificado: new Date().toISOString() };
      tabla.put(resultado, 'principal');
      tabla.delete('b:local:principal');
    };
    tx.oncomplete = () => resolve(resultado);
    tx.onabort = () => reject(new Error('No se pudo guardar. Comprueba el espacio disponible.'));
  });
}

export async function biblioteca() {
  const cuenta = await api();
  if (usuaria) {
    const [guardado,borrador] = await Promise.all([abrirRegistro('panel'),abrirRegistro('borrador')]);
    if (cuenta.premium && usuaria.premium) {
      const registros = new Map([['panel',guardado],['borrador',borrador]]);
      async function registro(ruta) {
        if (!registros.has(ruta)) registros.set(ruta,await abrirRegistro(ruta));
        return registros.get(ruta);
      }
      const ruta = (tipo,id) => id==='principal' ? tipo : tipo+'/'+id;
      const {rutas}=await abrirListado();
      for(const clave of rutas) await registro(clave);
      const listar = tipo => [...registros].filter(([k,r])=>k.split('/')[0]===tipo && r.valor)
        .map(([,r])=>tipo==='panel'?{...r.valor,version:r.version}:r.valor);
      return {...cuenta,local:false,propietario:usuaria.id,
        paneles:listar('panel').sort((a,b)=>b.modificado.localeCompare(a.modificado)),
        async borradoresCuenta(panel,eliminar) {
          if (!panel) return listar('borrador');
          const dato=await registro(ruta('borrador',panel.id));
          return dato.escribir(eliminar?null:panel);
        },
        async guardar(panel) {
          const dato=await registro(ruta('panel',panel.id));
          if ((panel.version??null)!==dato.version) throw new Error('El panel ha cambiado. Vuelve a abrirlo.');
          return dato.escribir({...panel,modificado:new Date().toISOString()});
        }};
    }
    return {...cuenta,local:false,propietario:usuaria.id,borrador,
      paneles:guardado.valor ? [{...guardado.valor,version:guardado.version}] : [],
      async guardar(panel) {
        if ((panel.version ?? null)!==guardado.version) throw new Error('El panel ha cambiado. Vuelve a abrirlo.');
        await guardado.escribir({...panel,modificado:new Date().toISOString()});
      }};
  }
  if (cuenta.local) {
    const panel = await enDispositivo();
    return {
      ...cuenta, premium:false, local: true, propietario: panel?.propietario || crypto.randomUUID(),
      paneles: panel ? [panel] : [], guardar: enDispositivo
    };
  }
  const paneles = [];
  for (const id of cuenta.ids) {
    const panel = await api(id);
    if (panel.propietario !== cuenta.propietario) throw new Error('Vuelve a abrir tu sesión.');
    paneles.push(panel);
  }
  paneles.sort((a,b) => b.modificado.localeCompare(a.modificado));
  return { ...cuenta, paneles, guardar: panel => api(panel.id, panel) };
}
