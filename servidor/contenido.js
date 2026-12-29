import { administradora, tienePremium, enlaceTemporal, comprobarEnlace } from './acceso.js';
import { archivoValido, idValido, servirArchivo, subir } from './archivos.js';
import { error, guardar, leer, listar, publicar, vistaPublica } from './catalogo.js';

export async function contenido({ request, env, params }) {
  try {
    const original = await atender(request, env, params.ruta ?? []);
    const respuesta = new Response(original.body, original);
    respuesta.headers.set('Cache-Control', 'private, no-store');
    respuesta.headers.set('X-Content-Type-Options', 'nosniff');
    return respuesta;
  } catch (causa) {
    console.error(causa);
    return error('No se pudo completar la operación. Inténtalo de nuevo.', 503);
  }
}

async function atender(request, env, [grupo, id, accion, archivo]) {
  const metodo = request.method;
  const url = new URL(request.url);
  const lectura = metodo === 'GET' || metodo === 'HEAD';
  if (!lectura && request.headers.get('Origin') !== url.origin) return error('Origen no permitido.', 403);
  if (grupo === 'admin' && !await administradora(request, env)) return error('Acceso reservado a administradoras.', 403);
  if (grupo === 'preguntas' || (grupo === 'admin' && id === 'preguntas')) {
    const clave = 'diario/preguntas.json';
    if (metodo === 'GET') {
      const objeto = await env.MEDIA_PRIVADA.get(clave);
      return Response.json(objeto ? await objeto.json() : [], {
        headers: { ETag: objeto?.httpEtag ?? '"vacio"' }
      });
    }
    if (grupo !== 'admin' || metodo !== 'PUT') return error('Operación no disponible.', 405);
    const preguntas = await request.json();
    if (!Array.isArray(preguntas) || preguntas.length > 100 ||
        preguntas.some(p => typeof p !== 'string' || !p.trim() || p.length > 2000)) {
      return error('Admite hasta 100 preguntas de 2000 caracteres cada una.');
    }
    const version = request.headers.get('If-Match');
    if (!version) return error('Vuelve a cargar las preguntas.', 409);
    const onlyIf = version === '"vacio"' ? { etagDoesNotMatch: '*' } : { etagMatches: version.slice(1,-1) };
    const objeto = await env.MEDIA_PRIVADA.put(clave, JSON.stringify(preguntas), { onlyIf });
    if (!objeto) return error('La biblioteca ha cambiado. Recarga antes de publicar.', 409);
    return Response.json(preguntas, { headers: { ETag: objeto.httpEtag } });
  }
  if (!env.CONTENIDO_DB) return grupo === 'catalogo'
    ? Response.json([]) : error('Falta conectar la base de datos de Contenido.', 503);

  if (grupo === 'catalogo' && metodo === 'GET' && !id) {
    return Response.json((await listar(env.CONTENIDO_DB, true)).map(item => vistaPublica(item, env.MEDIA_BASE_URL)));
  }
  if (grupo === 'admin') {
    if (!id && metodo === 'GET') return Response.json(await listar(env.CONTENIDO_DB, false));
    if (id === 'archivos') {
      if (!env.MEDIA_PRIVADA) return error('Falta conectar R2 privado.', 503);
      if (metodo === 'PUT') return subir(request, env.MEDIA_PRIVADA, accion, archivo);
      if (lectura && (archivoValido(accion + '/' + archivo, 'audio') || archivoValido(accion + '/' + archivo, 'portada'))) {
        return servirArchivo(request, env.MEDIA_PRIVADA, accion + '/' + archivo);
      }
    }
    if (!id && metodo === 'POST') return guardar(env.CONTENIDO_DB, await request.json());
    const anterior = idValido(id) && await leer(env.CONTENIDO_DB, id);
    if (!anterior) return error('Contenido no encontrado.', 404);
    // Esta ruta está detrás de Access y de la comprobación de administradora de arriba.
    // La URL de vuelta solo identifica el reto. La app debe pedir el contenido con su sesión.
    if (metodo === 'GET' && ['abrir','practica','reproducir'].includes(accion)) {
      if (anterior.estado !== 'publicado') return error('Contenido no encontrado.',404);
      if (accion === 'reproducir' && anterior.tipo === 'audio') {
        return Response.json({ url: vistaPublica(anterior, env.MEDIA_BASE_URL).audio ||
          await enlaceTemporal(id, env, anterior.duracion) });
      }
      if (anterior.tipo !== 'reto' || accion === 'reproducir') return error('Reto no encontrado.',404);
      if (accion === 'abrir') {
        const destino = new URL('/?abrirReto='+id+'#retos',url.origin);
        const dia = Number(url.searchParams.get('dia'));
        if (Number.isInteger(dia) && dia>0 && dia<=anterior.dias.length) destino.searchParams.set('dia',dia);
        return Response.redirect(destino.href,303);
      }
      return Response.json(vistaPublica(anterior,env.MEDIA_BASE_URL,true));
    }
    if (metodo === 'PUT' && !accion) return guardar(env.CONTENIDO_DB, await request.json(), anterior);
    if (metodo === 'POST' && accion === 'publicar') return publicar(env, anterior, (await request.json()).revision);
    if (metodo === 'POST' && accion === 'duplicar' && anterior.tipo === 'reto') {
      return guardar(env.CONTENIDO_DB, { ...anterior, destacado:false, id: undefined, titulo: anterior.titulo.slice(0, 132) + ' (copia)' });
    }
    if (metodo === 'GET' && !accion) return Response.json(anterior);
    return error('Operación no disponible.', 405);
  }
  const item = idValido(id) && await leer(env.CONTENIDO_DB, id);
  if (!item || item.estado !== 'publicado') return error('Contenido no encontrado.', 404);
  if (grupo === 'temporal' && lectura && item.tipo === 'audio' && item.acceso === 'premium') {
    if (!await comprobarEnlace(id, url.searchParams, env)) return error('El enlace no es válido o ha caducado.', 403);
    return servirArchivo(request, env.MEDIA_PRIVADA, item.archivo);
  }
  if (grupo !== 'catalogo' || metodo !== 'GET') return error('Operación no disponible.', 405);
  if (item.acceso === 'premium' && !await tienePremium(request, env)) return error('Este contenido requiere acceso Premium.', 403);
  if (item.tipo === 'audio' && accion === 'reproducir') {
    const datos = vistaPublica(item, env.MEDIA_BASE_URL);
    return Response.json({ url: datos.audio || await enlaceTemporal(id, env, item.duracion) });
  }
  return Response.json(vistaPublica(item, env.MEDIA_BASE_URL, true));
}
