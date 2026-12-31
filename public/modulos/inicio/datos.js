import { abrirDatos } from '../datos.js';

const prueba = new URLSearchParams(location.search).get('prueba') === '1';
const datosPrueba = new Map();

async function consultar(clave, actualizar) {
  if (prueba) {
    const actual = datosPrueba.get(clave);
    if (!actualizar) return actual;
    const resultado = actualizar(actual);
    datosPrueba.set(clave, resultado);
    return resultado;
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
