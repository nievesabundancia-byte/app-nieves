import { archivoValido, copiarPublico, idValido } from './archivos.js';

export function error(mensaje, status = 400) {
  return Response.json({ error: mensaje }, { status });
}

const columnas = 'id, tipo, estado, acceso, datos, revision';
function registro(fila) {
  if (!fila) return null;
  const { datos, ...columnas } = fila;
  return { ...columnas, ...JSON.parse(datos) };
}

export async function leer(db, id) {
  return registro(await db.prepare(`SELECT ${columnas} FROM contenido WHERE id = ?`).bind(id).first());
}

export async function listar(db, publicado) {
  const filtro = publicado ? " WHERE estado = 'publicado'" : '';
  const { results } = await db.prepare(`SELECT ${columnas} FROM contenido${filtro} ORDER BY actualizado DESC`).all();
  return results.map(registro);
}

const texto = (valor, limite) => typeof valor === 'string' ? valor.trim().slice(0, limite) : '';
const referencia = (valor, tipo) => archivoValido(valor, tipo) ? valor : '';
function limpiar(tipo, entrada) {
  const base = { titulo: texto(entrada.titulo, 140), descripcion: texto(entrada.descripcion, 4000), portada: referencia(entrada.portada, 'portada') };
  if (tipo === 'audio') {
    return {
      ...base, archivo: referencia(entrada.archivo, 'audio'),
      duracion: Number.isFinite(entrada.duracion) && entrada.duracion > 0 ? Math.min(entrada.duracion, 86400) : 0,
      practica: texto(entrada.practica, 90), tema: texto(entrada.tema, 90),
      areas: Array.isArray(entrada.areas) ? [...new Set(entrada.areas.slice(0, 10).map(area => texto(area, 40)).filter(Boolean))] : []
    };
  }
  return {
    ...base,
    dias: Array.isArray(entrada.dias) ? entrada.dias.slice(0, 90).map(dia => ({
      titulo: texto(dia?.titulo, 140), texto: texto(dia?.texto, 15000),
      ejercicio: texto(dia?.ejercicio, 15000), audio: idValido(dia?.audio) ? dia.audio : ''
    })) : []
  };
}

export async function guardar(db, entrada, anterior) {
  const tipo = anterior?.tipo ?? entrada.tipo;
  if (!['audio', 'reto'].includes(tipo)) return error('Tipo de contenido desconocido.');
  let acceso = entrada.acceso === 'premium' ? 'premium' : 'gratis';
  const datos = limpiar(tipo, entrada);
  const ahora = new Date().toISOString();
  if (!anterior) {
    const id = idValido(entrada.id) ? entrada.id : crypto.randomUUID();
    await db.prepare("INSERT OR IGNORE INTO contenido VALUES (?, ?, 'borrador', ?, ?, 1, ?)")
      .bind(id, tipo, acceso, JSON.stringify(datos), ahora).run();
    const guardado = await leer(db, id);
    if (guardado.tipo !== tipo || guardado.estado !== 'borrador') return error('Identificador ya utilizado.', 409);
    return Response.json(guardado, { status: 201 });
  }
  const audioPublicado = anterior.tipo === 'audio' && anterior.estado === 'publicado';
  if ((!audioPublicado && anterior.estado !== 'borrador') || anterior.revision !== entrada.revision) {
    return error('El contenido cambió. Vuelve a abrirlo antes de guardar.', 409);
  }
  if (audioPublicado) {
    const faltan = Object.entries({ titulo: 'Título', descripcion: 'Descripción', practica: 'Tipo de práctica', tema: 'Tema' })
      .filter(([campo]) => !datos[campo]).map(([, etiqueta]) => etiqueta);
    if (faltan.length) return Response.json({ error: 'Revisa los campos obligatorios.', faltan }, { status: 422 });
    acceso = anterior.acceso;
    for (const campo of ['archivo', 'portada', 'duracion', 'audioPublico', 'portadaPublica']) datos[campo] = anterior[campo];
  }
  const { meta } = await db.prepare('UPDATE contenido SET datos = ?, acceso = ?, revision = revision + 1, actualizado = ? WHERE id = ? AND revision = ? AND estado = ?')
    .bind(JSON.stringify(datos), acceso, ahora, anterior.id, anterior.revision, anterior.estado).run();
  if (!meta.changes) return error('El contenido cambió en otro dispositivo. Vuelve a abrirlo antes de guardar.', 409);
  return Response.json(await leer(db, anterior.id));
}

