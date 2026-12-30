import { ficticio, enviarEnlace } from './correo.js';
import { sitio, metodos, redireccion, verificarProveedor } from './proveedores.js';

const llave='__Host-nieves-enlace';
const limpio=valor=>typeof valor==='string'?valor.trim():'';
const valido=valor=>typeof valor==='string' && /^[a-f0-9]{64}$/.test(valor);
const sinAcceso='Este enlace ya no está disponible. Pide otro desde este navegador.';

async function preparar(db){
  // Inicialización idempotente para la base de pruebas ya existente.
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS accesos_temporales (
      huella TEXT PRIMARY KEY, proveedor TEXT NOT NULL, navegador TEXT NOT NULL,
      nonce TEXT NOT NULL, correo TEXT, nombre TEXT, vence INTEGER NOT NULL)`),
    db.prepare('CREATE INDEX IF NOT EXISTS accesos_vence ON accesos_temporales(vence)'),
    db.prepare(`CREATE TABLE IF NOT EXISTS identidades (
      proveedor TEXT NOT NULL, sujeto TEXT NOT NULL,
      cuenta TEXT NOT NULL REFERENCES cuentas(id) ON DELETE CASCADE,
      PRIMARY KEY(proveedor,sujeto))`)
  ]);
}

export async function sinClave({request,env,ruta,ahora,responder,permitido,aleatorio,resumen,cookie,cuentaValida}){
  const db=env.CUENTAS_STAGING;
  const datos=await request.json().catch(()=>null);
  const proveedor=datos?.proveedor;
  const prueba=proveedor==='muestra' && !metodos(env).correo;
  const correo=proveedor==='correo';
  if(new URL(request.url).origin!==sitio || (!prueba && (!['google','apple','correo'].includes(proveedor) || !metodos(env)[proveedor])))
    return responder({error:'Este acceso aún no está configurado en pruebas.'},503);
  const ip=request.headers.get('CF-Connecting-IP') || 'local';
  const fallo=()=>responder({error:sinAcceso},400);
  if(ruta==='iniciar'){
    const destinataria=correo?limpio(datos.correo).toLowerCase():'';
    if(correo && (!cuentaValida(destinataria) || ficticio(destinataria)))
      return responder({error:'Revisa tu dirección de correo.'},400);
    if(!await permitido(db,ip,destinataria || proveedor+'/'+ip,ahora))
      return responder({error:'Espera unos minutos antes de volver a intentarlo.'},429);
    await preparar(db);
    const state=aleatorio(),vinculo=aleatorio(),nonce=aleatorio();
    const huella=await resumen(state);
    const cabecera=llave+'='+vinculo+'; Path=/; Max-Age=600; Secure; HttpOnly; SameSite=Strict';
    const operaciones=[db.prepare('DELETE FROM accesos_temporales WHERE vence<=?').bind(ahora)];
    if(correo){
      // Mientras haya un enlace pendiente, esperar un minuto para reemplazarlo.
      operaciones.push(db.prepare("DELETE FROM accesos_temporales WHERE proveedor='correo' AND correo=? AND vence<=?")
        .bind(destinataria,ahora+540));
    }
    operaciones.push(db.prepare(`INSERT INTO accesos_temporales
      SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM accesos_temporales WHERE proveedor='correo' AND correo=?)
      RETURNING vence`).bind(huella,proveedor,await resumen(vinculo),nonce,destinataria||null,
        limpio(datos.nombre).slice(0,28),ahora+600,destinataria||null));
    const resultados=await db.batch(operaciones);
    if(!resultados.at(-1).results.length)
      return responder({error:'Ya hay un enlace reciente. Espera un minuto antes de solicitar otro.'},429);
    if(!correo && !prueba)
      return responder({url:await redireccion(env,proveedor,state,nonce,vinculo)},200,cabecera);
    const enlace=sitio+'/volver#'+new URLSearchParams({proveedor,state});
    // El ejemplo siempre crea una identidad efímera nueva. No acepta una dirección elegida.
    if(prueba)return responder({ejemplo:enlace},200,cabecera);
    try{await enviarEnlace(env,destinataria,enlace);}
    catch{
      await db.prepare('DELETE FROM accesos_temporales WHERE huella=?').bind(huella).run();
      return responder({error:'No se pudo enviar el enlace. Inténtalo más tarde.'},503);
    }
    return responder({ok:true},200,cabecera);
  }
  const vinculo=request.headers.get('Cookie')?.split(/;\s*/).find(c=>c.startsWith(llave+'='))?.slice(llave.length+1);
  if(!valido(vinculo)||!valido(datos.state)) return fallo();
  const fila=await db.prepare(`DELETE FROM accesos_temporales
    WHERE huella=? AND navegador=? AND proveedor=? AND vence>? RETURNING nonce,correo,nombre`)
    .bind(await resumen(datos.state),await resumen(vinculo),proveedor,ahora).first();
  if(!fila)return fallo();
  let email=fila.correo,nombre=fila.nombre,cuenta,sujeto;
  if(prueba)email=crypto.randomUUID()+'@example.invalid';
  else if(correo){
    cuenta=await db.prepare(`SELECT c.id FROM cuentas c JOIN progreso p ON p.cuenta=c.id
      WHERE c.correo=? AND p.clave='confirmado' AND p.valor='true'`).bind(email).first();
  }else{
    if(!limpio(datos.code) || datos.code.length>4096)return fallo();
    let ident;
    try{ident=await verificarProveedor(env,proveedor,datos.code,fila.nonce,vinculo);}
    catch{return responder({error:'No se pudo verificar el acceso. Vuelve a intentarlo.'},400);}
    sujeto=ident.sub;
    cuenta=await db.prepare('SELECT cuenta AS id FROM identidades WHERE proveedor=? AND sujeto=?')
      .bind(proveedor,sujeto).first();
    email=limpio(ident.correo).toLowerCase();
    nombre=limpio(ident.nombre).slice(0,28);
    if(!cuenta && (!cuentaValida(email)||ficticio(email)))
      return responder({error:'Necesitamos un correo verificado. Puedes usar el acceso por correo.'},400);
  }
  const id=cuenta?.id || crypto.randomUUID();
  const operaciones=[];
  if(!cuenta){
    // Ningún proveedor se vincula automáticamente por coincidencia de correo.
    if(await db.prepare('SELECT id FROM cuentas WHERE correo=?').bind(email).first())
      return responder({error:'Usa el método con el que creaste tu cuenta.'},409);
    operaciones.push(db.prepare(`INSERT INTO cuentas(id,nombre,correo,sal,verificador,creada)
      VALUES (?,?,?,'-','!',?)`).bind(id,nombre||(prueba?'Prueba':'Bienvenida'),email,ahora));
    if(sujeto)operaciones.push(db.prepare('INSERT INTO identidades VALUES (?,?,?)').bind(proveedor,sujeto,id));
    if(correo)operaciones.push(db.prepare("INSERT INTO progreso VALUES(?,'confirmado','true',?)").bind(id,crypto.randomUUID()));
    operaciones.push(db.prepare("INSERT INTO progreso VALUES(?,'metodo',?,?)").bind(id,proveedor,crypto.randomUUID()));
  }
  const token=aleatorio();
  operaciones.push(db.prepare('INSERT INTO sesiones(huella,cuenta,vence) VALUES(?,?,?)')
    .bind(await resumen(token),id,ahora+7*86400));
  await db.batch(operaciones);
  return responder({ok:true},200,cookie(token));
}
