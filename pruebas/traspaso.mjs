import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { contenido } from '../servidor/contenido.js';
import { preparar, comparar, necesarios, transferir } from '../public/contenido/traspaso.js';
globalThis.FixedLengthStream=class extends TransformStream {constructor(){super();}};
function entorno() {
  const sql=new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../migrations/0001_contenido.sql',import.meta.url),'utf8'));
  const originales=new Map(),publicos=new Map();
  return {originales,publicos,CONTENIDO_DB:{prepare(query){
    const stmt=sql.prepare(query);
    const con=(...args)=>({
      first:()=>stmt.get(...args),
      run:()=>({meta:stmt.run(...args)}),
      all:()=>({results:stmt.all(...args)})
    });
    return {...con(),bind:con};
  }},
  MEDIA_BASE_URL:'https://example.invalid/muestras/',
  MEDIA_PRIVADA:{
    head:k=>originales.get(k),get:k=>originales.has(k)?{...originales.get(k),body:originales.get(k).blob.stream()}:null,
    put:async(k,b,meta)=>{
      const blob=await new Response(b,{headers:{'Content-Type':meta.httpMetadata.contentType}}).blob();
      originales.set(k,{...meta,blob,size:blob.size,httpEtag:'"'+k+'"'});
    }
  },
  MEDIA_PUBLICA:{put:async(k,b)=>publicos.set(k,await new Response(b).text()),delete:ks=>ks.forEach(k=>publicos.delete(k))}};
}
const prueba=entorno(), destino=entorno();
let cortar=false;
async function api(env,ruta,{method='GET',body}={}) {
  const headers={Origin:'https://example.invalid'};
  if(body instanceof Blob) headers['Content-Length']=String(body.size);
  const request=new Request('https://example.invalid'+ruta,{method,headers,body});
  return contenido({request,env,params:{ruta:ruta.slice('/api/contenido/'.length).split('/')}},true);
}
const base='/api/contenido/admin';
globalThis.fetch=async (url,op)=>{
  assert.ok(url.startsWith(base));
  if(cortar && url.endsWith('/publicar') && destino.publicos.size>0) throw Error('Corte de red');
  return api(destino,url,op);
};
async function crearArchivo(tipo) {
  const clave=tipo+'/'+crypto.randomUUID();
  const body=new Blob([clave],{type:tipo==='audio'?'audio/mpeg':'image/png'});
  assert.equal((await api(prueba,base+'/archivos/'+clave,{method:'PUT',body})).status,200);
  return clave;
}
async function publicar(valor) {
  const post=async(r,d)=> (await api(prueba,base+r,{method:'POST',body:JSON.stringify(d)})).json();
  const ficha=await post('',{descripcion:'Prueba',acceso:'gratis',...valor});
  const resultado=await post('/'+ficha.id+'/publicar',{revision:ficha.revision});
  assert.equal(resultado.estado,'publicado');
  return resultado;
}
const portada=await crearArchivo('portada');
const audio=await publicar({tipo:'audio',titulo:'Calma',archivo:await crearArchivo('audio'),portada,duracion:17,practica:'Test',tema:'Test'});
const dias=[1,2,3].map(n=>({titulo:'Día '+n,resumen:'Avance',actividades:[n===3?{tipo:'ejercicio',texto:'Escribe'}:{tipo:'audio',audio:audio.id}]}));
dias[0].imagen=await crearArchivo('portada');
const reto=await publicar({tipo:'reto',titulo:'Tres días',portada,vertical:await crearArchivo('portada'),horizontal:portada,diaria:portada,dias});
const plan=preparar(reto.id,[audio,reto]);
assert.deepEqual(plan,[audio,reto]);
assert.equal(necesarios(plan).size,4);
assert.throws(()=>preparar(reto.id,[reto]),/audios/);
assert.throws(()=>preparar(audio.id,[{...audio,estado:'borrador'}]),/publicado/);
assert.throws(()=>preparar(audio.id,[{...audio,archivo:'../otro'}]),/archivos/);
assert.throws(()=>comparar(plan,[{...audio,titulo:'Cambiado'}]),/otra versión/);
assert.throws(()=>preparar(reto.id,[reto,{...audio,acceso:'premium'}]),/acceso/);
let copias=0;
const recibir=async(k,etiqueta)=>{
  const objeto=prueba.originales.get(k);
  if(etiqueta){assert.equal(etiqueta,objeto.httpEtag);return null;}
  copias++;
  return objeto.blob;
};
const pasar=fichas=>transferir(fichas,recibir,()=>{});
cortar=true;
await assert.rejects(pasar(plan),/Corte/);
const leer=async()=> (await api(destino,base)).json();
assert.equal((await leer()).filter(f=>f.estado==='publicado').length,1);
cortar=false;
await pasar(plan);
await pasar(plan);
assert.equal(copias,4);
assert.equal((await leer()).length,2);
assert.ok(comparar(plan,await leer()).every(p=>p.paso==='Reutilizar'));
assert.equal(destino.publicos.size,5);
const premium=await publicar({...audio,id:crypto.randomUUID(),archivo:await crearArchivo('audio'),acceso:'premium',titulo:'Privado'});
await pasar(preparar(premium.id,[premium]));
assert.ok(destino.originales.has(premium.archivo));
assert.ok(![...destino.publicos.values()].includes(premium.archivo));
assert.equal((await leer()).length,3);
assert.equal(copias,5);
console.log('Traspaso entre dos catálogos aislados correcto. Tres días, audio reutilizado, portadas, interrupción, reintento, conflictos y Premium.');
