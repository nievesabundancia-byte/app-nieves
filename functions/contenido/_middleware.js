import { administradora } from '../../servidor/acceso.js';

export async function onRequest({ request, env, next }) {
  if (!await administradora(request, env)) {
    return new Response('El panel requiere acceso de administradora.', { status: 403, headers: { 'Cache-Control': 'no-store' } });
  }
  const original = await next();
  const respuesta = new Response(original.body, original);
  respuesta.headers.set('Cache-Control', 'no-store');
  respuesta.headers.set('X-Robots-Tag', 'noindex');
  return respuesta;
}
