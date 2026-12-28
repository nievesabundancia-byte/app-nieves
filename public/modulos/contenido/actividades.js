export function actividades(d) {
  return d.actividades ?? [
    d.texto && {tipo:'lectura', titulo:'Enseñanza de Nieves', texto:d.texto},
    d.audio && {tipo:'audio', audio:d.audio},
    d.ejercicio && {tipo:'ejercicio', titulo:'Ejercicio', texto:d.ejercicio}
  ].filter(Boolean);
}
