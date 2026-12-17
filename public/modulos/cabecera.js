const cabecera = document.getElementById('cabecera');
const accesos = cabecera.querySelectorAll('a');
const cerrar = cabecera.querySelector('#volver');

export function configurarCabecera(inmersiva) {
  for (const enlace of accesos) enlace.hidden = inmersiva;
  cerrar.hidden = !inmersiva;
}
