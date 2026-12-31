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
    subtitulo: texto(entrada.subtitulo, 200), final: texto(entrada.final, 1200),
    nuevo: !!entrada.nuevo, destacado: !!entrada.destacado, progresivo: !!entrada.progresivo,
    orden: Math.max(0,parseInt(entrada.orden,10)||0),
    inicio: texto(entrada.inicio,10), fin: texto(entrada.fin,10),
    vertical: referencia(entrada.vertical,'portada'), horizontal: referencia(entrada.horizontal,'portada'),
    diaria: referencia(entrada.diaria,'portada'),
    dias: Array.isArray(entrada.dias) ? entrada.dias.slice(0, 90).map(dia => ({
      resumen: texto(dia?.resumen,400), felicitacion: texto(dia?.felicitacion,1200),
      imagen: referencia(dia?.imagen,'portada'),
      actividades: Array.isArray(dia?.actividades) ? dia.actividades.slice(0,20).map(a=>({
        tipo: ['audio','ejercicio'].includes(a?.tipo) ? a.tipo : 'lectura',
        titulo: texto(a?.titulo,140), texto: texto(a?.texto,15000), audio: idValido(a?.audio) ? a.audio : ''
      })) : undefined,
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
  if (new TextEncoder().encode(JSON.stringify(datos)).length>1800000) return error('Reduce la extensión del texto del reto para guardarlo.',413);
  const ahora = new Date().toISOString();
  if (!anterior) {
    const id = idValido(entrada.id) ? entrada.id : crypto.randomUUID();
    await db.prepare("INSERT OR IGNORE INTO contenido VALUES (?, ?, 'borrador', ?, ?, 1, ?)")
      .bind(id, tipo, acceso, JSON.stringify(datos), ahora).run();
    const guardado = await leer(db, id);
    if (guardado.tipo !== tipo || guardado.estado !== 'borrador') return error('Identificador ya utilizado.', 409);
    return Response.json(guardado, { status: 201 });
  }
  if(anterior.tipo==='reto' && anterior.estado==='publicado' && anterior.revision===entrada.revision) {
    // Solo se permite cambiar la presentación comercial. Se conservan días, acceso y referencias.
    const {datos:fila}=await db.prepare('SELECT datos FROM contenido WHERE id = ?').bind(anterior.id).first();
    const actualizado=JSON.parse(fila);
    for(const k of ['nuevo','destacado','orden'])actualizado[k]=datos[k];
    const {meta}=await db.prepare('UPDATE contenido SET datos=?,revision=revision+1,actualizado=? WHERE id=? AND revision=?')
      .bind(JSON.stringify(actualizado),ahora,anterior.id,anterior.revision).run();
    if(!meta.changes)return error('Recarga antes de guardar.',409);
    return Response.json(await leer(db,anterior.id));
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
    if ([registro.inicio,registro.fin].some(f=>f && (!/^\d{4}-\d{2}-\d{2}$/.test(f) || !Number.isFinite(Date.parse(f)) || new Date(f).toISOString().slice(0,10)!==f)) ||
        (registro.inicio && registro.fin && registro.fin<registro.inicio)) faltan.push('Revisa las fechas del reto.');
    for (const [indice, dia] of registro.dias.entries()) {
      if (dia.actividades) {
        if (!dia.titulo || !dia.resumen || !dia.actividades.length) faltan.push('Día '+(indice+1)+' · título, descripción breve y actividades');
        for (const [i,a] of dia.actividades.entries()) if (!(a.tipo==='audio' ? a.audio : a.texto)) faltan.push('Día '+(indice+1)+' · completa la actividad '+(i+1));
      } else if (!dia.titulo || !dia.texto || !dia.ejercicio) faltan.push(`Día ${indice + 1}: título, texto y ejercicio`);
    }
    const ids = [...new Set(registro.dias.flatMap(dia => dia.actividades ? dia.actividades.filter(a=>a.tipo==='audio').map(a=>a.audio) : [dia.audio]).filter(Boolean))];
    for (const id of ids) {
      const audio = await leer(env.CONTENIDO_DB, id);
      if (audio?.tipo !== 'audio' || audio.estado !== 'publicado' || (registro.acceso==='gratis' && audio.acceso==='premium')) {
        faltan.push('Publica todos los audios vinculados y usa audios gratuitos para los retos gratuitos.');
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
  if (registro.tipo === 'reto') {
    // Solo se exponen las copias publicadas. El original y los borradores permanecen privados.
    const claves = new Map(copias);
    function copiar(clave) {
      if (!clave) return;
      if (!claves.has(clave)) {
        const destino = 'portada/'+crypto.randomUUID();
        claves.set(clave,destino);
        copias.push([clave,destino]);
      }
      return claves.get(clave);
    }
    for (const k of ['vertical','horizontal','diaria']) datos[k+'Publica']=copiar(datos[k]);
    for (const dia of datos.dias) dia.imagenPublica=copiar(dia.imagen);
  }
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
  const {subtitulo,nuevo,destacado,orden,progresivo,inicio,fin}=registro;
  const ficha={...comun, subtitulo,nuevo,destacado,orden,progresivo,inicio,fin,
    duracionDias:registro.dias.length, vertical:url(registro.verticalPublica), horizontal:url(registro.horizontalPublica),
    avance:registro.dias.map(d=>d.resumen || d.titulo)};
  if (!detalle) return ficha;
  return {...ficha, final:registro.final, diaria:url(registro.diariaPublica),
    dias:registro.dias.map(({imagen,imagenPublica,...dia})=>({...dia,imagen:url(imagenPublica)}))};
}
