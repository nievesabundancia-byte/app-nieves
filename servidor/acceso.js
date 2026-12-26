const decodificar = dato => Uint8Array.from(atob(dato.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const leerParte = dato => JSON.parse(new TextDecoder().decode(decodificar(dato)));

export async function identidad(request, env, audiencia) {
  const emisor = env.ACCESS_ISSUER;
  const token = request.headers.get('Cf-Access-Jwt-Assertion') ??
    request.headers.get('Cookie')?.match(/(?:^|;\s*)CF_Authorization=([^;]+)/)?.[1];
  if (!token || !audiencia || !/^https:\/\/[a-z\d-]+\.cloudflareaccess\.com$/.test(emisor)) return;
  try {
    const [cabecera, datos, firma, extra] = token.split('.');
    const header = leerParte(cabecera);
    const claims = leerParte(datos);
    const ahora = Date.now() / 1000;
    if (extra || header.alg !== 'RS256' || typeof header.kid !== 'string' ||
        claims.iss !== emisor || !Array.isArray(claims.aud) || !claims.aud.includes(audiencia) ||
        typeof claims.exp !== 'number' || claims.exp <= ahora || claims.nbf > ahora ||
        typeof claims.sub !== 'string' || !claims.sub) return;
    const respuesta = await fetch(emisor + '/cdn-cgi/access/certs', { cf: { cacheTtl: 300 } });
    if (!respuesta.ok) return;
    const { keys } = await respuesta.json();
    const jwk = keys.find(key => key.kid === header.kid && key.kty === 'RSA');
    if (!jwk) return;
    const clave = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    if (await crypto.subtle.verify('RSASSA-PKCS1-v1_5', clave, decodificar(firma),
      new TextEncoder().encode(cabecera + '.' + datos))) return claims.sub;
  } catch {
    return;
  }
}

export function administradora(request, env) {
  return identidad(request, env, env.ADMIN_AUD);
}

export async function tienePremium(request, env) {
  if (await administradora(request, env)) return true;
  const persona = await identidad(request, env, env.PREMIUM_AUD);
  if (!persona) return false;
  return !!await env.CONTENIDO_DB.prepare('SELECT persona FROM permisos_premium WHERE persona = ? AND hasta > ?')
    .bind(persona, new Date().toISOString()).first();
}

async function claveTemporal(env) {
  if (!env.MEDIA_SECRET || env.MEDIA_SECRET.length < 32) throw new Error('MEDIA_SECRET pendiente');
  return crypto.subtle.importKey('raw', new TextEncoder().encode(env.MEDIA_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

function mensajeTemporal(id, caduca) {
  return new TextEncoder().encode(id + ':' + caduca);
}

export async function enlaceTemporal(id, env, duracion) {
  const vigencia = Math.min(7200, Math.max(600, Math.ceil(duracion) + 300));
  const caduca = Math.floor(Date.now() / 1000) + vigencia;
  const bytes = await crypto.subtle.sign('HMAC', await claveTemporal(env), mensajeTemporal(id, caduca));
  const firma = btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return '/api/contenido/temporal/' + id + '?vence=' + caduca + '&firma=' + firma;
}

export async function comprobarEnlace(id, query, env) {
  const caduca = query.get('vence');
  const firma = query.get('firma');
  if (!/^\d{10}$/.test(caduca) || !/^[\w-]{43}$/.test(firma) || +caduca <= Date.now() / 1000) return false;
  return crypto.subtle.verify('HMAC', await claveTemporal(env), decodificar(firma), mensajeTemporal(id, caduca));
}
