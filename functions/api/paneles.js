import { recursos, codigos } from '../../servidor/vision.js';
import { identidad, tienePremium } from '../../servidor/acceso.js';

function respuesta(datos, status = 200) {
  return Response.json(datos, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const lectura = request.method === 'GET';
  if (!lectura && (request.method !== 'PUT' || request.headers.get('Origin') !== url.origin)) {
    return respuesta({ error: 'Solicitud no permitida.' }, 403);
  }
  const persona = await identidad(request, env, env.PREMIUM_AUD) ||
    await identidad(request, env, env.ADMIN_AUD);
  if (lectura && url.searchParams.has('codigo')) {
    const item = codigos.find(c=>c.id === url.searchParams.get('codigo'));
    if (!item || (item.acceso !== 'gratis' && !await tienePremium(request,env))) {
      return respuesta({error:'Código no disponible.'},403);
    }
    const recurso = await env.MEDIA_PRIVADA.get('vision/'+item.archivo);
    if (!recurso) return respuesta({error:'Imagen pendiente.'},404);
    return new Response(recurso.body,{headers:{'Content-Type':item.archivo.endsWith('.webp') ? 'image/webp' : 'image/png',
      'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }
  if (lectura && url.searchParams.has('descarga')) {
    const premium = await tienePremium(request,env);
    return respuesta({premium},premium ? 200 : 403);
  }
  if (!persona) {
    if (lectura && !url.search && !request.headers.has('Cf-Access-Jwt-Assertion')) {
      return respuesta({ local: true, premium:false, recursos:recursos(false,env) });
    }
    return respuesta({ error: 'Vuelve a iniciar sesión.' }, 401);
  }
  const prefijo = 'paneles/' + encodeURIComponent(persona) + '/';
  const bucket = env.MEDIA_PRIVADA;
  const id = url.searchParams.get('id');
  if (lectura && !id) {
    const ids = [];
    let cursor;
    do {
      const pagina = await bucket.list({ prefix: prefijo, cursor });
      for (const objeto of pagina.objects) ids.push(objeto.key.slice(prefijo.length));
      cursor = pagina.truncated ? pagina.cursor : undefined;
    } while (cursor);
    const premium = await tienePremium(request,env);
    // Al caducar el permiso, conservar los proyectos adicionales intactos en R2.
    const visibles = premium ? ids : ids.filter(id=>id==='principal');
    return respuesta({ propietario: persona, premium, ids:visibles, recursos:recursos(premium,env) });
  }
  if (!/^(principal|[a-f0-9-]{36})$/.test(id)) return respuesta({ error: 'Panel no válido.' }, 400);
  const clave = prefijo + id;
  if (lectura) {
    if (id !== 'principal' && !await tienePremium(request,env)) {
      return respuesta({error:'Este panel requiere Premium.'},403);
    }
    const objeto = await bucket.get(clave);
    if (!objeto) return respuesta({ error: 'Panel no encontrado.' }, 404);
    return respuesta({ ...await objeto.json(), version: objeto.etag });
  }
  const panel = await request.json();
  if (panel.propietario !== persona || panel.id !== id || !Array.isArray(panel.elementos)) {
    return respuesta({ error: 'Comprueba la sesión y el panel.' }, 403);
  }
  const previo = await bucket.head(clave);
  if (!['movil','ordenador','a4'].includes(panel.formato ?? 'movil')) return respuesta({error:'Formato desconocido.'},400);
  if ((id !== 'principal' || (panel.formato ?? 'movil') !== 'movil') && !await tienePremium(request,env)) {
    return respuesta({ error: 'Necesitas Premium para guardar este panel o formato.' }, 403);
  }
  const conflicto = () => respuesta({ error: 'El panel ha cambiado. Tu borrador sigue en este dispositivo. Vuelve a abrir el panel.' }, 409);
  if (previo?.etag !== panel.version) return conflicto();
  const onlyIf = previo ? { etagMatches: previo.etag } : { etagDoesNotMatch: '*' };
  const modificado = new Date().toISOString();
  const objeto = await bucket.put(clave, JSON.stringify({ ...panel, modificado }), { onlyIf });
  return objeto ? respuesta({ version: objeto.etag, modificado }) : conflicto();
}