export async function publicar(env, registro, revision) {
  if (registro.estado !== 'borrador' || registro.revision !== revision) return error('El borrador cambió. Vuelve a abrirlo.', 409);
  const { datos: fila } = await env.CONTENIDO_DB.prepare('SELECT datos FROM contenido WHERE id = ?').bind(registro.id).first();
  const datos = JSON.parse(fila);
  const faltan = [];
  if (!registro.titulo) faltan.push('Título');
  if (!registro.descripcion) faltan.push(registro.tipo === 'reto' ? 'Presentación' : 'Descripción');
  if (!registro.portada || !await env.MEDIA_PRIVADA.head(registro.portada)) faltan.push('Portada');
  if (registro.tipo === 'audio') {
    if (!registro.archivo || !await env.MEDIA_PRIVADA.head(registro.archivo)) faltan.push('Archivo de audio');
    if (!registro.duracion) faltan.push('Duración del audio');
    if (!registro.practica) faltan.push('Tipo de práctica');
    if (!registro.tema) faltan.push('Tema');
  } else {
    if (!registro.dias.length) faltan.push('Al menos un día');
    for (const [indice, dia] of registro.dias.entries()) {
      if (!dia.titulo || !dia.texto || !dia.ejercicio) faltan.push(`Día ${indice + 1}: título, texto y ejercicio`);
    }
    const ids = [...new Set(registro.dias.map(dia => dia.audio).filter(Boolean))];
    for (const id of ids) {
      const audio = await leer(env.CONTENIDO_DB, id);
      if (audio?.tipo !== 'audio' || audio.estado !== 'publicado') {
        faltan.push('Publica todos los audios vinculados antes de publicar el reto.');
        break;
      }
    }
  }
  if (faltan.length) return Response.json({ error: 'Revisa los campos obligatorios.', faltan }, { status: 422 });
  const ruta = new URL(env.MEDIA_BASE_URL);
  if (ruta.protocol !== 'https:' || !env.MEDIA_PUBLICA || !env.MEDIA_PRIVADA) return error('Falta configurar el dominio y los buckets de publicación.', 503);

  // Las claves públicas se generan al publicar. La portada puede ser pública aunque el audio sea Premium.
  const copias = [[registro.portada, 'portada/' + crypto.randomUUID()]];
  datos.portadaPublica = copias[0][1];
  if (registro.tipo === 'audio' && registro.acceso === 'gratis') {
    datos.audioPublico = 'audio/' + crypto.randomUUID();
    copias.push([registro.archivo, datos.audioPublico]);
  }
  try {
    for (const [origen, destino] of copias) await copiarPublico(env, origen, destino);
    const { meta } = await env.CONTENIDO_DB.prepare("UPDATE contenido SET estado = 'publicado', datos = ?, revision = revision + 1, actualizado = ? WHERE id = ? AND revision = ? AND estado = 'borrador'")
      .bind(JSON.stringify(datos), new Date().toISOString(), registro.id, revision).run();
    if (!meta.changes) {
      await env.MEDIA_PUBLICA.delete(copias.map(([, destino]) => destino));
      return error('El borrador cambió durante la publicación.', 409);
    }
  } catch (causa) {
    // Si hay duda sobre el resultado de la escritura, verifica antes de eliminar las copias.
    const actual = await leer(env.CONTENIDO_DB, registro.id);
    if (actual?.portadaPublica !== datos.portadaPublica) await env.MEDIA_PUBLICA.delete(copias.map(([, destino]) => destino));
    else return Response.json(actual);
    throw causa;
  }
  return Response.json(await leer(env.CONTENIDO_DB, registro.id));
}

export function vistaPublica(registro, origen, detalle = false) {
  const { id, tipo, acceso, titulo, descripcion, duracion, practica, tema, areas } = registro;
  const url = clave => clave && new URL(clave, origen.endsWith('/') ? origen : origen + '/').href;
  const comun = { id, tipo, acceso, titulo, descripcion, portada: url(registro.portadaPublica) };
  if (tipo === 'audio') return { ...comun, duracion, practica, tema, areas, audio: url(registro.audioPublico) };
  return detalle ? { ...comun, dias: registro.dias } : { ...comun, duracionDias: registro.dias.length };
}
