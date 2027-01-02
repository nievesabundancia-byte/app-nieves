import { sitio } from './proveedores.js';

// Exclusivamente para staging. Ningún importe ni identificador de Stripe procede del navegador.
export const planes = { mensual: { intervalo:'month', centimos:999 }, anual: { intervalo:'year', centimos:9999 } };
export const configurado = env => /^sk_test_[A-Za-z0-9]{12,}$/.test(env.STRIPE_TEST_SECRET_KEY || '');
async function stripe(env,ruta,datos,clave) {
  if(!configurado(env)) throw Error('Stripe de pruebas sin configurar');
  const headers={Authorization:'Bearer '+env.STRIPE_TEST_SECRET_KEY,'Stripe-Version':'2025-03-31.basil'};
  if(clave) headers['Idempotency-Key']=clave;
  if(datos) headers['Content-Type']='application/x-www-form-urlencoded';
  const r=await fetch('https://api.stripe.com/v1/'+ruta,{
    method:datos?'POST':'GET',headers,body:datos?new URLSearchParams(datos).toString():undefined,
    redirect:'manual',signal:AbortSignal.timeout(7000)
  });
  if(!r.ok) {
    const {error}=await r.json().catch(()=>({}));
    const tipo=/^[a-z_]{1,60}$/.test(error?.code||'')?error.code:'api';
    throw Object.assign(Error('Stripe no disponible'),{codigo:'stripe_'+r.status+'_'+tipo});
  }
  const obj=await r.json();
  if(obj.livemode!==false) throw Error('Modo incorrecto');
  return obj;
}
async function fila(db,id) {
  if(!await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='stripe_pruebas'").first()) await db.prepare(`CREATE TABLE IF NOT EXISTS stripe_pruebas (
    cuenta TEXT PRIMARY KEY REFERENCES cuentas(id) ON DELETE CASCADE,
    intento TEXT UNIQUE NOT NULL, plan TEXT NOT NULL, checkout TEXT UNIQUE,
    hasta INTEGER DEFAULT 0, revisado INTEGER DEFAULT 0, baja INTEGER NOT NULL DEFAULT 0)`).run();
  const f=await db.prepare('SELECT * FROM stripe_pruebas WHERE cuenta=?').bind(id).first();
  // Las cuentas de staging anteriores conservan su sesión y su fecha pagada.
  if(f && f.baja===undefined) {
    try { await db.prepare('ALTER TABLE stripe_pruebas ADD COLUMN baja INTEGER NOT NULL DEFAULT 0').run(); }
    catch(e) { if(!/duplicate column name: baja/i.test(e.message)) throw e; }
    return db.prepare('SELECT * FROM stripe_pruebas WHERE cuenta=?').bind(id).first();
  }
  return f;
}
const borrar=(db,f)=>db.prepare('DELETE FROM stripe_pruebas WHERE intento=?').bind(f.intento).run();
function validar(c,f) {
  if(!/^cs_test_[a-zA-Z0-9]+$/.test(c.id) || c.mode!=='subscription' || c.client_reference_id!==f.intento ||
    (f.checkout && c.id!==f.checkout)) throw Error('Sesión incorrecta');
}
async function consultar(env,f,ahora) {
  const db=env.CUENTAS_STAGING;
  const c=await stripe(env,'checkout/sessions/'+encodeURIComponent(f.checkout)+'?expand[]=subscription');
  validar(c,f);
  const sub=c.subscription;
  if(c.status==='expired' || ['canceled','incomplete_expired'].includes(sub?.status)) {
    await borrar(db,f);
    return {estado:'finalizada'};
  }
  const plan=planes[f.plan], item=sub?.items?.data?.[0];
  const pagado=c.status==='complete' && c.payment_status==='paid' && sub?.livemode===false &&
    sub.status==='active' && sub.metadata?.intento===f.intento && item?.price?.currency==='eur' &&
    item.price.unit_amount===plan.centimos && item.price.recurring?.interval===plan.intervalo &&
    Number.isSafeInteger(item.current_period_end) && item.current_period_end>ahora;
  const hasta=pagado?item.current_period_end:0;
  const baja=sub?.cancel_at_period_end===true;
  await db.prepare('UPDATE stripe_pruebas SET hasta=?, revisado=?, baja=? WHERE intento=? AND (revisado<? OR (revisado=? AND baja<=?))')
    .bind(hasta,ahora,Number(baja),f.intento,ahora,ahora,Number(baja)).run();
  return {estado:pagado?'activa':c.status==='open'?'abierta':'pendiente',hasta,baja,plan:f.plan,url:c.url,sub:sub?.id};
}
// Se consulta Stripe al volver y al usar la app. Sin URL pública de notificaciones
// ni permisos basados en la redirección. Caducidad comprobada también en caché.
export async function verificarStripe(env,usuario,ahora,forzar=false) {
  if(!configurado(env)) return;
  try {
    const f=await fila(env.CUENTAS_STAGING,usuario.id);
    if(!f?.checkout) return;
    const {hasta,baja}=(!forzar && ahora-f.revisado<60 && f.baja!==undefined) ? f : await consultar(env,f,ahora);
    if(hasta>ahora) {
      usuario.premium=true;
      usuario.planStripe=f.plan;
      usuario.stripeHasta=hasta;
      usuario.stripeSinRenovacion=Boolean(baja);
    }
  } catch { usuario.stripeIndisponible=true; }
}
function enlace(url,responder) {
  if(new URL(url).origin!=='https://checkout.stripe.com') throw Error('Destino incorrecto');
  return responder({url});
}
export async function pagoPruebas(request,env,usuario,ahora,responder) {
  if(new URL(request.url).origin!==sitio || !configurado(env))
    return responder({error:'Falta conectar Stripe en modo de prueba.'},503);
  const {plan,accion,hasta}=await request.json().catch(()=>null)||{};
  if(typeof plan!=='string' || !Object.hasOwn(planes,plan) || !['iniciar','cancelar','reactivar'].includes(accion))
    return responder({error:'Selecciona un plan de prueba.'},400);
  const db=env.CUENTAS_STAGING;
  let fase='registro';
  try {
    let f=await fila(db,usuario.id);
    const reactivar=accion==='reactivar';
    const vencida=()=>responder({error:'Este periodo ya no está disponible. Actualiza la página para ver tu plan.'},409);
    if(reactivar && !f?.checkout) return vencida();
    if(f?.checkout) {
      fase='consulta';
      const actual=await consultar(env,f,ahora);
      if(reactivar && (actual.estado!=='activa' || actual.hasta!==hasta)) return vencida();
      if(accion!=='iniciar' && actual.estado==='activa') {
        if(plan!==f.plan) return responder({error:'El plan ha cambiado. Actualiza la página.'},409);
        const baja=accion==='cancelar';
        if(actual.baja!==baja) {
          // Una nueva baja tras reactivar debe llegar a Stripe incluso en el mismo periodo.
          const sub=await stripe(env,'subscriptions/'+encodeURIComponent(actual.sub),
            {cancel_at_period_end:String(baja)},crypto.randomUUID());
          if(sub.id!==actual.sub || sub.status!=='active' || sub.cancel_at_period_end!==baja ||
            sub.items?.data?.[0]?.current_period_end!==actual.hasta) throw Error('Cambio sin confirmar');
          await db.prepare('UPDATE stripe_pruebas SET baja=? WHERE intento=? AND hasta=?')
            .bind(Number(baja),f.intento,actual.hasta).run();
        }
        return responder({cancelada:baja,sinRenovacion:baja,hasta:actual.hasta});
      }
      if(actual.estado==='abierta') {
        if(accion==='iniciar' && f.plan===plan) return enlace(actual.url,responder);
        await stripe(env,'checkout/sessions/'+f.checkout+'/expire',{},'cerrar-'+f.intento);
        await borrar(db,f);
      } else if(actual.estado!=='finalizada') return responder({error:'Ya existe una suscripción activa o pendiente. Revisa Mi suscripción.'},409);
    }
    if(accion==='cancelar') return responder({cancelada:true});
    fase='reserva';
    await db.prepare('INSERT OR IGNORE INTO stripe_pruebas(cuenta,intento,plan) VALUES(?,?,?)')
      .bind(usuario.id,crypto.randomUUID(),plan).run();
    f=await fila(db,usuario.id);
    if(f.plan!==plan) return responder({error:'Ya se está preparando otro plan. Vuelve a intentarlo.'},409);
    const precio=planes[plan];
    fase='conexion';
    const c=await stripe(env,'checkout/sessions',{
      mode:'subscription',locale:'es',client_reference_id:f.intento,
      success_url:sitio+'/?pago=volver#perfil',cancel_url:sitio+'/?pago=cancelado#perfil',
      'payment_method_types[0]':'card','subscription_data[metadata][intento]':f.intento,
      'line_items[0][quantity]':'1','line_items[0][price_data][currency]':'eur',
      'line_items[0][price_data][product_data][name]':'Manifiesta con Nieves Premium · Prueba '+plan,
      'line_items[0][price_data][unit_amount]':String(precio.centimos),
      'line_items[0][price_data][recurring][interval]':precio.intervalo
    },'iniciar-'+f.intento);
    fase='validacion';
    validar(c,f);
    fase='guardar';
    await db.prepare('UPDATE stripe_pruebas SET checkout=? WHERE intento=?').bind(c.id,f.intento).run();
    return enlace(c.url,responder);
  } catch (e) {
    const codigo=e.codigo || fase;
    return responder({codigo,error:'No se pudo confirmar la operación con Stripe. Revisa Mi suscripción antes de reintentar.'},503);
  }
}
