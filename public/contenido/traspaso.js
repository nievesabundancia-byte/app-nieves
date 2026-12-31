// Cada panel usa su propia sesión. No intercambiamos credenciales entre entornos.
export const origen = 'https://staging.manifiesta-con-nieves-prueba.pages.dev';
export const destino = 'https://manifiesta-con-nieves-prueba.pages.dev';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const api = '/api/contenido/admin';

export function preparar(id, biblioteca) {
  const buscar = clave => biblioteca.find(x => x.id === clave);
  const principal = buscar(id);
  if (!principal || !['audio','reto'].includes(principal.tipo)) throw Error('Vuelve a abrir la biblioteca.');
  const referencias = principal.tipo === 'audio' ? [] : principal.dias.flatMap(d => d.actividades
    ? d.actividades.filter(a => a.tipo === 'audio').map(a => a.audio) : [d.audio].filter(Boolean));
  const fichas = [...new Set(referencias)].map(clave => {
    const audio = buscar(clave);
    if (audio?.tipo !== 'audio' || (principal.acceso === 'gratis' && audio.acceso === 'premium'))
      throw Error('Revisa los audios asociados al reto y su acceso.');
    return audio;
  });
  fichas.push(principal);
  for (const x of fichas) {
    if (!uuid.test(x.id) || x.estado !== 'publicado' || !['premium','gratis'].includes(x.acceso))
      throw Error('Solo se puede pasar contenido publicado en pruebas.');
    archivos(x);
  }
  return fichas;
}

function archivos(x) {
  const claves = [x.portada];
  if (x.tipo === 'reto') claves.push(...[x.vertical,x.horizontal,x.diaria,...x.dias.map(d => d.imagen)].filter(Boolean));
  if (claves.some(k => !valida(k,'portada')) || (x.tipo === 'audio' && !valida(x.archivo,'audio')))
    throw Error('Revisa los archivos de «'+x.titulo+'».');
  if (x.tipo === 'audio') claves.push(x.archivo);
  return claves;
}
function valida(k,tipo) {
  return typeof k === 'string' && k.startsWith(tipo+'/') && uuid.test(k.slice(tipo.length+1));
}

export function necesarios(fichas) {
  return new Set(fichas.flatMap(archivos));
}

// Ignorar solo la versión y los identificadores públicos generados por cada entorno.
function huella(x) {
  const {revision,estado,portadaPublica,audioPublico,verticalPublica,horizontalPublica,diariaPublica,...datos} = x;
  if (datos.dias) datos.dias = datos.dias.map(({imagenPublica,...dia}) => dia);
  return JSON.stringify(datos, (_,v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k,v[k]])) : v);
}

export function comparar(fichas, existentes) {
  return fichas.map(x => {
    const previo = existentes.find(p => p.id === x.id);
    if (previo && huella(previo) !== huella(x))
      throw Error('«'+x.titulo+'» tiene otra versión en producción. No se sobrescribirá. Revisa ambas fichas.');
    return {ficha:x, paso:!previo ? 'Crear' : previo.estado === 'publicado' ? 'Reutilizar' : 'Publicar borrador idéntico'};
  });
}

export async function consultar(ruta='', metodo='GET', datos) {
  const res = await fetch(api+ruta,{method:metodo, redirect:'error', cache:'no-store',
    ...(datos && {headers:{'Content-Type':'application/json'},body:JSON.stringify(datos)})});
  const valor = await res.json().catch(() => null);
  if (!res.ok || !valor) throw Error(valor?.faltan?.join(' · ') || valor?.error || 'Revisa tu acceso de administradora.');
  return valor;
}

export async function obtener(clave) {
  const res = await fetch(api+'/archivos/'+clave,{redirect:'error',cache:'no-store'});
  if (!res.ok || !/^(image|audio)\//.test(res.headers.get('Content-Type'))) throw Error('No se pudo leer un archivo en pruebas.');
  return res.blob();
}

async function copiar(clave, solicitar) {
  const url = api+'/archivos/'+clave;
  const meta = await fetch(url,{method:'HEAD',redirect:'error',cache:'no-store'});
  if (!meta.ok && meta.status !== 404) throw Error('No se pudo comprobar el archivo de destino.');
  const origen = await solicitar(clave,meta.ok ? meta.headers.get('etag') : null);
  if (meta.ok && origen === null) return;
  if (meta.ok) throw Error('Ya existe un archivo distinto con el mismo identificador.');
  if (!(origen instanceof Blob) || !origen.size) throw Error('Archivo incompleto.');
  const res = await fetch(url,{method:'PUT',body:origen,redirect:'error'});
  if (!res.ok || (await res.json()).archivo !== clave) throw Error('No se pudo copiar el archivo. Reintenta la operación.');
}

export async function archivoParaDestino(clave, etiqueta) {
  if (!etiqueta) return obtener(clave);
  const meta = await fetch(api+'/archivos/'+clave,{method:'HEAD',redirect:'error',cache:'no-store'});
  if (!meta.ok || meta.headers.get('etag') !== etiqueta) throw Error('Los archivos de pruebas y producción no coinciden.');
  return null;
}

export async function transferir(fichas, solicitar, informar) {
  const plan = comparar(fichas,await consultar());
  const claves = necesarios(plan.filter(p => p.paso !== 'Reutilizar').map(p => p.ficha));
  let i=0;
  for (const clave of claves) {
    informar('Comprobando y copiando archivos · '+(++i)+' de '+claves.size);
    await copiar(clave,solicitar);
  }
  for (const {ficha:x,paso} of plan) {
    if (paso === 'Reutilizar') continue;
    informar('Preparando «'+x.titulo+'»…');
    if (paso === 'Crear') await consultar('','POST',x);
  }
  const actual = await consultar();
  for (const {ficha:x} of plan) {
    const fila = actual.find(p => p.id === x.id);
    if (!fila || huella(fila) !== huella(x)) throw Error('La ficha cambió durante la copia. Revisa el catálogo.');
  }
  // Las dependencias deben estar publicadas antes del reto.
  for (const {ficha:x} of plan) {
    const fila = actual.find(p => p.id === x.id);
    if (fila.estado === 'publicado') continue;
    informar('Publicando «'+x.titulo+'»…');
    const guardado = await consultar('/'+x.id+'/publicar','POST',{revision:fila.revision});
    if (guardado.estado !== 'publicado' || huella(guardado) !== huella(x)) throw Error('Revisa la publicación en el panel.');
  }
}
