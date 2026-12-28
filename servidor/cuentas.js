import { datosPersonales } from './personales.js';

const codificar = texto => new TextEncoder().encode(texto);
const hex = buffer => Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2,'0')).join('');
const aleatorio = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const resumen = async valor => hex(await crypto.subtle.digest('SHA-256', codificar(valor)));
const nombreCookie = '__Host-nieves-sesion';
const duracion = 7 * 86400;
const cookie = (token = '') =>
  `${nombreCookie}=${token}; Max-Age=${token ? duracion : 0}; Path=/; Secure; HttpOnly; SameSite=Strict`;

async function verificar(credencial, sal) {
  // Segunda derivación con sal aleatoria, tras PBKDF2 del navegador. La credencial también es secreta.
  const key = await crypto.subtle.importKey('raw', codificar(credencial), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name:'PBKDF2', salt:codificar(sal), iterations:100000, hash:'SHA-256' }, key, 256));
}

function iguales(a,b) {
  if (a.length !== b.length) return false;
  if (crypto.subtle.timingSafeEqual) return crypto.subtle.timingSafeEqual(codificar(a),codificar(b));
  let diferencia = 0;
  for (let i=0; i<a.length; i++) diferencia |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferencia === 0;
}

async function permitido(db, ip, correo, ahora) {
  const contador = async clave => db.prepare(
    'INSERT INTO intentos(clave,hasta,total) VALUES(?,?,1) ON CONFLICT(clave) DO UPDATE SET total=total+1 RETURNING total'
  ).bind(await resumen(clave), ahora + 900);
  const periodo = Math.floor(ahora / 900);
  const [red, cuenta] = await db.batch([
    await contador('ip/'+periodo+'/'+ip), await contador('cuenta/'+periodo+'/'+correo),
    db.prepare('DELETE FROM intentos WHERE hasta <= ?').bind(ahora),
    db.prepare('DELETE FROM sesiones WHERE vence <= ?').bind(ahora)
  ]);
  return red.results[0].total <= 60 && cuenta.results[0].total <= 12;
}

async function autenticar(db, request, registro, ahora, responder) {
  const fallo = () => responder({error:'No se pudo acceder. Revisa los datos o intenta iniciar sesión.'}, 400);
  const datos = await request.json().catch(()=>null);
  const correo = typeof datos?.correo === 'string' ? datos.correo.trim().toLowerCase() : '';
  const nombre = typeof datos?.nombre === 'string' ? datos.nombre.trim() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) || correo.length>254 ||
      typeof datos.credencial !== 'string' || !/^[0-9a-f]{64}$/.test(datos.credencial) ||
      (registro && (!nombre || nombre.length>28))) return fallo();
  if (!await permitido(db, request.headers.get('CF-Connecting-IP') || 'local', correo, ahora)) {
    return responder({error:'Demasiados intentos. Espera 15 minutos e inténtalo otra vez.'},429);
  }
  const actual = await db.prepare('SELECT id,sal,verificador FROM cuentas WHERE correo=?').bind(correo).first();
  const sal = actual?.sal ?? aleatorio();
  const verificador = await verificar(datos.credencial, sal);
  const id = registro ? crypto.randomUUID() : actual?.id;
  if (registro ? actual : (!actual || !iguales(verificador,actual.verificador))) return fallo();
  const token = aleatorio();
  const operaciones = [];
  if (registro) operaciones.push(db.prepare(
    'INSERT INTO cuentas(id,nombre,correo,sal,verificador,creada) VALUES(?,?,?,?,?,?)'
  ).bind(id,nombre,correo,sal,verificador,ahora));
  operaciones.push(db.prepare('INSERT INTO sesiones(huella,cuenta,vence) VALUES(?,?,?)')
    .bind(await resumen(token),id,ahora+duracion));
  await db.batch(operaciones);
  return responder({ok:true},200,cookie(token));
}

export async function cuentas(request, env, privado) {
  const responder = (datos,status=200,valor) => Response.json(datos, {status, headers:{
    ...privado, ...(valor ? {'Set-Cookie':valor} : {})
  }});
  const denegar = () => responder({error:'Vuelve a iniciar sesión.'},401);
  const url = new URL(request.url);
  const ruta = url.pathname.slice('/api/cuenta/'.length);
  const metodo = request.method;
  if (url.search || !['GET','POST','PUT'].includes(metodo) ||
      (metodo !== 'GET' && (request.headers.get('Origin') !== url.origin ||
      request.headers.get('Content-Type')?.split(';')[0] !== 'application/json'))) return denegar();
  if (metodo !== 'GET') {
    const n = Number(request.headers.get('Content-Length'));
    const max = ['panel','borrador'].includes(ruta) ? 16000000 : ruta==='retos' ? 256000 : ruta==='diario' ? 4000000 : 16384;
    if (!Number.isInteger(n) || n<=0 || n>max) return responder({error:'Tamaño de archivo no admitido.'},413);
  }
  const db = env.CUENTAS_STAGING;
  const privadoR2 = env.PERSONAL_STAGING;
  const ahora = Math.floor(Date.now()/1000);
  const indisponible = () => responder({error:'No podemos conectar con tu cuenta. Inténtalo más tarde.'},503);
  if (!db || !privadoR2) return indisponible();
  try {
    const token = request.headers.get('Cookie')?.split(/;\s*/).find(c=>c.startsWith(nombreCookie+'='))?.slice(nombreCookie.length+1);
    const huella = /^[a-f0-9]{64}$/.test(token || '') ? await resumen(token) : null;
    const usuaria = huella ? await db.prepare(
      'SELECT id,nombre,correo FROM cuentas JOIN sesiones ON cuentas.id=sesiones.cuenta WHERE huella=? AND vence>?'
    ).bind(huella,ahora).first() : null;
    if (ruta==='sesion' && metodo==='GET') return responder({usuaria});
    if (['registro','acceso'].includes(ruta) && metodo==='POST') {
      if (usuaria) return responder({error:'Ya hay una sesión abierta. Recarga la página.'},409);
      return await autenticar(db,request,ruta==='registro',ahora,responder);
    }
    // Impide que una pestaña abierta con otra cuenta escriba con una cookie nueva.
    if (!usuaria || request.headers.get('X-Cuenta') !== usuaria.id) return denegar();
    if (ruta==='salir' && metodo==='POST') {
      await db.prepare('DELETE FROM sesiones WHERE huella=?').bind(huella).run();
      return responder({ok:true},200,cookie());
    }
    return await datosPersonales({db,bucket:privadoR2,id:usuaria.id,ruta,request,responder});
  } catch {
    return indisponible();
  }
}
