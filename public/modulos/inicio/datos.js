import { usuaria, abrirRegistro } from '../cuenta.js';
import { abrirDatos } from '../datos.js';

const prueba = !usuaria && new URLSearchParams(location.search).get('prueba') === '1';
const datosPrueba = new Map();
const registros = new Map();

async function consultar(clave, actualizar) {
  if (prueba) {
    const actual = datosPrueba.get(clave);
    if (!actualizar) return actual;
    const resultado = actualizar(actual);
    datosPrueba.set(clave, resultado);
    return resultado;
  }

  if (usuaria) {
    if (!registros.has(clave)) registros.set(clave, abrirRegistro(clave).catch(e=>{
      registros.delete(clave);
      throw e;
    }));
    const registro = await registros.get(clave);
    if (!actualizar) return registro.valor ?? undefined;
    const siguiente = actualizar(registro.valor);
    if (siguiente !== registro.valor) registro.valor = (await registro.escribir(siguiente)).valor;
    return registro.valor;
  }
  const db = await abrirDatos();
  return new Promise((resolve, reject) => {
    const transaccion = db.transaction('inicio', actualizar ? 'readwrite' : 'readonly');
    const tabla = transaccion.objectStore('inicio');
    const consulta = tabla.get(clave);
    let resultado;
    consulta.onsuccess = () => {
      resultado = actualizar ? actualizar(consulta.result) : consulta.result;
      if (actualizar) tabla.put(resultado, clave);
    };
    transaccion.oncomplete = () => resolve(resultado);
    transaccion.onabort = () => reject(transaccion.error || new Error('Guardado interrumpido'));
  });
}

export function leerDeseo() {
  return consultar('deseo');
}

export function guardarDeseo(area, texto) {
  return consultar('deseo', () => ({ area, texto, actualizado: new Date().toISOString() }));
}

export function leerCamino() {
  return consultar('camino');
}

export function iniciarCamino() {
  return consultar('camino', actual => actual ?? { completados: 0 });
}

export function completarDia(diasPrevios) {
  return consultar('camino', actual => ({
    completados: Math.max(actual?.completados ?? 0, diasPrevios + 1)
  }));
}

// Refrescar ambas versiones juntas solo si la vista sigue sin cambios.
export async function actualizarInicio(vigente) {
  const [deseo,camino]=await Promise.all([abrirRegistro('deseo'),abrirRegistro('camino')]);
  if(!vigente())return;
  registros.set('deseo',Promise.resolve(deseo));
  registros.set('camino',Promise.resolve(camino));
  return [deseo.valor,camino.valor];
}
