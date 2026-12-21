// Copias ligeras de las capas. Las imágenes y los rectángulos de recorte se
// reemplazan completos, por lo que se pueden compartir entre estados.
export function historial(panel,seleccion,restaurar) {
  const antes = [], despues = [];
  function estado() {
    return {
      capas:panel.elementos.map(e=>({...e})), estilo:panel.estilo,
      manual:panel.manual, formato:panel.formato, seleccionado:seleccion()?.id
    };
  }
  function mover(origen,destino) {
    if (!origen.length) return;
    destino.push(estado());
    const cambio = origen.pop();
    panel.elementos.splice(0,panel.elementos.length,...cambio.capas);
    panel.estilo = cambio.estilo;
    panel.manual = cambio.manual;
    panel.formato = cambio.formato;
    restaurar(panel.elementos.find(e=>e.id===cambio.seleccionado) || panel.elementos.at(-1));
    refrescar();
  }
  const barra = document.createElement('div');
  barra.className = 'v-historial';
  function control(nombre,origen,destino) {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = nombre;
    b.setAttribute('aria-label',nombre);
    b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 6 6v2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    b.onclick = ()=>mover(origen,destino);
    barra.append(b);
    return b;
  }
  const deshacer = control('Deshacer',antes,despues);
  const rehacer = control('Rehacer',despues,antes);
  function refrescar() {
    deshacer.disabled = !antes.length;
    rehacer.disabled = !despues.length;
  }
  refrescar();
  return {barra, guardar() {
    antes.push(estado());
    if (antes.length>30) antes.shift();
    despues.length = 0;
    refrescar();
  }};
}
