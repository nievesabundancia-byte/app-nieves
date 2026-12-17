// La cabecera de index.html permanece montada al cambiar de vista.
const cabecera = document.getElementById('cabecera');
const ayuda = document.getElementById('ayuda');
const compartir = document.getElementById('compartir');

export function configurarCabecera({ guia, acciones, etiqueta = 'Compartir la app' } = {}) {
  ayuda.hidden = !guia;
  ayuda.onclick = guia ? () => guia.showModal() : null;
  compartir.setAttribute('aria-label', etiqueta);
  const destino = acciones ?? cabecera;
  if (compartir.parentNode !== destino) destino.append(compartir);
}
