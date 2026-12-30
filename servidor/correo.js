// Solo en el entorno de pruebas. Las direcciones ficticias nunca generan envíos.
export const ficticio = correo => correo.endsWith('@example.invalid');
export const hayCorreo = env => !!(env.RESEND_STAGING_KEY && env.REMITENTE_STAGING);

async function huella(env,correo,uso,codigo) {
  const bytes = texto => new TextEncoder().encode(texto);
  const clave = await crypto.subtle.importKey('raw',bytes(env.RESEND_STAGING_KEY),
    {name:'HMAC',hash:'SHA-256'},false,['sign']);
  const firma = await crypto.subtle.sign('HMAC',clave,bytes(JSON.stringify([correo,uso,codigo])));
  return btoa(String.fromCharCode(...new Uint8Array(firma)));
}
export async function enviarCodigo(env,correo,uso,ahora) {
  const db=env.CUENTAS_STAGING;
  const codigo=Array.from(crypto.getRandomValues(new Uint8Array(4)),x=>x.toString(16).padStart(2,'0')).join('');
  const clave=await huella(env,correo,uso,codigo);
  await db.prepare(`CREATE TABLE IF NOT EXISTS codigos_correo(
    correo TEXT,uso TEXT,huella TEXT,vence INTEGER,PRIMARY KEY(correo,uso))`).run();
  const [,r]=await db.batch([
    db.prepare('DELETE FROM codigos_correo WHERE vence<=?').bind(ahora),
    db.prepare(`INSERT INTO codigos_correo VALUES (?,?,?,?)
      ON CONFLICT(correo,uso) DO UPDATE SET huella=excluded.huella,vence=excluded.vence
      WHERE codigos_correo.vence<=? RETURNING vence`).bind(correo,uso,clave,ahora+600,ahora+540)
  ]);
  if(!r.results.length) return;
  const proposito=uso==='registro'?'confirmar tu correo':'recuperar tu cuenta';
  const respuesta=await fetch('https://api.resend.com/emails',{
    method:'POST',redirect:'manual',signal:AbortSignal.timeout(8000),
    headers:{Authorization:'Bearer '+env.RESEND_STAGING_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({from:env.REMITENTE_STAGING,to:[correo],subject:'Manifiesta con Nieves · Tu código',
      text:'Tu código para '+proposito+' es '+codigo+'. Caduca en 10 minutos. No lo compartas. Si no lo has pedido, ignora este correo.'})
  });
  if(!respuesta.ok) throw Error('Correo no disponible');
}
export async function consumirCodigo(env,correo,uso,codigo,ahora) {
  if(!hayCorreo(env)||typeof codigo!=='string'||!/^[a-f0-9]{8}$/i.test(codigo))return false;
  const clave=await huella(env,correo,uso,codigo.toLowerCase());
  return !!await env.CUENTAS_STAGING.prepare(
    'DELETE FROM codigos_correo WHERE correo=? AND uso=? AND huella=? AND vence>? RETURNING vence'
  ).bind(correo,uso,clave,ahora).first();
}

export async function enviarEnlace(env,correo,enlace) {
  const res=await fetch('https://api.resend.com/emails',{
    method:'POST',redirect:'manual',signal:AbortSignal.timeout(8000),
    headers:{Authorization:'Bearer '+env.RESEND_STAGING_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({from:env.REMITENTE_STAGING,to:[correo],
      subject:'Tu acceso a Manifiesta con Nieves · Pruebas',
      text:'Abre este enlace en el mismo navegador donde lo solicitaste. Solo sirve una vez y caduca en 10 minutos.\n\n'+enlace+
        '\n\nSi no lo has pedido, ignora el mensaje. No compartas este enlace.'})
  });
  if(!res.ok)throw Error('Correo no disponible');
}
