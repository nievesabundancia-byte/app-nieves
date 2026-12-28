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
    return {bind(...args) {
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
  put(k,s,{onlyIf}) {
    if (objetos.get(k)?.etag !== onlyIf.etagMatches) return null;
    const dato = {etag:randomBytes(16).toString('hex'),json:()=>JSON.parse(s)};
    objetos.set(k,dato);
    return dato;
  }
};
const origen='https://staging.manifiesta-con-nieves-prueba.pages.dev';
async function pedir(ruta, cuenta={}, datos, status=200, origin=origen) {
  const body=JSON.stringify(datos);
  const headers={'Content-Type':'application/json',Origin:origin,Cookie:cuenta.cookie||'','X-Cuenta':cuenta.id||''};
  if(body) headers['Content-Length']=String(Buffer.byteLength(body));
  const method=body ? ['acceso','registro','salir'].includes(ruta)?'POST':'PUT' : 'GET';
  const request=new Request(origen+'/api/cuenta/'+ruta,{body,headers,method});
  const r=await cuentas(request,{CUENTAS_STAGING:db,PERSONAL_STAGING:bucket},{});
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
sql.exec('UPDATE sesiones SET vence=0');
await pedir('deseo',otra,undefined,401);
for(let i=0;i<12;i++) await pedir('acceso',{}, {...ana,correo:'nadie@example.invalid'},400);
await pedir('acceso',{}, {...ana,correo:'nadie@example.invalid'},429);
console.log('Registro, sesiones, aislamiento, versiones y límites correctos.');
