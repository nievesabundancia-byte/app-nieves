import { SignJWT, importPKCS8, createLocalJWKSet, jwtVerify, base64url } from './lib/jose.mjs';
import { hayCorreo } from './correo.js';

export const sitio='https://staging.manifiesta-con-nieves-prueba.pages.dev';
export function metodos(env) {
  return {
    google:!!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    apple:!!(env.APPLE_SERVICES_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY),
    correo:hayCorreo(env)
  };
}
const config={
  google:{
    inicio:'https://accounts.google.com/o/oauth2/v2/auth',
    token:'https://oauth2.googleapis.com/token',
    claves:'https://www.googleapis.com/oauth2/v3/certs',
    issuer:['https://accounts.google.com','accounts.google.com']
  },
  apple:{
    inicio:'https://appleid.apple.com/auth/authorize',
    token:'https://appleid.apple.com/auth/token',
    claves:'https://appleid.apple.com/auth/keys',
    issuer:'https://appleid.apple.com'
  }
};
function parametros(env,proveedor){
  return {
    client_id:proveedor==='apple'?env.APPLE_SERVICES_ID:env.GOOGLE_CLIENT_ID,
    redirect_uri:sitio+'/auth/'+proveedor
  };
}
export async function redireccion(env,proveedor,state,nonce,vinculo) {
  const url=new URL(config[proveedor].inicio);
  const apple=proveedor==='apple';
  const opciones=apple ? {response_mode:'form_post',scope:'email'} : {
    scope:'openid email profile',prompt:'select_account',code_challenge_method:'S256',
    code_challenge:base64url.encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(vinculo))))
  };
  url.search=new URLSearchParams({...parametros(env,proveedor),response_type:'code',state,nonce,...opciones});
  return url.href;
}
async function secretoApple(env){
  const pem=env.APPLE_PRIVATE_KEY.replaceAll('\\n','\n');
  const clave=await importPKCS8(pem,'ES256');
  return new SignJWT({}).setProtectedHeader({alg:'ES256',kid:env.APPLE_KEY_ID})
    .setIssuer(env.APPLE_TEAM_ID).setSubject(env.APPLE_SERVICES_ID)
    .setAudience(config.apple.issuer).setIssuedAt().setExpirationTime('5m').sign(clave);
}
async function json(url,opciones) {
  // En Pages, "error" depende de la fecha de compatibilidad. No seguir
  // redirecciones y rechazar cualquier respuesta que no sea satisfactoria.
  const res=await fetch(url,{...opciones,redirect:'manual',signal:AbortSignal.timeout(9000)});
  if(!res.ok)throw Error('Proveedor no disponible');
  return res.json();
}
export async function verificarProveedor(env,proveedor,code,nonce,vinculo) {
  const {token,claves,issuer}=config[proveedor];
  const datos=parametros(env,proveedor);
  const secreto=proveedor==='apple'?{client_secret:await secretoApple(env)}:
    {client_secret:env.GOOGLE_CLIENT_SECRET,code_verifier:vinculo};
  const {id_token}=await json(token,{method:'POST',
    headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({...datos,...secreto,grant_type:'authorization_code',code})});
  const llaves=createLocalJWKSet(await json(claves,{cf:{cacheTtl:300}}));
  const {payload:p}=await jwtVerify(id_token,llaves,{
    issuer,audience:datos.client_id,algorithms:['RS256'],maxTokenAge:'10m',
    requiredClaims:['exp','iat','sub','nonce'],clockTolerance:5
  });
  if(p.nonce!==nonce || !p.sub || typeof p.sub!=='string' || p.sub.length>255 ||
      (p.azp!==undefined && p.azp!==datos.client_id) ||
      (Array.isArray(p.aud) && p.aud.length>1 && !p.azp))throw Error('Identidad no válida');
  return {sub:p.sub,correo:[true,'true'].includes(p.email_verified)?p.email:null,nombre:p.given_name};
}

// Apple vuelve con un POST de otro sitio, sin las cookies privadas. Aquí no se
// abre ninguna sesión. La app confirma el código desde su propio origen.
export async function volver(request,privado) {
  const url=new URL(request.url);
  const proveedor=url.pathname.slice('/auth/'.length);
  let resultado={error:'cancelado'};
  try{
    let campos;
    if(proveedor==='apple' && request.method==='POST' &&
       request.headers.get('Content-Type')?.split(';')[0]==='application/x-www-form-urlencoded' &&
       Number(request.headers.get('Content-Length'))>0 && Number(request.headers.get('Content-Length'))<=16384)
      campos=new URLSearchParams(await request.text());
    if(proveedor==='google' && request.method==='GET')campos=url.searchParams;
    const state=campos?.get('state'),code=campos?.get('code');
    if(/^[a-f0-9]{64}$/.test(state) && code && code.length<=4096)resultado={proveedor,state,code};
  }catch{ /* No reflejar errores ni datos personales de los proveedores. */ }
  return new Response(null,{status:303,headers:{...privado,
    Location:sitio+'/volver#'+new URLSearchParams(resultado)}});
}
