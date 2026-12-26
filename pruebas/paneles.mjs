import { onRequest } from '../functions/api/paneles.js';
import { codigos, decretos, audios } from '../servidor/vision.js';
import assert from 'node:assert/strict';
const origin='https://test.local';
const issuer='https://test.cloudflareaccess.com';
const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['verify','sign']);
const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);
global.fetch=async()=>Response.json({keys:[{...jwk,kid:'prueba'}]});
const objetos=new Map();
const env={ACCESS_ISSUER:issuer,PREMIUM_AUD:'usuarias',CONTENIDO_DB:{prepare:()=>({bind:persona=>({first:async()=>persona==='premium'})})},MEDIA_PRIVADA:{
 list:async({prefix})=>({objects:[...objetos.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))}),
 get:async k=>objetos.get(k),head:async k=>objetos.get(k),
 put:async(k,json,op)=>{const actual=objetos.get(k); if(actual?.etag!==op.onlyIf.etagMatches)return null;const item={etag:crypto.randomUUID(),json:async()=>JSON.parse(json)};objetos.set(k,item);return item}
}};
const b64=obj=>Buffer.from(JSON.stringify(obj)).toString('base64url');
async function consultar(sub,id,datos){
const cab=b64({alg:'RS256',kid:'prueba'})+'.'+b64({iss:issuer,aud:['usuarias'],sub,exp:Date.now()/1000+120});
const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(cab));
const headers={Origin:origin};
if(sub) headers['Cf-Access-Jwt-Assertion']=cab+'.'+Buffer.from(sig).toString('base64url');
const request=new Request(origin+'/api/paneles'+(id?.startsWith('?') ? id : id ? '?id='+id : ''),{headers,method:datos?'PUT':'GET',body:JSON.stringify(datos)});
return onRequest({request,env})
}
const nuevo=(propietario,id)=>({propietario,id,elementos:[{texto:'ejemplo'}]});
const id=crypto.randomUUID();
assert.equal((await consultar('',id)).status,401);
assert.equal((await consultar('uno','principal',nuevo('uno','principal'))).status,200);
const guiado = await (await consultar('uno','principal')).json();
const intencion = {
  modo:'guiada', mapa:'vision', emociones:['Libre','En paz'], identidad:'Vivo junto al mar',
  contrato:{nombre:'Prueba',texto:'Mi declaración',fecha:new Date().toISOString()}
};
assert.equal((await consultar('uno','principal',{...guiado,...intencion})).status,200);
const guardado = await (await consultar('uno','principal')).json();
for (const [k,v] of Object.entries(intencion)) assert.deepEqual(guardado[k],v);
assert.equal((await consultar('otro','principal')).status,404);
assert.equal((await consultar('otro','principal',nuevo('uno','principal'))).status,403);
assert.equal((await consultar('uno','principal',nuevo('uno','principal'))).status,409);
assert.equal((await consultar('uno',id,nuevo('uno',id))).status,403);
for(const k of ['principal',id])assert.equal((await consultar('premium',k,nuevo('premium',k))).status,200);
assert.equal((await (await consultar('premium')).json()).ids.length,2);
assert.equal((await (await consultar('uno')).json()).ids.length,1);

for (const sub of ['', 'uno', 'premium']) {
  const premium = sub === 'premium';
  const permiso = await consultar(sub,'?descarga=1');
  assert.equal(permiso.status,premium ? 200 : 403);
  assert.equal((await permiso.json()).premium,premium);
}
for (const formato of ['ordenador','a4','desconocido']) {
  const p = {...nuevo('uno','principal'),formato};
  assert.equal((await consultar('uno',p.id,p)).status,formato==='desconocido' ? 400 : 403);
}
const p = await (await consultar('premium',id)).json();
p.formato = 'a4';
assert.equal((await consultar('premium',id,p)).status,200);
assert.equal((await consultar('premium',id,p)).status,409);

// Datos efímeros para comprobar el filtrado. No se conectan con el catálogo publicado.
codigos.push({ id:'privado', acceso:'premium', archivo:'test.png' });
decretos.push({ id:'privado', acceso:'premium' });
audios.profunda='pista';
objetos.set('vision/test.png',{body:new Uint8Array()});
for (const sub of ['', 'uno', 'premium']) {
  const premium = sub === 'premium';
  const {recursos} = await (await consultar(sub)).json();
  assert.equal(recursos.codigos.some(c=>c.id==='privado'),premium);
  assert.equal(recursos.decretos.some(d=>d.id==='privado'),premium);
  assert.equal(recursos.audios.profunda,premium ? 'pista' : null);
  assert.equal((await consultar(sub,'?codigo=privado')).status,premium ? 200 : 403);
}
console.log('Permisos, versiones, aislamiento, biblioteca y formatos correctos.');
