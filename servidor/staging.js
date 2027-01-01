import { volver } from './proveedores.js';
import { contenido } from './contenido.js';
import { archivoValido, servirArchivo } from './archivos.js';
const huellaEditor = '73baed2ae7213d3edb03b3815b5ddcd73f52d213dfe0060a98db7429af5d670d';
const editorCookie = '__Host-nieves-editor';
import { cuentas, sesionPruebas } from './cuentas.js';
import { recursos } from './vision.js';

const web = 'https://manifiesta-con-nieves-prueba.pages.dev';
const pruebas = 'https://staging.manifiesta-con-nieves-prueba.pages.dev';
const cookie = '__Host-nieves-pruebas';
const privado = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff'
};

function entrada(error = false, editor = false) {
  return new Response(`<!doctype html>
<html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pruebas · Manifiesta con Nieves</title>
<style>
@font-face{font-family:Outfit;src:url('/assets/outfit/latin.woff2')}
body{margin:0;min-height:100svh;display:grid;place-items:center;background:linear-gradient(white,#e6f5ff);color:#092967;font:1rem/1.5 Outfit,system-ui}
main{width:min(84%,22rem);text-align:center}h1{font-size:1.75rem;line-height:1.15}
label{display:block;text-align:left;font-weight:600}input,button{box-sizing:border-box;width:100%;padding:.85rem;font:inherit;color:inherit}
input{margin:.4rem 0 1rem;border:1px solid #93aec8;border-radius:12px}
button{border:none;border-radius:2rem;font-weight:600;background:linear-gradient(110deg,#c9a85f,#e5cf96,#f3e4bc);cursor:pointer}
</style><main><img src="/assets/logo-nieves-app.webp" alt="Nieves" width="118">
<h1>${editor?'Contenido · Pruebas':'Entorno de pruebas'}</h1><p>La clave de pruebas te permite entrar en este entorno. Utiliza solo datos ficticios.</p>
<form action="${editor?'/taller':'/entrar'}"  method="post"><label for="clave">${editor?'Clave de administración':'Clave de pruebas'}</label>
<input id="clave" type="password" name="clave" autocomplete="off" required>
${error ? '<p role="alert">La clave no es correcta. Vuelve a intentarlo.</p>' : ''}
<button>Entrar</button></form></main></html>`, {
    status: error ? 403 : 200,
    // El formulario necesita Origin en su POST del mismo sitio.
    headers: { ...privado, 'Referrer-Policy': 'same-origin', 'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; form-action 'self'; frame-ancestors 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self'; base-uri 'none'" }
  });
}

async function coincide(valor, huella) {
  if (!/^[\w-]{32}$/.test(valor || '')) return false;
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(valor));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('') === huella;
}

const denegar = () => Response.json({ error: 'Acceso restringido en pruebas.' }, { status: 403, headers: privado });
const datos = valor => Response.json(valor, { headers: privado });

