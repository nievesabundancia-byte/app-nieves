import { grandes as grande, proteger, gestionarCopias } from './copias.js';
import { areas } from '../public/modulos/inicio/contenido.js';

import { modalidades } from '../public/modulos/diario/modalidades.js';

const objeto = v=>v && typeof v==='object' && !Array.isArray(v);
const hora = v=>typeof v==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const fecha = v=>typeof v==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0,10)===v;
function nota(n,id) {
  return objeto(n) && n.propietario===id && typeof n.id==='string' && !!n.id &&
    Object.hasOwn(modalidades,n.tipo) && fecha(n.fecha) && typeof n.creada==='string' &&
    typeof n.contenido==='string' && Array.isArray(n.respuestas) &&
    n.respuestas.every(r=>objeto(r) && typeof r.pregunta==='string' && typeof r.valor==='string');
}

const esCarta = ruta => ruta.startsWith('carta/') && fecha(ruta.slice(6));
const esAudio = ruta => /^audio\/[a-zA-Z0-9_-]{1,80}$/.test(ruta);
const adicional = /^(panel|borrador)\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/;
function valido(ruta,valor,id,premium=false) {
  const extra=adicional.exec(ruta);
  if(extra)ruta=extra[1];
  if (ruta==='borrador' && valor===null) return true;
  if (esCarta(ruta)) return typeof valor==='string' && /^geo-(0[1-9]|[1-5]\d|6[0-4])$/.test(valor);
  if (!objeto(valor)) return false;
  if(esAudio(ruta))return Number.isFinite(valor.segundo) && valor.segundo>=0 && valor.segundo<=86400 &&
    typeof valor.favorito==='boolean' && typeof valor.terminado==='boolean' && typeof valor.titulo==='string' && valor.titulo.length<=180 &&
    [0.75,1,1.25,1.5,2].includes(valor.velocidad) &&
    Object.keys(valor).every(k=>['segundo','favorito','terminado','titulo','velocidad'].includes(k));
  switch (ruta) {
    case 'retos': return Object.entries(valor).every(([k,r])=>/^[a-z0-9-]{1,60}$/.test(k) && !Object.hasOwn(Object.prototype,k) && objeto(r) &&
      typeof r.titulo==='string' && Array.isArray(r.hechos) && r.hechos.length<=90 && new Set(r.hechos).size===r.hechos.length &&
      (r.dia===undefined || Number.isInteger(r.dia) && r.dia>=0 && r.dia<90) &&
      r.hechos.every(i=>Number.isInteger(i)&&i>=0&&i<90) && Array.isArray(r.historial) &&
      r.historial.every(f=>typeof f==='string' && Number.isFinite(Date.parse(f))) &&
      (!r.hora || hora(r.hora)));
    case 'deseo': return typeof valor.texto==='string' && valor.texto.trim() && Object.hasOwn(areas,valor.area);
    case 'camino': return Number.isInteger(valor.completados) && valor.completados>=0 && valor.completados<=10;
    case 'avisos': return Object.entries(valor).every(([k,v])=>
      ['diseno','carta','practica','diario','reflexion','audio','reto'].includes(k) &&
      typeof v?.activo==='boolean' && (v.hora===undefined || hora(v.hora)));
    case 'diario': return valor.propietario===id && Array.isArray(valor.entradas) &&
      valor.entradas.every(n=>nota(n,id)) && new Set(valor.entradas.map(n=>n.id)).size===valor.entradas.length &&
      objeto(valor.borradores) && Object.values(valor.borradores).every(n=>nota(n,id));
    case 'panel':
    case 'borrador': return valor.propietario===id && valor.id===(extra?.[2] || 'principal') &&
      (valor.formato==='movil' || premium && ['ordenador','a4'].includes(valor.formato)) &&
      Array.isArray(valor.elementos) && valor.elementos.every(e=>e && (!e.foto || /^data:image\/(webp|png|jpeg);base64,/.test(e.foto)));
  }
}

