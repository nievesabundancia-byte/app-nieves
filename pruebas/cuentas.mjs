import './retos.mjs';
import { accesoPruebas } from '../servidor/staging.js';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import { combinarCambios } from '../public/modulos/sincronizar.js';
import { cuentas } from '../servidor/cuentas.js';

const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('../staging/cuentas.sql',import.meta.url),'utf8'));
const db = {
  prepare(query) {
    const stmt = sql.prepare(query);
    return {all:()=>({results:stmt.all()}),run:()=>stmt.run(),first:()=>stmt.get(),bind(...args) {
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
  list:({prefix})=>({objects:[...objetos].filter(([k])=>k.startsWith(prefix)).map(([key,o])=>({key,size:o.size}))}),
  head:k=>objetos.get(k),
  get:k=>objetos.get(k),
  delete:ks=>[ks].flat().forEach(k=>objetos.delete(k)),
  put(k,s,{onlyIf}) {
    if (objetos.get(k)?.etag !== onlyIf.etagMatches) return null;
    const dato = {uploaded:new Date(),text:()=>s,size:Buffer.byteLength(s),etag:randomBytes(16).toString('hex'),json:()=>JSON.parse(s)};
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
  const method=body ? ['stripe','iniciar','confirmar','acceso','registro','salir','respaldo','cambiar','recuperar','salir-todas','salir-otras','eliminar','codigo'].includes(ruta)?'POST':'PUT' : 'GET';
  const request=new Request(origen+'/api/cuenta/'+ruta,{body,headers,method});
  const r=await cuentas(request,env,{});
  assert.equal(r.status,status,ruta);
  assert.match(r.headers.get('Cache-Control'),/no-store/);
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
// Stripe simulado localmente. No se envían datos ni se accede a servicios externos.
{
  const original=globalThis.fetch;
  const iniciar={plan:'mensual',accion:'iniciar'};
  const cuenta={...a};
  const cambios=new Set();
  let c,creadas=0,peticiones=0,bajas=0;
  globalThis.fetch=async (url,op)=>{
    peticiones++;
    assert.equal(new URL(url).origin,'https://api.stripe.com');
    assert.equal(op.headers.Authorization,'Bearer '+env.STRIPE_TEST_SECRET_KEY);
    if(url.endsWith('/checkout/sessions')) {
      const datos=new URLSearchParams(op.body);
      const intento=datos.get('client_reference_id');
      const anual=creadas===1;
      assert.equal(datos.get('subscription_data[metadata][intento]'),intento);
      assert.equal(datos.get('line_items[0][price_data][unit_amount]'),anual?'9999':'999');
      assert.equal(datos.get('line_items[0][price_data][recurring][interval]'),anual?'year':'month');
      assert.equal(datos.get('success_url'),origen+'/?pago=volver#perfil');
      assert.ok(op.headers['Idempotency-Key']);
      c={id:'cs_test_'+(++creadas),mode:'subscription',livemode:false,status:'open',payment_status:'unpaid',
        url:'https://checkout.stripe.com/c/pay/cs_test_'+creadas,client_reference_id:intento};
    }
    if(url.endsWith('/expire'))return Response.json({...c,status:'expired'});
    assert.notEqual(op.method,'DELETE');
    if(url.endsWith('/subscriptions/sub_test')){
      assert.equal(op.method,'POST');
      assert.match(op.body,/^cancel_at_period_end=(true|false)$/);
      const clave=op.headers['Idempotency-Key'];
      assert.ok(clave && !cambios.has(clave));
      cambios.add(clave);
      c.subscription.cancel_at_period_end=op.body.endsWith('true');
      if(c.subscription.cancel_at_period_end) bajas++;
      return Response.json(c.subscription);
    }
    return Response.json(c);
  };
  try {
    env.STRIPE_TEST_SECRET_KEY='sk_live_invalida';
    await pedir('stripe',cuenta,iniciar,503);
    assert.equal(peticiones,0);
    env.STRIPE_TEST_SECRET_KEY='sk_test_'+'x'.repeat(24);
    await pedir('stripe',{},iniciar,401);
    await pedir('stripe',{...a,id:b.id},iniciar,401);
    await pedir('stripe',a,{...iniciar,plan:'otro'},400);
    const primera=await pedir('stripe',a,{...iniciar,importe:1});
    assert.equal((await pedir('stripe',a,iniciar)).url,primera.url);
    assert.equal(creadas,1);
    assert.ok(!(await pedir('sesion',a)).usuaria.premium);
    await pedir('stripe',a,{...iniciar,plan:'anual'});
    assert.equal(creadas,2);
    const actualizar=async()=>{
      sql.exec('UPDATE stripe_pruebas SET revisado=0');
      return (await pedir('sesion',a)).usuaria;
    };
    c.status='complete';
    c.subscription={id:'sub_test',livemode:false,status:'active',metadata:{intento:c.client_reference_id},
      items:{data:[{price:{unit_amount:9999,currency:'eur',recurring:{interval:'year'}},current_period_end:Math.floor(Date.now()/1000)+3600}]}};
    assert.ok(!(await actualizar()).premium);
    c.payment_status='paid';
    c.livemode=true;
    assert.ok(!(await actualizar()).premium);
    c.livemode=false;
    assert.equal((await actualizar()).planStripe,'anual');
    assert.equal((await pedir('sesion',a)).usuaria.premium,true);
    assert.ok(!(await pedir('sesion',b)).usuaria.premium);
    await pedir('stripe',a,iniciar,409);
    c.subscription.status='past_due';
    assert.ok(!(await actualizar()).premium);
    c.subscription.status='active';
    const baja={plan:'anual',accion:'cancelar'};
    const item=c.subscription.items.data[0];
    const hasta=item.current_period_end;
    // Simula la tabla de staging anterior y conserva su fila activa.
    sql.exec('ALTER TABLE stripe_pruebas DROP COLUMN baja');
    assert.equal((await actualizar()).stripeSinRenovacion,false);
    const resultado=await pedir('stripe',a,baja);
    assert.ok(resultado.cancelada && resultado.sinRenovacion);
    assert.equal(resultado.hasta,hasta);
    for(const u of [(await pedir('sesion',a)).usuaria,await actualizar()]){
      assert.ok(u.premium && u.stripeSinRenovacion);
      assert.equal(u.stripeHasta,hasta);
    }
    await pedir('stripe',a,baja);
    assert.equal(bajas,1);
    const reactivar={plan:'anual',accion:'reactivar',hasta};
    await pedir('stripe',b,reactivar,409);
    const activa=await pedir('stripe',a,reactivar);
    assert.equal(activa.sinRenovacion,false);
    assert.equal(activa.hasta,hasta);
    assert.equal((await pedir('sesion',a)).usuaria.stripeSinRenovacion,false);
    assert.equal((await actualizar()).premium,true);
    await pedir('stripe',a,reactivar);
    assert.equal(cambios.size,2);
    await pedir('stripe',a,baja);
    assert.equal(bajas,2);
    assert.equal((await actualizar()).stripeSinRenovacion,true);
    await pedir('stripe',a,iniciar,409);
    assert.ok(!(await pedir('sesion',b)).usuaria.premium);
    sql.exec('UPDATE stripe_pruebas SET hasta=1');
    assert.ok(!(await pedir('sesion',a)).usuaria.premium);
    item.current_period_end=1;
    assert.ok(!(await actualizar()).premium);
    sql.exec('DELETE FROM intentos');
    await pedir('stripe',a,reactivar,409);
    assert.equal(creadas,2);
    assert.equal(cambios.size,3);
    c.subscription.status='canceled';
    assert.ok(!(await actualizar()).premium);
    assert.equal(sql.prepare('SELECT count(*) AS n FROM stripe_pruebas').get().n,0);
    console.log('Stripe simulado: sesión, planes, reintento, pago, impago, aislamiento y cancelación correctos.');
  } finally { globalThis.fetch=original; delete env.STRIPE_TEST_SECRET_KEY; }
}
const nota={id:crypto.randomUUID(),tipo:'libre',fecha:'2026-12-30',creada:new Date().toISOString(),
  propietario:a.id,contenido:'Texto privado',respuestas:[{pregunta:'',valor:'Texto privado'}]};
const diario={propietario:a.id,entradas:[nota],borradores:{}};
const panel={id:'principal',propietario:a.id,formato:'movil',elementos:[{texto:'Ejemplo'}]};
for(const [clave,valor] of Object.entries({
  deseo:{area:'amor',texto:'Un deseo'},camino:{completados:4},avisos:{diario:{activo:true,hora:'09:00'}},
  retos:{'muestra-calma':{titulo:'Calma',hechos:[0,1],historial:[],hora:'09:00'}},
  diario,panel,borrador:panel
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
await pedir('resumen',{},undefined,401);
await pedir('resumen',{...a,id:b.id},undefined,401);
const resumen=await pedir('resumen',a);
assert.equal(resumen.entradas,1);
assert.equal(resumen.panel,true);
assert.equal(resumen.borrador,true);
assert.equal(resumen.camino,4);
assert.equal(resumen.cartas,1);
assert.equal(resumen.retos,1);
assert.equal(resumen.sesiones,1);
assert(!JSON.stringify(resumen).includes(nota.contenido));
assert.equal((await pedir('resumen',b)).entradas,0);
await pedir('diario',b,{valor:{...diario,propietario:b.id},version:null},400);
await pedir('diario',b,{valor:{propietario:b.id,entradas:[],borradores:{libre:'mal formado'}},version:null},400);
await pedir('avisos',b,{valor:{diario:{activo:true,hora:'24:60'}},version:null},400);
await pedir('carta/2026-02-31',b,undefined,400);
const remoto={...diario,entradas:[nota,{...nota,id:'segunda'}]};
const local={...diario,entradas:[nota,{...nota,id:'tercera'}]};
const fusion=combinarCambios('diario',diario,local,remoto);
assert.deepEqual(fusion.entradas.map(n=>n.id),[nota.id,'segunda','tercera']);
assert.throws(()=>combinarCambios('diario',diario,{...diario,entradas:[{...nota,contenido:'A'}]},
  {...diario,entradas:[{...nota,contenido:'B'}]}),/otro dispositivo/);
assert.throws(()=>combinarCambios('diario',diario,{...diario,borradores:{[nota.id]:nota}},
  {...diario,entradas:[{...nota,contenido:'B'}]}),/otro dispositivo/);
assert.deepEqual(combinarCambios('camino',null,{completados:1},{completados:4}),{completados:4});
assert.deepEqual(combinarCambios('retos',null,{uno:{}},{dos:{}}),{uno:{},dos:{}});
assert.throws(()=>combinarCambios('retos',null,{uno:{dia:1}},{uno:{dia:2}}),/otro dispositivo/);
const extra=await identificar({...ana,correo:'bea@example.invalid'},'acceso');
assert.equal((await pedir('resumen',b)).sesiones,2);
await pedir('salir-otras',b,{actual:'0'.repeat(64)},400);
await pedir('salir-otras',b,{actual:ana.credencial});
await pedir('resumen',extra,undefined,401);
assert.equal((await pedir('resumen',b)).sesiones,1);
const cambioPerfil={nombre:'  Ana   María  ',anterior:'Ana'};
await pedir('perfil',{},cambioPerfil,401);
await pedir('perfil',{...a,id:b.id},cambioPerfil,401);
await pedir('perfil',a,{...cambioPerfil,correo:'nuevo@example.test'},400);
for(const nombre of ['  ','x'.repeat(29),'x\ny'])await pedir('perfil',a,{...cambioPerfil,nombre},400);
assert.equal((await pedir('perfil',a,cambioPerfil)).nombre,'Ana María');
await pedir('perfil',a,cambioPerfil,409);
assert.equal((await pedir('sesion',b)).usuaria.nombre,'Ana');
await pedir('copias/diario',{},undefined,401);
await pedir('copias/diario',{...a,id:b.id},undefined,401);
for(const ruta of ['respaldo','metodo','confirmado','copias/diario','audio/uno'])
  await pedir('copias/'+ruta,a,undefined,400);
for(const [clave,valor] of Object.entries({
  diario:remoto,panel:{...panel,elementos:[]},borrador:null,retos:{},
  deseo:{area:'amor',texto:'Otra prueba'},camino:{completados:6},avisos:{}
})){
  const ruta='copias/'+clave;
  const inicial=await pedir(clave,a);
  const listado=await pedir(ruta,a);
  assert.equal(listado.copias[0].tipo,'automatica');
  assert(!JSON.stringify(listado).includes(nota.contenido));
  assert.deepEqual((await pedir(ruta,b)).copias,[]);
  const crear={accion:'crear',version:inicial.version,copia:null};
  await pedir(ruta,a,crear);
  await pedir(ruta,a,crear,409);
  const copia=(await pedir(ruta,a)).copias.find(c=>c.tipo==='manual').version;
  const restaurar={accion:'restaurar',tipo:'manual',copia,version:null};
  await pedir(ruta,b,restaurar,409);
  const cambio=await pedir(clave,a,{version:inicial.version,valor});
  await pedir(ruta,a,{...restaurar,version:inicial.version},409);
  await pedir(ruta,a,{...restaurar,version:cambio.version,copia:'antigua'},409);
  assert.deepEqual((await pedir(clave,a)).valor,valor);
  const recuperada=await pedir(ruta,a,{...restaurar,version:cambio.version});
  assert.deepEqual((await pedir(clave,a)).valor,inicial.valor);
  const deshacer=(await pedir(ruta,a)).copias.find(c=>c.tipo==='anterior');
  const deshecha=await pedir(ruta,a,{accion:'restaurar',tipo:'anterior',copia:deshacer.version,version:recuperada.version});
  assert.deepEqual((await pedir(clave,a)).valor,valor);
  await pedir(ruta,a,{accion:'restaurar',tipo:'automatica',copia:listado.copias[0].version,version:deshecha.version});
  assert.deepEqual((await pedir(clave,a)).valor,inicial.valor);
}
assert.equal((await pedir(dia,a)).valor,'geo-01');
console.log('Perfil y siete apartados con copias automáticas, manuales, deshacer, conflictos y aislamiento correctos.');
await pedir('salir',a,{});
await pedir('diario',a,undefined,401);
const otra=await identificar({...ana,correo:ana.correo.toUpperCase()},'acceso');
assert.equal((await pedir('sesion',otra)).usuaria.nombre,'Ana María');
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

import { generateKeyPair, exportPKCS8, exportJWK, SignJWT } from 'jose';
sql.exec('DELETE FROM intentos');
delete env.RESEND_STAGING_KEY;
assert.deepEqual((await pedir('sesion')).metodos,{google:false,apple:false,correo:false});
for(const proveedor of ['google','apple','correo'])await pedir('iniciar',{},{proveedor},503);
const parametros=url=>Object.fromEntries(new URLSearchParams(new URL(url).hash.slice(1)));
const iniciar=(proveedor,correo)=>pedir('iniciar',{},{proveedor,correo});
async function completar(inicio,datos){
  const sesion=await pedir('confirmar',inicio,datos);
  const {usuaria}=await pedir('sesion',sesion);
  return {...sesion,...usuaria};
}
const ejemplo=await iniciar('muestra',ana.correo);
const muestra=await completar(ejemplo,parametros(ejemplo.ejemplo));
assert.equal(muestra.metodo,'muestra');
assert.notEqual(muestra.correo,ana.correo);
await pedir('eliminar',muestra,{confirmar:'ELIMINAR'});
env.RESEND_STAGING_KEY=crypto.randomUUID();
await pedir('iniciar',{},{proveedor:'muestra'},503);
try {
  let enlace;
  globalThis.fetch=async(url,{body})=>{
    assert.equal(url,'https://api.resend.com/emails');
    enlace=parametros(JSON.parse(body).text.split('\n')[2]);
    return Response.json({ok:true});
  };
  const correo='enlace@example.test';
  const primero=await iniciar('correo',correo);
  assert(!JSON.stringify(primero).includes(enlace.state));
  await pedir('confirmar',{},enlace,400);
  const nuevaCuenta=await completar(primero,enlace);
  assert.equal(nuevaCuenta.metodo,'correo');
  await pedir('confirmar',primero,enlace,400);
  await pedir('acceso',{},{...ana,correo},400);
  await pedir('deseo',nuevaCuenta,{valor:{area:'amor',texto:'Un deseo'},version:null});
  const antiguo=await iniciar('correo',correo);
  const caducado=enlace;
  await pedir('iniciar',{},{proveedor:'correo',correo},429);
  sql.exec('UPDATE accesos_temporales SET vence=vence-61');
  const segundo=await iniciar('correo',correo);
  await pedir('confirmar',antiguo,caducado,400);
  const repetida=await completar(segundo,enlace);
  assert.equal(repetida.id,nuevaCuenta.id);
  assert.equal((await pedir('deseo',repetida)).valor.texto,'Un deseo');
  const caduca=await iniciar('correo',correo);
  sql.exec('UPDATE accesos_temporales SET vence=0');
  await pedir('confirmar',caduca,enlace,400);
  const anterior=await iniciar('correo',simulada.correo);
  assert.equal((await completar(anterior,enlace)).id,sql.prepare('SELECT id FROM cuentas WHERE correo=?').get(simulada.correo).id);
  console.log('Correo simulado, caducidad, uso único, navegador, cuenta anterior y guardado correctos.');

  const pendiente=await iniciar('correo',correo);
  await pedir('salir-otras',repetida,{});
  await pedir('confirmar',pendiente,enlace,400);
  await pedir('resumen',nuevaCuenta,undefined,401);
  const ultimo=await iniciar('correo',correo);
  const ultimoEnlace=enlace;
  const firma=await generateKeyPair('RS256');
  const jwk={...await exportJWK(firma.publicKey),kid:'prueba'};
  const apple=await generateKeyPair('ES256',{extractable:true});
  Object.assign(env,{GOOGLE_CLIENT_ID:'cliente-google',GOOGLE_CLIENT_SECRET:'prueba',
    APPLE_SERVICES_ID:'cliente-apple',APPLE_TEAM_ID:'equipo',APPLE_KEY_ID:'clave',
    APPLE_PRIVATE_KEY:await exportPKCS8(apple.privateKey)});
  for(const proveedor of ['google','apple']){
    const google=proveedor==='google';
    const issuer=google?'https://accounts.google.com':'https://appleid.apple.com';
    const aud='cliente-'+proveedor;
    async function entrar(status,extra={}){
      const inicio=await iniciar(proveedor);
      const config=new URL(inicio.url).searchParams;
      assert.equal(config.get('redirect_uri'),origen+'/auth/'+proveedor);
      if(google){
        assert.equal(config.get('code_challenge_method'),'S256');
        const pruebaPKCE=createHash('sha256').update(inicio.cookie.split('=')[1]).digest('base64url');
        assert.equal(config.get('code_challenge'),pruebaPKCE);
        assert.equal(config.get('scope'),'openid email profile');
        assert.equal(config.get('access_type'),null);
        assert.equal(config.has('client_secret'),false);
        assert.equal(new URL(inicio.url).origin,'https://accounts.google.com');
      }
      else assert.equal(config.get('response_mode'),'form_post');
      globalThis.fetch=async(url,{body,redirect,headers}={})=>{
        assert.equal(redirect,'manual');
        if(!body)return Response.json({keys:[jwk]});
        assert.equal(headers['Content-Type'],'application/x-www-form-urlencoded');
        assert.equal(body.get('client_id'),aud);
        assert.equal(body.get('code'),'ejemplo');
        if(google)assert.equal(body.get('code_verifier'),inicio.cookie.split('=')[1]);
        else assert.equal(body.get('client_secret').split('.').length,3);
        const id_token=await new SignJWT({nonce:config.get('nonce'),sub:'identidad',aud,iss:issuer,
          email:proveedor+'@example.test',email_verified:true,...extra}).setProtectedHeader({alg:'RS256',kid:'prueba'})
          .setIssuedAt().setExpirationTime('5m').sign(firma.privateKey);
        return Response.json({id_token});
      };
      const datos={state:config.get('state'),proveedor,code:'ejemplo'};
      if(status!==200)return pedir('confirmar',inicio,datos,status);
      return completar(inicio,datos);
    }
    await entrar(400,{nonce:'otro'});
    await entrar(400,{aud:'otro'});
    await entrar(400,{email_verified:false});
    await entrar(409,{email:correo});
    const alta=await entrar(200);
    assert.equal(alta.metodo,proveedor);
    await pedir('deseo',alta,{valor:{area:'amor',texto:'Mi ejemplo'},version:null});
    const regreso=await entrar(200,{email:undefined});
    assert.equal(regreso.id,alta.id);
    assert.equal((await pedir('deseo',regreso)).valor.texto,'Mi ejemplo');
    await pedir('deseo',{...regreso,id:nuevaCuenta.id},undefined,401);
    await entrar(409,{sub:'otra'});
    assert.ok(!alta.premium);
    env.PREMIUM_PRUEBAS_SHA256=createHash('sha256').update(alta.correo).digest('hex');
    assert.equal(!!(await pedir('sesion',regreso)).usuaria.premium,google);
    if(google) {
      const llave=randomBytes(24).toString('base64url');
      const api=accesoPruebas(createHash('sha256').update(llave).digest('hex'));
      const ver=(ruta,cuenta)=>api({env,request:new Request(origen+'/api/'+ruta,{
        headers:{Cookie:'__Host-nieves-pruebas='+llave+'; '+cuenta.cookie}})});
      sql.exec(readFileSync(new URL('../migrations/0001_contenido.sql',import.meta.url),'utf8'));
      const reto=crypto.randomUUID();
      sql.prepare("INSERT INTO contenido VALUES (?,'reto','publicado','premium',?,1,'hoy')").run(reto,JSON.stringify({dias:[{titulo:'Solo Premium'}]}));
      const recurso='contenido/catalogo/'+reto;
      const listado=await ver('contenido/catalogo',alta);
      assert.equal(listado.headers.get('X-Nieves-Premium'),'1');
      assert.equal((await ver('contenido/catalogo',repetida)).headers.get('X-Nieves-Premium'),'0');
      assert.ok(!(await listado.json()).some(item=>item.dias));
      assert.equal((await ver(recurso,repetida)).status,403);
      assert.equal((await (await ver(recurso,alta)).json()).dias[0].titulo,'Solo Premium');
      assert.equal((await ver('paneles?descarga=1',repetida)).status,403);
      assert.equal((await ver('paneles?descarga=1',alta)).status,200);
      assert.equal((await (await ver('paneles',alta)).json()).premium,true);
      const valor={propietario:alta.id,id:crypto.randomUUID(),formato:'ordenador',elementos:[]};
      const ruta='panel/'+valor.id;
      await pedir(ruta,alta,{valor,version:null});
      await pedir('borrador/'+valor.id,alta,{valor:{...valor,formato:'a4'},version:null});
      assert.equal((await pedir('vision',regreso)).rutas.length,2);
      assert.deepEqual((await pedir(ruta,regreso)).valor,valor);
      await pedir(ruta,repetida,undefined,400);
      await pedir(ruta,alta,{valor,version:null},409);
      await pedir('panel/'+crypto.randomUUID(),alta,{valor,version:null},400);
      await pedir('salir',regreso,{});
      assert.equal((await ver(recurso,regreso)).status,403);
      console.log('Premium de staging, reto, descarga, paneles, borradores y cierre de sesión verificados.');
    }
    delete env.PREMIUM_PRUEBAS_SHA256;
    await pedir('eliminar',alta,{confirmar:'ELIMINAR'});
    assert.equal(sql.prepare('SELECT cuenta FROM identidades WHERE proveedor=?').get(proveedor),undefined);
    console.log(proveedor,'simulado con firma, identidad estable y rechazo de vinculación incorrecta.');
  }
  sql.prepare('UPDATE sesiones SET vence=vence-601 WHERE cuenta=?').run(repetida.id);
  await pedir('eliminar',repetida,{confirmar:'ELIMINAR'},400);
  sql.prepare('UPDATE sesiones SET vence=vence+601 WHERE cuenta=?').run(repetida.id);
  await pedir('eliminar',repetida,{confirmar:'ELIMINAR'});
  await pedir('confirmar',ultimo,ultimoEnlace,400);
  await pedir('resumen',repetida,undefined,401);
  console.log('Reautenticación para borrar y revocación de enlaces pendientes correctas.');
}finally{globalThis.fetch=original;}
