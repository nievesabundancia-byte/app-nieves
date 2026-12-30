// Cada cuenta tiene tres huecos por apartado. Las claves nunca las elige el cliente.
export const grandes=['retos','diario','panel','borrador'];
const secciones=[...grandes,'deseo','camino','avisos'];
const tipos=['automatica','manual','anterior'];
const clave=(id,ruta,tipo)=>'cuentas/'+id+'/copias/'+ruta+'/'+tipo;
export const archivosCuenta=id=>[
  ...grandes.map(r=>'cuentas/'+id+'/'+r),
  ...secciones.flatMap(r=>tipos.map(t=>clave(id,r,t)))
];
const condicion=meta=>meta?{etagMatches:meta.etag}:{etagDoesNotMatch:'*'};

async function actual({db,bucket,id,ruta},leer) {
  if(!grandes.includes(ruta)){
    const fila=await db.prepare('SELECT valor,version FROM progreso WHERE cuenta=? AND clave=?').bind(id,ruta).first();
    return {version:fila?.version??null,hayDatos:!!fila,texto:()=>fila.valor};
  }
  const k='cuentas/'+id+'/'+ruta;
  const dato=leer?await bucket.get(k):await bucket.head(k);
  return {version:dato?.etag??null,hayDatos:!!dato && !(ruta==='borrador' && dato.size===4),texto:()=>dato.text()};
}

async function copiar(ctx,tipo,previa,origen) {
  const {db,bucket,id,ruta}=ctx;
  const k=clave(id,ruta,tipo);
  if(!await bucket.put(k,await origen.texto(),{onlyIf:condicion(previa)}))return false;
  if(await db.prepare('SELECT id FROM cuentas WHERE id=?').bind(id).first())return true;
  await bucket.delete(k);
  return false;
}

// Antes del primer cambio con datos previos del día (UTC), conservar esa versión.
export async function proteger(ctx,version) {
  if(!version || !secciones.includes(ctx.ruta))return true;
  const previa=await ctx.bucket.head(clave(ctx.id,ctx.ruta,'automatica'));
  if(previa && previa.uploaded.toISOString().slice(0,10)===new Date().toISOString().slice(0,10))return true;
  const origen=await actual(ctx,true);
  if(origen.version!==version)return false;
  return !origen.hayDatos || copiar(ctx,'automatica',previa,origen);
}

export async function gestionarCopias(ctx,peticion) {
  const {bucket,id,ruta,responder,conflicto,invalido}=ctx;
  if(!secciones.includes(ruta))return invalido();
  const leer=peticion===undefined;
  if(!leer && !['crear','restaurar'].includes(peticion?.accion))return invalido();
  const [origen,...objetos]=await Promise.all([actual(ctx,!leer),
    ...tipos.map(tipo=>bucket.head(clave(id,ruta,tipo)))]);
  const metadatos=Object.fromEntries(tipos.map((tipo,i)=>[tipo,objetos[i]]));
  if(leer){
    const copias=tipos.filter(t=>metadatos[t]).map(tipo=>({
      tipo,fecha:metadatos[tipo].uploaded.toISOString(),version:metadatos[tipo].etag
    }));
    return responder({version:origen.version,hayDatos:origen.hayDatos,copias});
  }
  const {accion,version,tipo,copia}=peticion;
  if(version!==origen.version)return conflicto();
  if(accion==='crear'){
    if(!origen.hayDatos)return invalido();
    if((metadatos.manual?.etag??null)!==copia)return conflicto();
    return await copiar(ctx,'manual',metadatos.manual,origen)?responder({ok:true}):conflicto();
  }
  if(!tipos.includes(tipo) || !metadatos[tipo] || metadatos[tipo].etag!==copia)return conflicto();
  const archivo=await bucket.get(clave(id,ruta,tipo));
  if(!archivo || archivo.etag!==copia)return conflicto();
  const valor=await archivo.json();
  if(!ctx.valido(ruta,valor,id))return invalido();
  // Leer antes de reemplazar «anterior» permite deshacer también la última restauración.
  if(origen.version && !await copiar(ctx,'anterior',metadatos.anterior,origen))return conflicto();
  // La escritura final usa la misma validación y control de concurrencia que el editor.
  return {valor,version};
}
