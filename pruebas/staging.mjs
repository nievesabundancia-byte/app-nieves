import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { accesoPruebas } from '../servidor/staging.js';
import { onRequest } from '../functions/_middleware.js';

const rutas = JSON.parse(readFileSync(new URL('../public/_routes.json', import.meta.url)));
assert.deepEqual(rutas, { version: 1, include: ['/*'], exclude: [] });
const web = 'https://manifiesta-con-nieves-prueba.pages.dev';
const pruebas = 'https://staging.manifiesta-con-nieves-prueba.pages.dev';
const clave = randomBytes(24).toString('base64url');
const ejecutar = accesoPruebas(createHash('sha256').update(clave).digest('hex'));
const env = new Proxy({ ASSETS: { fetch(req) {
  assert.equal(req.headers.has('Cookie'), false);
  return new Response('asset');
} } }, { get(obj, key) { if(key==='CUENTAS_STAGING')return {prepare:()=>({first:async()=>null})};
  if(key==='PERSONAL_STAGING')return {};
  assert.equal(key, 'ASSETS'); return obj[key]; } });
const consultar = (ruta, init, origin = pruebas, handler = ejecutar) =>
  handler({ request: new Request(origin + ruta, init), env, next() {
    assert.equal(origin, web, 'Una prueba intentó usar datos reales');
    return new Response('original');
  } });
const entrar = (valor, origin = pruebas, handler) => {
  const body = new URLSearchParams({clave:valor}).toString();
  return consultar('/entrar', { method:'POST', body,
    headers: { Origin:origin, 'Content-Type':'application/x-www-form-urlencoded', 'Content-Length':String(body.length) }
  }, pruebas, handler);
};
const formulario = await consultar('/', {}, pruebas, onRequest);
assert.match(await formulario.text(), /Clave de pruebas/);
assert.equal(formulario.headers.get('Referrer-Policy'), 'same-origin');
assert.equal((await entrar(clave, pruebas, onRequest)).status, 403);
assert.equal((await entrar(clave, web)).status, 403);
assert.equal((await entrar('incorrecta')).status, 403);
assert.equal((await entrar('x'.repeat(300))).status, 403);
const acceso = await entrar(clave);
assert.equal(acceso.status, 303);
const cookie = acceso.headers.get('Set-Cookie');
for (const campo of ['__Host-', 'HttpOnly', 'Secure', 'Path=/', 'SameSite=Lax']) assert.ok(cookie.includes(campo));
const sesion = { headers:{ Cookie:'otra=valor; ' + cookie.split(';')[0] } };
assert.equal((await consultar('/', sesion, 'https://12345678.manifiesta-con-nieves-prueba.pages.dev')).status, 403);
for (const ruta of ['/api/paneles', '/api/contenido/catalogo', '/estilo.css']) {
  assert.equal((await consultar(ruta)).status, 403);
  const r = await consultar(ruta, sesion);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('Cache-Control'), /no-store/);
  assert.match(r.headers.get('X-Robots-Tag'), /noindex/);
  for (const method of ['POST','PUT','PATCH','DELETE']) {
    assert.equal((await consultar(ruta, { ...sesion, method })).status, 403);
  }
  assert.equal(await (await consultar(ruta, {}, web, onRequest)).text(), 'original');
}
for (const ruta of ['/contenido/', '/api/contenido/admin', '/api/paneles?id=real', '/sw.js']) {
  assert.equal((await consultar(ruta, sesion)).status, 403);
}
assert.equal((await (await consultar('/api/paneles', sesion)).json()).local, true);
assert.deepEqual(await (await consultar('/api/contenido/catalogo', sesion)).json(), []);
console.log('Acceso, sesión, separación de datos y rutas de pruebas verificados.');

assert.equal((await consultar('/api/cuenta/registro',{...sesion,method:'POST'})).status,403);
assert.equal((await consultar('/volver')).status,403);
const state=randomBytes(32).toString('hex');
const campos=new URLSearchParams({state,code:'codigo',user:'privado'}).toString();
for(const proveedor of ['apple','google']){
  const apple=proveedor==='apple';
  const respuesta=await consultar('/auth/'+proveedor+(apple?'':'?'+campos),apple?{
    method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','Content-Length':String(campos.length)},body:campos
  }:{});
  assert.equal(respuesta.status,303);
  assert.equal(respuesta.headers.get('Location'),pruebas+'/volver#proveedor='+proveedor+'&state='+state+'&code=codigo');
  assert.equal(respuesta.headers.has('Set-Cookie'),false);
}
