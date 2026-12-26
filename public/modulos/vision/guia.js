import { nodo, boton } from '../contenido/vista-reto.js';

export function selector(titulo,opciones) {
  const campo = nodo('select');
  campo.setAttribute('aria-label',titulo);
  opciones.forEach(nombre=>campo.add(new Option(nombre,nombre)));
  return campo;
}

const categorias = ['Manifestación','Dinero y riqueza','Éxito y expansión','Amor y pareja',
  'Salud y vitalidad','Merecimiento','Magnetismo','Identidad y poder personal','Fe y confianza',
  'Libertad','Plenitud','Gratitud'];

export function mostrarDecretos(caja,lista,agregar) {
  const filtro = selector('Categoría de decretos',categorias);
  const contenido = nodo('div','','v-opciones');
  filtro.onchange = ()=>{
    contenido.replaceChildren();
    for (const d of lista.filter(d=>d.etiquetas.includes(filtro.value))) {
      contenido.append(boton(d.texto,()=>agregar(d),''));
    }
    if (!contenido.childElementCount) contenido.append(nodo('small','Próximamente podrás elegir aquí los decretos de Nieves.'));
  };
  filtro.onchange();
  caja.append(filtro,contenido);
}

export function mostrarCodigos(caja,lista,agregar) {
  if (!lista.length) {
    caja.append(nodo('small','Próximamente encontrarás aquí las geometrías originales de las cartas de Nieves'));
    return;
  }
  const galeria = nodo('div','','v-codigos');
  for (const codigo of lista) {
    const img = nodo('img');
    img.src = '/api/paneles?codigo='+encodeURIComponent(codigo.id);
    img.alt = '';
    const opcion = boton(codigo.titulo,async()=>{
      galeria.inert = true;
      try {
        await img.decode();
        agregar(codigo,img);
      } catch {
        caja.append(nodo('small','No se pudo cargar esta geometría.'));
      } finally { galeria.inert = false; }
    },'');
    opcion.prepend(img);
    galeria.append(opcion);
  }
  caja.append(galeria);
}

const pistas = {
  bienvenida: ['Bienvenida y conexión con la visión','0:45'],
  deseo: ['Definición del deseo','0:40'],
  imagenes: ['Selección de imágenes','0:45'],
  decretos: ['Decretos y códigos de manifestación','0:40'],
  composicion: ['Composición del panel','1:00'],
  express: ['Activación express','3–5 min'],
  profunda: ['Activación profunda','22 min']
};

let detener;
export function pararGuia() {
  detener?.();
  detener = null;
}

export function guia(clave,cuenta) {
  if (!pistas[clave]) return document.createDocumentFragment();
  const [titulo,duracion] = pistas[clave];
  const id = cuenta.recursos?.audios?.[clave];
  const caja = nodo('div','','v-audio');
  if (!id) {
    if (clave === 'express' || clave === 'profunda') caja.append(nodo('small',titulo+' · '+duracion+' · Próximamente'));
    else caja.hidden = true;
    return caja;
  }
  const audio = new Audio();
  audio.preload = 'none';
  const aviso = nodo('small');
  const volumen = nodo('input');
  volumen.type = 'range';
  volumen.min = 0;
  volumen.max = 1;
  volumen.step = .05;
  volumen.value = 1;
  volumen.setAttribute('aria-label','Volumen');
  volumen.oninput = ()=>{ audio.volume = volumen.valueAsNumber; };
  function actualizar() {
    const accion = audio.paused ? 'Reproducir' : 'Pausar';
    play.setAttribute('aria-label',accion+' · '+titulo);
    play.textContent = (audio.paused ? '▶ ' : 'Ⅱ ')+titulo+' · '+duracion;
  }
  function cerrar() {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
  const play = boton('',async()=>{
    if (!audio.paused) return audio.pause();
    if (detener !== cerrar) pararGuia();
    detener = cerrar;
    play.disabled = true;
    aviso.textContent = '';
    try {
      if (!audio.src) {
        const r = await fetch('/api/contenido/catalogo/'+encodeURIComponent(id)+'/reproducir',{cache:'no-store'});
        if (!r.ok) throw new Error();
        const datos = await r.json();
        if (detener !== cerrar || !caja.isConnected) return;
        audio.src = datos.url;
      }
      await audio.play();
      if (clave==='express' || clave==='profunda') {
        document.querySelector('#vision .v-contemplar canvas, #vision .v-previa canvas')?.scrollIntoView({block:'start'});
      }
    } catch {
      if (detener === cerrar) {
        aviso.textContent = 'No se pudo escuchar. Vuelve a intentarlo.';
        cerrar();
      }
    } finally { play.disabled = false; actualizar(); }
  },'');
  audio.onplay = audio.onpause = audio.onended = actualizar;
  actualizar();
  caja.append(play,volumen,aviso);
  return caja;
}

export function activacion(cuenta,suscribir) {
  const bloque = nodo('section','','v-activar');
  bloque.append(nodo('h3','Activa tu visión con Nieves'),guia('express',cuenta));
  if (cuenta.premium) bloque.append(guia('profunda',cuenta));
  else bloque.append(boton('Activación profunda · 22 min · Premium',suscribir,''));
  return bloque;
}
