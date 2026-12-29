import './retos.mjs';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import { cuentas } from '../servidor/cuentas.js';

const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('../staging/cuentas.sql',import.meta.url),'utf8'));
const db = {
  prepare(query) {
    const stmt = sql.prepare(query);
    return {run:()=>stmt.run(),first:()=>stmt.get(),bind(...args) {
      return {
        first:()=>stmt.get(...args),
        run:()=>({meta:stmt.run(...args)}),
        all:()=>({results:stmt.all(...args)})
      };
    }};
  },
  batch:lista=>lista.map(q=>q.all())
};
const objetos = new Map();
const bucket = {
  get:k=>objetos.get(k),
  delete:ks=>[ks].flat().forEach(k=>objetos.delete(k)),
  put(k,s,{onlyIf}) {
    if (objetos.get(k)?.etag !== onlyIf.etagMatches) return null;
    const dato = {etag:randomBytes(16).toString('hex'),json:()=>JSON.parse(s)};
    objetos.set(k,dato);
    return dato;
  }
};
const origen='https://staging.manifiesta-con-nieves-prueba.pages.dev';
const env={CUENTAS_STAGING:db,PERSONAL_STAGING:bucket};
async function pedir(ruta, cuenta={}, datos, status=200, origin=origen) {
  const body=JSON.stringify(datos);
  const headers={'Content-Type':'application/json',Origin:origin,Cookie:cuenta.cookie||'','X-Cuenta':cuenta.id||''};
  if(body) headers['Content-Length']=String(Buffer.byteLength(body));
  const method=body ? ['acceso','registro','salir','respaldo','cambiar','recuperar','salir-todas','eliminar','codigo'].includes(ruta)?'POST':'PUT' : 'GET';
  const request=new Request(origen+'/api/cuenta/'+ruta,{body,headers,method});
  const r=await cuentas(request,env,{});
  assert.equal(r.status,status,ruta);
  const cookie=r.headers.get('Set-Cookie');
  if(cookie) assert.match(cookie,/Secure; HttpOnly; SameSite=Strict/);
  return {...await r.json(),cookie:cookie?.split(';')[0]};
}
const ana={nombre:'Ana',correo:'ana@example.invalid',credencial:randomBytes(32).toString('hex')};
async function identificar(datos,ruta='registro') {
  const {cookie}=await pedir(ruta,{},datos);
  const {usuaria}=await pedir('sesion',{cookie});
  assert.equal(datos.correo.toLowerCase(),usuaria.correo);
  return {id:usuaria.id,cookie};
}
const a=await identificar(ana);
const b=await identificar({...ana,correo:'bea@example.invalid'});
await pedir('registro',{},ana,400);
await pedir('acceso',{}, {...ana,credencial:'0'.repeat(64)},400);
await pedir('deseo',{},undefined,401);
await pedir('deseo',{...a,id:b.id},undefined,401);
await pedir('deseo',a,{},401,'https://otro.invalid');
const panel={id:'principal',propietario:a.id,formato:'movil',elementos:[{texto:'Ejemplo'}]};
for(const [clave,valor] of Object.entries({
  deseo:{area:'amor',texto:'Un deseo'},camino:{completados:4},avisos:{diario:{activo:true,hora:'09:00'}},
  retos:{'muestra-calma':{titulo:'Calma',hechos:[0,1],historial:[],hora:'09:00'}},
  diario:{propietario:a.id,entradas:[{texto:'Prueba'}],borradores:{}},panel,borrador:panel
})) {
  const cambio={valor,version:null};
  const guardado=await pedir(clave,a,cambio);
  assert.ok(guardado.version);
  assert.deepEqual((await pedir(clave,a)).valor,valor);
  assert.equal((await pedir(clave,b)).valor,null);
  await pedir(clave,a,cambio,409);
  await pedir(clave,a,{valor,version:guardado.version});
}
await pedir('panel',b,{valor:panel,version:null},400);
const dia='carta/2026-12-27';
await pedir(dia,a,{valor:'geo-01',version:null});
assert.equal((await pedir(dia,a,{valor:'geo-02',version:null})).valor,'geo-01');
assert.equal((await pedir(dia,b)).valor,null);
await pedir('salir',a,{});
await pedir('diario',a,undefined,401);
const otra=await identificar({...ana,correo:ana.correo.toUpperCase()},'acceso');
assert.deepEqual((await pedir('panel',otra)).valor,panel);
const audio={titulo:'Pausa',favorito:true,segundo:17,velocidad:1.25,terminado:false};
await pedir('audio/pausa',otra,{valor:audio,version:null});
assert.deepEqual((await pedir('favoritos',otra)).favoritos,[{id:'pausa',...audio}]);
assert.deepEqual((await pedir('favoritos',b)).favoritos,[]);
await pedir('respaldo',otra,undefined,400);
const nueva=randomBytes(32).toString('hex');
const pruebas={...ana,correo:'nuevo@example.invalid'};
const c=await identificar(pruebas);
const d=await identificar(pruebas,'acceso');
await pedir('respaldo',c,{actual:nueva},400);
const {codigo}=await pedir('respaldo',c,{actual:ana.credencial});
assert.equal(codigo.length,32);
assert(!JSON.stringify(sql.prepare('SELECT * FROM progreso').all()).includes(codigo));
await pedir('recuperar',{}, {...pruebas,credencial:nueva,codigo});
await pedir('recuperar',{}, {...pruebas,credencial:nueva,codigo},400);
for(const cuenta of [c,d])await pedir('deseo',cuenta,undefined,401);
await pedir('acceso',{},pruebas,400);
const e=await identificar({...pruebas,credencial:nueva},'acceso');
await pedir('cambiar',e,{actual:nueva,nueva:ana.credencial});
await pedir('deseo',e,undefined,401);
const f=await identificar(pruebas,'acceso');
await pedir('salir-todas',f,{});
await pedir('deseo',f,undefined,401);
await pedir('eliminar',otra,{actual:ana.credencial},400);
await pedir('eliminar',otra,{actual:ana.credencial,confirmar:'ELIMINAR'});
assert.equal([...objetos.keys()].filter(k=>k.startsWith('cuentas/'+a.id+'/')).length,0);
for(const tabla of ['progreso','sesiones'])assert.equal(sql.prepare('SELECT 1 FROM '+tabla+' WHERE cuenta=?').get(a.id),undefined);
await pedir('acceso',{},ana,400);
assert.equal((await pedir('sesion',b)).usuaria.id,b.id);
const simulada={...ana,correo:'correo@example.test'};
await pedir('registro',{},simulada,400);
env.RESEND_STAGING_KEY=randomBytes(32).toString('hex');
env.REMITENTE_STAGING='Pruebas <test@example.test>';
const original=globalThis.fetch;
let recibido;
globalThis.fetch=async(url,{body})=>{
  assert.equal(url,'https://api.resend.com/emails');
  recibido=JSON.parse(body).text.match(/[a-f0-9]{8}/)[0];
  return Response.json({ok:true});
};
try{
  const {correo}=simulada;
  const respuesta=await pedir('codigo',{},{correo,uso:'registro'});
  assert(!JSON.stringify(respuesta).includes(recibido));
  await pedir('registro',{}, {...simulada,codigo:'incorrecto'},400);
  const g=await identificar({...simulada,codigo:recibido});
  await pedir('codigo',{},{correo,uso:'recuperar'});
  sql.exec('UPDATE codigos_correo SET vence=0');
  await pedir('recuperar',{},{correo,credencial:nueva,codigo:recibido},400);
  await pedir('codigo',{},{correo,uso:'recuperar'});
  await pedir('recuperar',{},{correo,credencial:nueva,codigo:recibido});
  await pedir('recuperar',{},{correo,credencial:ana.credencial,codigo:recibido},400);
  await pedir('diario',g,undefined,401);
  await identificar({...simulada,credencial:nueva},'acceso');
}finally{globalThis.fetch=original;}
console.log('Recuperación, correo simulado, caducidad, cambios de contraseña, cierre remoto, favoritas y eliminación correctos.');
sql.exec('UPDATE sesiones SET vence=0');
await pedir('deseo',b,undefined,401);
for(let i=0;i<12;i++) await pedir('acceso',{}, {...ana,correo:'nadie@example.invalid'},400);
await pedir('acceso',{}, {...ana,correo:'nadie@example.invalid'},429);
console.log('Registro, sesiones, aislamiento, versiones y límites correctos.');
