// Cada vista puede seguir abierta mientras otra sesión guarda. Aplicar solo su
// diferencia sobre la última versión, sin borrar datos que esa vista nunca vio.
const igual = (a,b) => JSON.stringify(a)===JSON.stringify(b);
function conflicto() {
  throw Object.assign(new Error('Este contenido cambió en otro dispositivo. Conservamos la versión anterior.'),{status:409});
}
function combinar(base={},copia={},remoto={}) {
  const salida = new Map(Object.entries(remoto));
  for (const clave of new Set([...Object.keys(base),...Object.keys(copia)])) {
    const anterior = base[clave], nuevo = copia[clave];
    if (igual(anterior,nuevo)) continue;
    if (!igual(anterior,salida.get(clave)) && !igual(nuevo,salida.get(clave))) conflicto();
    if (nuevo===undefined) salida.delete(clave);
    else salida.set(clave,nuevo);
  }
  return Object.fromEntries(salida);
}
const porId = diario => Object.fromEntries((diario?.entradas ?? []).map(n=>[n.id,n]));
export function combinarCambios(ruta,base,copia,remoto) {
  if (ruta==='retos') return combinar(base ?? {},copia,remoto ?? {});
  if (ruta==='camino') return {completados:Math.max(copia.completados,remoto?.completados ?? 0)};
  if (ruta!=='diario') conflicto();
  const antes=porId(base), despues=porId(copia), actual=porId(remoto);
  const borradores=combinar(base?.borradores,copia.borradores,remoto?.borradores);
  // Una edición de un borrador tampoco puede resucitar una entrada ya modificada.
  for(const id of Object.keys(antes)) {
    if(!igual(antes[id],actual[id]) && !igual(base.borradores[id],copia.borradores[id])) conflicto();
    if(!igual(antes[id],despues[id]) && !igual(base.borradores[id],remoto?.borradores[id])) conflicto();
  }
  return {...copia,entradas:Object.values(combinar(antes,despues,actual)),borradores};
}
