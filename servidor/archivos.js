export const idValido = id => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id);
export const archivoValido = (ruta, tipo) => typeof ruta === 'string' &&
  ruta.startsWith(tipo + '/') && idValido(ruta.slice(tipo.length + 1));

const formatos = {
  audio: ['audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/x-wav', 'audio/webm', 'audio/flac', 'audio/x-m4a'],
  portada: ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
};

export async function subir(request, bucket, tipo, id) {
  const mime = request.headers.get('Content-Type');
  const bytes = Number(request.headers.get('Content-Length'));
  if (!formatos[tipo]?.includes(mime) || !idValido(id)) return new Response('Formato de archivo no admitido.', { status: 415 });
  if (!Number.isSafeInteger(bytes) || bytes < 1 || bytes > (tipo === 'audio' ? 75 : 12) * 1024 ** 2) {
    return new Response('El archivo está vacío o supera el tamaño permitido.', { status: 413 });
  }
  const archivo = tipo + '/' + id;
  // El mismo identificador se reutiliza al reintentar una subida.
  const existente = await bucket.head(archivo);
  if (existente && (existente.size !== bytes || existente.httpMetadata.contentType !== mime)) {
    return new Response('El archivo ha cambiado. Selecciónalo de nuevo.', { status: 409 });
  }
  if (!existente) await bucket.put(archivo, request.body, { storageClass: 'Standard', httpMetadata: { contentType: mime } });
  return Response.json({ archivo });
}

export async function servirArchivo(request, bucket, archivo) {
  const headers = new Headers({ 'Cache-Control': 'private, no-store', 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff' });
  let objeto;
  try {
    objeto = request.method === 'HEAD'
      ? await bucket.head(archivo)
      : await bucket.get(archivo, { range: request.headers.has('If-Range') ? undefined : request.headers });
  } catch (error) {
    if (!error.message.endsWith('(10039)')) throw error;
    const meta = await bucket.head(archivo);
    if (!meta) return new Response(null, { status: 404, headers });
    headers.set('Content-Range', 'bytes */' + meta.size);
    return new Response(null, { status: 416, headers });
  }
  if (!objeto) return new Response(null, { status: 404, headers });
  headers.set('Content-Type', objeto.httpMetadata.contentType);
  headers.set('ETag', objeto.httpEtag);
  const rango = objeto.range;
  const parcial = rango && rango.length < objeto.size;
  if (parcial) headers.set('Content-Range', `bytes ${rango.offset}-${rango.offset + rango.length - 1}/${objeto.size}`);
  headers.set('Content-Length', parcial ? rango.length : objeto.size);
  return new Response(request.method === 'HEAD' ? null : objeto.body, { status: parcial ? 206 : 200, headers });
}

export async function copiarPublico(env, archivo, destino) {
  const objeto = await env.MEDIA_PRIVADA.get(archivo);
  if (!objeto) throw new Error('Archivo ausente');
  // R2 necesita conocer la longitud del stream que recibe.
  const stream = new FixedLengthStream(objeto.size);
  await Promise.all([
    objeto.body.pipeTo(stream.writable),
    env.MEDIA_PUBLICA.put(destino, stream.readable, {
      storageClass: 'Standard',
      httpMetadata: { contentType: objeto.httpMetadata.contentType, cacheControl: 'public, max-age=86400' }
    })
  ]);
}
