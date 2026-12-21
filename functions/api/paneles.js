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
  if (!persona) {
    if (lectura && !url.search && !request.headers.has('Cf-Access-Jwt-Assertion')) {
      return respuesta({ local: true });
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
    return respuesta({ propietario: persona, premium: await tienePremium(request, env), ids });
  }
  if (!/^(principal|[a-f0-9-]{36})$/.test(id)) return respuesta({ error: 'Panel no válido.' }, 400);
  const clave = prefijo + id;
  if (lectura) {
    const objeto = await bucket.get(clave);
    if (!objeto) return respuesta({ error: 'Panel no encontrado.' }, 404);
    return respuesta({ ...await objeto.json(), version: objeto.etag });
  }
  const panel = await request.json();
  if (panel.propietario !== persona || panel.id !== id || !Array.isArray(panel.elementos)) {
    return respuesta({ error: 'Comprueba la sesión y el panel.' }, 403);
  }
  const previo = await bucket.head(clave);
  if (!previo && id !== 'principal' && !await tienePremium(request, env)) {
    return respuesta({ error: 'Necesitas la suscripción anual para crear más paneles.' }, 403);
  }
  const conflicto = () => respuesta({ error: 'El panel ha cambiado. Descarga tu diseño y vuelve a abrirlo.' }, 409);
  if (previo?.etag !== panel.version) return conflicto();
  const onlyIf = previo ? { etagMatches: previo.etag } : { etagDoesNotMatch: '*' };
  const modificado = new Date().toISOString();
  const objeto = await bucket.put(clave, JSON.stringify({ ...panel, modificado }), { onlyIf });
  return objeto ? respuesta({ version: objeto.etag, modificado }) : conflicto();
}
