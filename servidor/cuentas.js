import { configurado, planes, verificarStripe, pagoPruebas } from './stripe-pruebas.js';
import { archivosCuenta } from './copias.js';
import { sinClave } from './sin-clave.js';
import { metodos, sitio } from './proveedores.js';
import { consumirCodigo, enviarCodigo, ficticio, hayCorreo } from './correo.js';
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

const valida = c => typeof c==='string' && /^[a-f0-9]{64}$/.test(c);
const cuentaValida = c => c.length<=254 && /^[a-z0-9._%+'-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(c);

async function autenticar(env, request, ruta, ahora, responder) {
  const db=env.CUENTAS_STAGING;
  const registro=ruta==='registro';
  const fallo = () => responder({error:'No se pudo acceder. Revisa los datos o intenta iniciar sesión.'}, 400);
  const datos = await request.json().catch(()=>null);
  const correo = typeof datos?.correo === 'string' ? datos.correo.trim().toLowerCase() : '';
  const nombre = typeof datos?.nombre === 'string' ? datos.nombre.trim() : '';
  if (!cuentaValida(correo) || (ruta!=='codigo' && !valida(datos.credencial)) ||
      (registro && (!nombre || nombre.length>28))) return fallo();
  if (!await permitido(db, request.headers.get('CF-Connecting-IP') || 'local', correo, ahora)) {
    return responder({error:'Demasiados intentos. Espera 15 minutos e inténtalo otra vez.'},429);
  }
  const actual = await db.prepare('SELECT id,sal,verificador FROM cuentas WHERE correo=?').bind(correo).first();
  if (ruta==='codigo') {
    const uso=datos.uso;
    if(!['registro','recuperar'].includes(uso) || ficticio(correo) || !hayCorreo(env))
      return responder({error:'El envío de correo no está disponible. Para probar el registro usa un correo terminado en @example.invalid.'},400);
    // Mismo mensaje y envío, exista o no una cuenta. El código no da acceso por sí solo.
    await enviarCodigo(env,correo,uso,ahora);
    return responder({ok:true});
  }
  if(registro && !ficticio(correo) && !await consumirCodigo(env,correo,'registro',datos.codigo,ahora))
    return responder({error:'Confirma el correo con un código válido o usa un correo de prueba terminado en @example.invalid.'},400);
  if(ruta==='recuperar') {
    const codigo=typeof datos.codigo==='string'?datos.codigo.toLowerCase().trim():'';
    const nuevaSal=aleatorio();
    const nuevo=await verificar(datos.credencial,nuevaSal);
    if(!actual || actual.verificador==='!') return fallo();
    if(/^[a-f0-9]{32}$/.test(codigo)) {
      const recuperacion=await db.prepare("DELETE FROM progreso WHERE cuenta=? AND clave='respaldo' AND valor=? RETURNING cuenta")
        .bind(actual.id,await resumen(codigo)).first();
      if(!recuperacion) return fallo();
    } else {
      const confirmado=await db.prepare("SELECT cuenta FROM progreso WHERE cuenta=? AND clave='confirmado'").bind(actual.id).first();
      if(!confirmado || !await consumirCodigo(env,correo,'recuperar',codigo,ahora))return fallo();
    }
    return cambiar(db,actual,nuevaSal,nuevo,responder,correo);
  }
  const sal = actual?.sal ?? aleatorio();
  const verificador = await verificar(datos.credencial, sal);
  const id = registro ? crypto.randomUUID() : actual?.id;
  if (registro ? actual : (!actual || !iguales(verificador,actual.verificador))) return fallo();
  const token = aleatorio();
  const operaciones = [];
  if (registro) operaciones.push(db.prepare(
    'INSERT INTO cuentas(id,nombre,correo,sal,verificador,creada) VALUES(?,?,?,?,?,?)'
  ).bind(id,nombre,correo,sal,verificador,ahora));
  if (registro && !ficticio(correo)) operaciones.push(db.prepare(
    "INSERT INTO progreso VALUES(?,'confirmado','true',?)").bind(id,crypto.randomUUID()));
  operaciones.push(db.prepare('INSERT INTO sesiones(huella,cuenta,vence) SELECT ?,id,? FROM cuentas WHERE id=? AND verificador=?')
    .bind(await resumen(token),ahora+duracion,id,verificador));
  const resultados=await db.batch(operaciones);
  if(resultados.at(-1).meta?.changes===0) return fallo();
  return responder({ok:true},200,cookie(token));
}

async function revocarEnlaces(db,correo){
  const {results}=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('codigos_correo','accesos_temporales')").all();
  return results.map(({name})=>db.prepare(name==='codigos_correo'
    ? 'DELETE FROM codigos_correo WHERE correo=?'
    : 'DELETE FROM accesos_temporales WHERE correo=?').bind(correo));
}

async function cambiar(db,cuenta,sal,nuevo,responder,correo) {
  const cambios=[
    db.prepare('UPDATE cuentas SET sal=?,verificador=? WHERE id=? AND verificador=? RETURNING id')
      .bind(sal,nuevo,cuenta.id,cuenta.verificador),
    db.prepare('DELETE FROM sesiones WHERE cuenta=?').bind(cuenta.id),
    db.prepare("DELETE FROM progreso WHERE cuenta=? AND clave='respaldo'").bind(cuenta.id)
  ];
  cambios.push(...await revocarEnlaces(db,correo));
  const [cambio]=await db.batch(cambios);
  if(!cambio.results.length) return responder({error:'Vuelve a iniciar sesión.'},401);
  return responder({ok:true},200,cookie());
}

async function gestionar({db,bucket,request,usuaria,ruta,ahora,responder,huella}) {
  const {id,correo}=usuaria;
  const datos=await request.json().catch(()=>null);
  if(!await permitido(db,request.headers.get('CF-Connecting-IP')||'local',correo,ahora))
    return responder({error:'Espera 15 minutos antes de volver a intentarlo.'},429);
  const fila=await db.prepare('SELECT id,sal,verificador FROM cuentas WHERE id=?').bind(id).first();
  if(fila?.verificador==='!') {
    if(!['eliminar','salir-otras'].includes(ruta) || !datos)return responder({error:'Acción no disponible.'},400);
    if(usuaria.metodo!=='muestra' && usuaria.vence-ahora<duracion-600)
      return responder({error:'Por seguridad, cierra sesión y vuelve a entrar antes de continuar.'},400);
  } else if(!fila || !valida(datos?.actual) || !iguales(await verificar(datos.actual,fila.sal),fila.verificador))
    return responder({error:'Comprueba tu contraseña actual.'},400);
  if(ruta==='salir-otras') {
    await db.batch([db.prepare('DELETE FROM sesiones WHERE cuenta=? AND huella<>?').bind(id,huella),...await revocarEnlaces(db,correo)]);
    return responder({ok:true});
  }
  if(ruta==='respaldo') {
    const codigo=aleatorio().slice(0,32);
    await db.prepare("INSERT OR REPLACE INTO progreso(cuenta,clave,valor,version) SELECT id,'respaldo',?,? FROM cuentas WHERE id=? AND verificador=?")
      .bind(await resumen(codigo),crypto.randomUUID(),id,fila.verificador).run();
    return responder({codigo});
  }
  if(ruta==='cambiar') {
    if(!valida(datos.nueva) || iguales(datos.actual,datos.nueva))
      return responder({error:'Elige una contraseña distinta.'},400);
    const sal=aleatorio();
    return cambiar(db,fila,sal,await verificar(datos.nueva,sal),responder,correo);
  }
  if(datos.confirmar!=='ELIMINAR')return responder({error:'Escribe ELIMINAR para confirmar.'},400);
  // Solo las rutas privadas conocidas de esta cuenta. El catálogo no se toca.
  const archivos=archivosCuenta(id);
  await bucket.delete(archivos);
  await db.batch([...await revocarEnlaces(db,correo),db.prepare('DELETE FROM cuentas WHERE id=?').bind(id)]);
  // Una segunda limpieza cubre escrituras que estuvieran en curso al revocar la cuenta.
  await bucket.delete(archivos);
  if(bucket.list) {
    for (;;) {
      const pagina=await bucket.list({prefix:'cuentas/'+id+'/vision/',limit:500});
      if(!pagina.objects.length)break;
      await bucket.delete(pagina.objects.map(o=>o.key));
      if(!pagina.truncated)break;
    }
  }
  return responder({ok:true},200,cookie());
}

// El permiso de pruebas exige sesión vigente y una identidad de Google verificada.
const cuentaPiloto = '856baa134dd697ae894f8d4c74160815605563e670d1df8842da6158fe6eaa26';
export async function sesionPruebas(request,env,ahora=Math.floor(Date.now()/1000)) {
    const db=env.CUENTAS_STAGING;
    if(!db || new URL(request.url).origin!==sitio) return {usuaria:null};
    const token = request.headers.get('Cookie')?.split(/;\s*/).find(c=>c.startsWith(nombreCookie+'='))?.slice(nombreCookie.length+1);
    const huella = /^[a-f0-9]{64}$/.test(token || '') ? await resumen(token) : null;
    const usuaria = huella ? await db.prepare(
      `SELECT id,nombre,correo,vence,(SELECT valor FROM progreso WHERE cuenta=cuentas.id AND clave='metodo') AS metodo
       FROM cuentas JOIN sesiones ON cuentas.id=sesiones.cuenta WHERE huella=? AND vence>?`
    ).bind(huella,ahora).first() : null;
    if(usuaria?.metodo==='google' && await resumen(usuaria.correo) === (env.PREMIUM_PRUEBAS_SHA256 || cuentaPiloto)) {
      const identidad=await db.prepare("SELECT cuenta FROM identidades WHERE proveedor='google' AND cuenta=?").bind(usuaria.id).first();
      if(identidad) usuaria.premium=true;
    }
    if(usuaria) await verificarStripe(env,usuaria,ahora,request.headers.get('X-Volver-Stripe')==='1');
    return {usuaria,huella};
}

export async function cuentas(request, env, privado) {
  const responder = (datos,status=200,valor) => Response.json(datos, {status, headers:{
    ...privado, 'Cache-Control':'private, no-store', 'Cross-Origin-Resource-Policy':'same-origin', ...(valor ? {'Set-Cookie':valor} : {})
  }});
  const denegar = () => responder({error:'Vuelve a iniciar sesión.'},401);
  const url = new URL(request.url);
  const ruta = url.pathname.slice('/api/cuenta/'.length);
  const metodo = request.method;
  if (request.headers.has('Sec-Fetch-Site') && !['same-origin','none'].includes(request.headers.get('Sec-Fetch-Site'))) return denegar();
  if (url.search || !['GET','POST','PUT'].includes(metodo) ||
      (metodo !== 'GET' && (request.headers.get('Origin') !== url.origin ||
      request.headers.get('Content-Type')?.split(';')[0] !== 'application/json'))) return denegar();
  if (metodo !== 'GET') {
    const n = Number(request.headers.get('Content-Length'));
    const max = (['panel','borrador'].includes(ruta) || /^(panel|borrador)\//.test(ruta)) ? 16000000 : ruta==='retos' ? 256000 : ruta==='diario' ? 4000000 : 16384;
    if (!Number.isInteger(n) || n<=0 || n>max) return responder({error:'Tamaño de archivo no admitido.'},413);
  }
  const db = env.CUENTAS_STAGING;
  const privadoR2 = env.PERSONAL_STAGING;
  const ahora = Math.floor(Date.now()/1000);
  const indisponible = () => responder({error:'No podemos conectar con tu cuenta. Inténtalo más tarde.'},503);
  if (!db || !privadoR2) return indisponible();
  try {
    const {usuaria,huella} = await sesionPruebas(request,env,ahora);
    if (ruta==='sesion' && metodo==='GET') return responder({usuaria,stripe:{disponible:configurado(env),planes},correoDisponible:hayCorreo(env),metodos:metodos(env)});
    if (['iniciar','confirmar'].includes(ruta) && metodo==='POST') {
      if(usuaria)return responder({error:'Ya hay una sesión abierta. Ciérrala antes de cambiar de cuenta.'},409);
      return await sinClave({request,env,ruta,ahora,responder,permitido,aleatorio,resumen,cookie,cuentaValida});
    }
    if (['registro','acceso','codigo','recuperar'].includes(ruta) && metodo==='POST') {
      if (usuaria) return responder({error:'Ya hay una sesión abierta. Recarga la página.'},409);
      return await autenticar(env,request,ruta,ahora,responder);
    }
    // Impide que una pestaña abierta con otra cuenta escriba con una cookie nueva.
    if (!usuaria || request.headers.get('X-Cuenta') !== usuaria.id) return denegar();
    if(ruta==='stripe' && metodo==='POST') {
      if(!await permitido(db,request.headers.get('CF-Connecting-IP')||'local','stripe/'+usuaria.id,ahora))
        return responder({error:'Demasiados intentos. Espera unos minutos.'},429);
      return await pagoPruebas(request,env,usuaria,ahora,responder);
    }
    if(ruta==='perfil' && metodo==='PUT'){
      const datos=await request.json().catch(()=>null);
      const nombre=typeof datos?.nombre==='string'?datos.nombre.normalize('NFC').trim().replace(/ +/g,' '):'';
      if(!nombre || nombre.length>28 || /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(nombre) ||
          typeof datos.anterior!=='string' || Object.keys(datos).some(k=>!['nombre','anterior'].includes(k)))
        return responder({error:'Escribe un nombre de hasta 28 caracteres.'},400);
      const r=await db.prepare('UPDATE cuentas SET nombre=? WHERE id=? AND nombre=?')
        .bind(nombre,usuaria.id,datos.anterior).run();
      return r.meta.changes===1?responder({nombre}):responder({error:'Tu nombre ha cambiado. Recarga antes de continuar.'},409);
    }
    if (ruta==='resumen' && metodo==='GET') {
      // Solo contadores y presencia. No incluir textos, imágenes, códigos ni identificadores de sesión.
      const id=usuaria.id;
      const [datos,panel,borrador,diario,retos]=await Promise.all([
        db.prepare(`SELECT
          (SELECT count(*) FROM sesiones WHERE cuenta=? AND vence>?) AS sesiones,
          count(CASE WHEN clave='respaldo' THEN 1 END) AS respaldo,
          count(CASE WHEN clave='deseo' THEN 1 END) AS deseo,
          count(CASE WHEN clave='avisos' THEN 1 END) AS avisos,
          count(CASE WHEN clave LIKE 'carta/%' THEN 1 END) AS cartas,
          count(CASE WHEN clave LIKE 'audio/%' THEN 1 END) AS audios,
          max(CASE WHEN clave='camino' THEN json_extract(valor,'$.completados') END) AS camino
          FROM progreso WHERE cuenta=?`).bind(id,ahora,id).first(),
        privadoR2.head('cuentas/'+id+'/panel'),
        privadoR2.head('cuentas/'+id+'/borrador'),
        privadoR2.get('cuentas/'+id+'/diario'),
        privadoR2.get('cuentas/'+id+'/retos')
      ]);
      const notas=await diario?.json();
      const lista=await retos?.json();
      return responder({...datos,panel:!!panel,borrador:!!borrador && borrador.size>4,
        entradas:notas?.entradas.length ?? 0,borradores:Object.keys(notas?.borradores ?? {}).length,
        retos:Object.keys(lista ?? {}).length});
    }
    if (ruta==='salir' && metodo==='POST') {
      await db.prepare('DELETE FROM sesiones WHERE huella=?').bind(huella).run();
      return responder({ok:true},200,cookie());
    }
    if(metodo==='POST' && ruta==='salir-todas') {
      await db.batch([db.prepare('DELETE FROM sesiones WHERE cuenta=?').bind(usuaria.id),...await revocarEnlaces(db,usuaria.correo)]);
      return responder({ok:true},200,cookie());
    }
    if(metodo==='POST' && ['respaldo','eliminar','cambiar','salir-otras'].includes(ruta))
      return await gestionar({db,bucket:privadoR2,request,usuaria,ruta,ahora,responder,huella});
    return await datosPersonales({db,bucket:privadoR2,id:usuaria.id,ruta,request,responder,premium:usuaria.premium===true});
  } catch {
    return indisponible();
  }
}