export function accesoPruebas(huella) {
  return async ({ request, env, next }) => {
    const { origin, pathname, search } = new URL(request.url);
    if (origin === web) return next();
    // Las URL de despliegues antiguos no deben aceptar claves anteriores.
    if (origin !== pruebas) return denegar();

    if (pathname==='/auth/apple' || pathname==='/auth/google') return volver(request,privado);

    if (pathname === '/entrar' && request.method === 'POST') {
      const tipo = request.headers.get('Content-Type')?.split(';')[0];
      const longitud = Number(request.headers.get('Content-Length'));
      if (request.headers.get('Origin') !== pruebas || tipo !== 'application/x-www-form-urlencoded'
          || !Number.isInteger(longitud) || longitud < 1 || longitud > 256) return denegar();
      const clave = new URLSearchParams(await request.text()).get('clave')?.trim();
      if (!await coincide(clave, huella)) return entrada(true);
      return new Response(null, { status: 303, headers: {
        ...privado, Location: request.headers.get('Referer')===pruebas+'/taller' ? '/taller' : '/',
        'Set-Cookie': `${cookie}=${clave}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800`
      } });
    }
    const marca = ['/assets/logo-nieves-app.webp', '/assets/outfit/latin.woff2'].includes(pathname);
    if (!marca) {
      const valor = request.headers.get('Cookie')?.split(/;\s*/).find(c => c.startsWith(cookie + '='))?.slice(cookie.length + 1);
      if (!await coincide(valor, huella)) return pathname === '/' || pathname === '/taller' ? entrada() : denegar();
    }

    const esEditor = pathname==='/taller';
    const admin = pathname.startsWith('/contenido/') || /^\/api\/contenido\/admin(\/|$)/.test(pathname);
    let autorizado=false;
    if (esEditor || admin) {
      if (esEditor && request.method==='POST') {
        if(request.headers.get('Origin')!==pruebas || !(Number(request.headers.get('Content-Length'))<=256)) return denegar();
        const clave=new URLSearchParams(await request.text()).get('clave');
        if(!await coincide(clave,huellaEditor)) return entrada(true,true);
        return new Response(null,{status:303,headers:{...privado,Location:'/contenido/',
          'Set-Cookie':editorCookie+'='+clave+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=28800'}});
      }
      const llave=request.headers.get('Cookie')?.split(/;\s*/).find(c=>c.startsWith(editorCookie+'='))?.slice(editorCookie.length+1);
      autorizado=await coincide(llave,huellaEditor);
      if(esEditor) return autorizado ? Response.redirect(pruebas+'/contenido/',302) : entrada(false,true);
      if(!autorizado) return denegar();
    }
    const ver = ['GET','HEAD'].includes(request.method);
    if(pathname.startsWith('/api/contenido/') && (autorizado || (ver && pathname.startsWith('/api/contenido/catalogo')))) {
      const db=env.CUENTAS_STAGING;
      const bucket=env.PERSONAL_STAGING;
      if(!db || !bucket) return denegar();
      // No se pasa al catálogo ninguna conexión de producción.
      if(autorizado && pathname==='/api/contenido/admin' && ver) await db.prepare(`CREATE TABLE IF NOT EXISTS contenido (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('audio', 'reto')),
  estado TEXT NOT NULL CHECK (estado IN ('borrador', 'publicado')),
  acceso TEXT NOT NULL CHECK (acceso IN ('gratis', 'premium')),
  datos TEXT NOT NULL,
  revision INTEGER NOT NULL,
  actualizado TEXT NOT NULL
)`).run();
      if(!autorizado && !await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='contenido'").first()) return datos([]);
      const publico={
        put:(k,...args)=>bucket.put('publicados/'+k,...args),
        delete:ks=>bucket.delete(ks.map(k=>'publicados/'+k))
      };
      const catalogo=pathname==='/api/contenido/catalogo';
      const premium=ver && (catalogo || pathname.startsWith('/api/contenido/catalogo/')) &&
        (await sesionPruebas(request,env)).usuaria?.premium===true;
      const respuesta=await contenido({request,env:{premiumPruebas:premium,CONTENIDO_DB:db,MEDIA_PRIVADA:bucket,MEDIA_PUBLICA:publico,
        MEDIA_BASE_URL:pruebas+'/muestras/'},params:{ruta:pathname.slice('/api/contenido/'.length).split('/')}},autorizado);
      if(catalogo) respuesta.headers.set("X-Nieves-Premium",premium?"1":"0");
      for(const [k,v] of Object.entries(privado)) respuesta.headers.set(k,v);
      return respuesta;
    }
    if(ver && pathname.startsWith('/muestras/')) {
      const clave=pathname.slice('/muestras/'.length);
      if(!archivoValido(clave,'audio') && !archivoValido(clave,'portada')) return denegar();
      return servirArchivo(request,env.PERSONAL_STAGING,'publicados/'+clave);
    }
    // Las cuentas anteriores conservan el acceso, las nuevas se crean al confirmar.
    if (pathname==='/api/cuenta/registro') return denegar();
    if (pathname.startsWith('/api/cuenta/')) return cuentas(request, env, privado);
    if (!['GET', 'HEAD'].includes(request.method)) return denegar();
    // Las rutas de administración y el catálogo de producción siguen aislados.
    if (pathname === '/api/paneles' && (!search || search==='?descarga=1')) {
      const premium=(await sesionPruebas(request,env)).usuaria?.premium===true;
      if(search)return premium ? datos({premium}) : denegar();
      return datos({local:true,premium,recursos:recursos(premium,{})});
    }
    if (pathname==='/api/contenido/preguntas') return datos([]);
    if ((!autorizado && /^\/(api|contenido)(\/|$)/.test(pathname)) || pathname === '/sw.js') return denegar();

    const recurso = await env.ASSETS.fetch(new Request(request.url, { method: request.method }));
    const salida = new Response(recurso.body, recurso);
    for (const [nombre, valor] of Object.entries(privado)) salida.headers.set(nombre, valor);
    if (request.method !== 'GET' || !salida.headers.get('Content-Type')?.startsWith('text/html')) return salida;
    salida.headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    return new HTMLRewriter()
      .on('html', { element(el) { el.setAttribute('data-pruebas', ''); } })
      .on('title', { element(el) { el.prepend('Pruebas · '); } })
      .on('#cabecera', { element(el) {
        el.before('<div style="background:#f3e4bc;color:#092967;text-align:center;font-size:12px;font-weight:600">Pruebas · Solo datos ficticios</div>', { html: true });
      } }).transform(salida);
  };
}