export async function datosPersonales({db,bucket,id,ruta,request,responder,premium=false}) {
  const invalido = () => responder({error:'Datos no válidos.'},400);
  const conflicto = () => responder({error:'Hay cambios más recientes en tu cuenta. Recarga antes de continuar.'},409);
  const lectura = request.method==='GET';
  if (!lectura && request.method!=='PUT') return invalido();
  if(lectura && ruta==='favoritos'){
    const {results}=await db.prepare("SELECT clave,valor FROM progreso WHERE cuenta=? AND clave LIKE 'audio/%'").bind(id).all();
    const favoritos=results.map(r=>({id:r.clave.slice(6),...JSON.parse(r.valor)})).filter(a=>a.favorito);
    return responder({favoritos});
  }
  if(lectura && ruta==='vision' && premium) {
    const prefix='cuentas/'+id+'/vision/';
    const rutas=[];
    let cursor;
    do {
      const pagina=await bucket.list({prefix,cursor});
      for(const obj of pagina.objects){
        const nombre=obj.key.slice(prefix.length);
        if(obj.size>4 && adicional.test(nombre))rutas.push(nombre);
      }
      cursor=pagina.truncated ? pagina.cursor : undefined;
    } while(cursor);
    return responder({rutas});
  }
  const extra=premium && adicional.test(ruta);
  const copias=ruta.startsWith('copias/');
  if(copias)ruta=ruta.slice(7);
  const ctx={db,bucket,id,ruta,responder,conflicto,invalido,valido:(ruta,valor,id)=>valido(ruta,valor,id,premium)};
  let cambio=lectura ? undefined : await request.json().catch(()=>null);
  if(copias){
    cambio=await gestionarCopias(ctx,cambio);
    if(cambio instanceof Response)return cambio;
  }
  if (!extra && ![...grande,'deseo','camino','avisos'].includes(ruta) && !esCarta(ruta) && !esAudio(ruta)) return invalido();

  if (!lectura && (!objeto(cambio) || !Object.hasOwn(cambio,'valor') || !valido(ruta,cambio.valor,id,premium) ||
      !(cambio.version===null || typeof cambio.version==='string' && /^[a-f0-9-]{32,64}$/.test(cambio.version)))) return invalido();

  if(!lectura && !copias && !await proteger(ctx,cambio.version))return conflicto();
  if (extra || grande.includes(ruta)) {
    const clave = 'cuentas/'+id+'/'+(extra?'vision/':'')+ruta;
    if (lectura) {
      const objeto = await bucket.get(clave);
      return responder(objeto ? {valor:await objeto.json(),version:objeto.etag} : {valor:null,version:null});
    }
    const onlyIf = cambio.version ? {etagMatches:cambio.version} : {etagDoesNotMatch:'*'};
    // Se conserva una marca nula al descartar un borrador, también con control de versión.
    const escrito = await bucket.put(clave,JSON.stringify(cambio.valor),{onlyIf});
    if(!escrito)return conflicto();
    // Una subida que termine después de eliminar la cuenta no debe dejar un archivo huérfano.
    if(!await db.prepare('SELECT id FROM cuentas WHERE id=?').bind(id).first()){
      await bucket.delete(clave);
      return responder({error:'Cuenta no disponible.'},401);
    }
    return responder({version:escrito.etag});
  }

  const leer = async () => {
    const fila = await db.prepare('SELECT valor,version FROM progreso WHERE cuenta=? AND clave=?').bind(id,ruta).first();
    return responder(fila ? {valor:JSON.parse(fila.valor),version:fila.version} : {valor:null,version:null});
  };
  if (lectura) return leer();
  const valor = JSON.stringify(cambio.valor);
  const version = crypto.randomUUID();
  if (esCarta(ruta)) {
    // Solo gana la primera elección del día, incluso desde dos dispositivos.
    await db.prepare('INSERT OR IGNORE INTO progreso(cuenta,clave,valor,version) VALUES(?,?,?,?)').bind(id,ruta,valor,version).run();
    return leer();
  }
  const consulta = cambio.version
    ? db.prepare('UPDATE progreso SET valor=?,version=? WHERE cuenta=? AND clave=? AND version=?').bind(valor,version,id,ruta,cambio.version)
    : db.prepare('INSERT OR IGNORE INTO progreso(cuenta,clave,valor,version) VALUES(?,?,?,?)').bind(id,ruta,valor,version);
  return (await consulta.run()).meta.changes===1 ? responder({version}) : conflicto();
}
