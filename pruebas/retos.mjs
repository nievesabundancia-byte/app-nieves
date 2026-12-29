import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { guardar, leer, publicar as publicarRegistro } from '../servidor/catalogo.js';
import { contenido } from '../servidor/contenido.js';
const sql=new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('../migrations/0001_contenido.sql',import.meta.url),'utf8'));
const media=new Map(),publicados=new Map();
globalThis.FixedLengthStream=TransformStream;
const env={
  CONTENIDO_DB:{prepare(query){
    const stmt=sql.prepare(query);
    const con=(...args)=>({
      first:()=>stmt.get(...args),
      run:()=>({meta:stmt.run(...args)}),
      all:()=>({results:stmt.all(...args)})
    });
    return {...con(),bind:con};
  }},
  MEDIA_BASE_URL:'https://example.invalid/muestras/',
  MEDIA_PRIVADA:{head:k=>media.has(k),get:k=>({body:new Blob([media.get(k)]).stream(),httpMetadata:{contentType:'image/webp'}})},
  MEDIA_PUBLICA:{put:async(k,b)=>publicados.set(k,await new Response(b).text())}
};
async function api(ruta,metodo='GET',valor,status=200,admin=true){
  const request=new Request('https://example.invalid/api/contenido/'+ruta,{method:metodo,headers:{Origin:'https://example.invalid'},body:JSON.stringify(valor)});
  const [grupo,id,accion]=ruta.split('/');
  const anterior=id && await leer(env.CONTENIDO_DB,id);
  const res=grupo!=='admin' || !admin ? await contenido({request,env,params:{ruta:ruta.split('/')}})
    : accion==='publicar' ? await publicarRegistro(env,anterior,valor.revision)
    : accion==='duplicar' ? await guardar(env.CONTENIDO_DB,{...anterior,id:undefined})
    : await guardar(env.CONTENIDO_DB,valor,anterior);
  const datos=await res.json();
  assert.equal(res.status,status,JSON.stringify(datos));
  return datos;
}
await api('admin','GET',undefined,403,false);
function recurso(tipo){
  const clave=tipo+'/'+crypto.randomUUID();
  media.set(clave,clave);
  return clave;
}
const portada=recurso('portada');
const audio=await api('admin','POST',{tipo:'audio',titulo:'Prueba',duracion:8,tema:'Test',practica:'Test',
  archivo:recurso('audio'),portada,descripcion:'Una práctica de prueba'},201);
const dias=[1,2,3].map(n=>({titulo:'Día '+n,resumen:'Avance '+n,imagen:recurso('portada'),actividades:[
  {tipo:'lectura',texto:'Solo al participar'}, n===3?{tipo:'ejercicio',texto:'Escribe'}:{tipo:'audio',audio:audio.id}
]}));
const reto=await api('admin','POST',{tipo:'reto',titulo:'Reto',portada,vertical:recurso('portada'),horizontal:recurso('portada'),
  diaria:recurso('portada'),descripcion:'Prueba',dias},201);
assert.deepEqual(await api('catalogo'),[]);
const publicar=(x,status)=>api('admin/'+x.id+'/publicar','POST',{revision:x.revision},status);
await publicar(reto,422);
await publicar(audio);
const publicado=await publicar(reto);
const detalle=await api('catalogo/'+reto.id);
assert.equal(detalle.dias.length,3);
assert.equal(detalle.dias[0].actividades[1].audio,audio.id);
assert.equal(detalle.dias[1].actividades[1].audio,audio.id);
assert.equal(detalle.dias[2].actividades[1].tipo,'ejercicio');
assert.equal(publicados.get(detalle.vertical.split('/muestras/')[1]),reto.vertical);
assert.ok(!JSON.stringify(detalle).includes(dias[0].imagen));
const copia=await api('admin/'+reto.id+'/duplicar','POST',{},201);
assert.equal(copia.estado,'borrador');
assert.equal(copia.portada,portada);
assert.equal(copia.dias[0].actividades[1].audio,audio.id);
const premium=await api('admin/'+copia.id,'PUT',{...copia,acceso:'premium'});
await publicar(premium);
const ficha=(await api('catalogo')).find(x=>x.id===premium.id);
assert.equal(ficha.avance[0],'Avance 1');
assert.ok(!JSON.stringify(ficha).includes('Solo al participar'));
await api('catalogo/'+premium.id,'GET',undefined,403,false);
for(const ruta of [premium.id+'/abrir',premium.id+'/practica',audio.id+'/reproducir']) {
  await api('admin/'+ruta,'GET',undefined,403,false);
}
const cambio=await api('admin/'+reto.id,'PUT',{revision:publicado.revision,nuevo:true,orden:5});
assert.equal(cambio.dias.length,3);
assert.equal(cambio.orden,5);
console.log('Publicación, biblioteca, tres días, encuadres, copia y acceso Premium verificados.');
