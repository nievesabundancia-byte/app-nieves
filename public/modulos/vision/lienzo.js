const ancho = 1080;
const alto = 1920;
const margen = 52;
const interior = ancho - 2*margen;
const azul = '#092967';

export function lienzo() {
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  canvas.setAttribute('aria-label', 'Panel Visionario vertical');
  return canvas;
}

export async function imagen(fuente) {
  const foto = new Image();
  foto.src = fuente;
  await foto.decode();
  return foto;
}

// La futura biblioteca puede entregar un Blob igual que el selector de fotos.
export async function incorporar(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const foto = await imagen(url);
    const escala = Math.min(1, 2160 / Math.max(foto.width, foto.height));
    const buffer = document.createElement('canvas');
    buffer.width = Math.max(1, Math.round(foto.width * escala));
    buffer.height = Math.max(1, Math.round(foto.height * escala));
    buffer.getContext('2d').drawImage(foto, 0, 0, buffer.width, buffer.height);
    return buffer.toDataURL('image/webp', .94);
  } finally { URL.revokeObjectURL(url); }
}

export function limitar(e) {
  e.x = Math.min(ancho-e.w, Math.max(0,e.x));
  e.y = Math.min(alto-e.h, Math.max(0,e.y));
}

// La cabecera ocupa una fila. Las siguientes alternan el lado de mayor peso.
// Se agrupan las tres últimas fotos si de otro modo quedaría una fila incompleta.
function filasDeFotos(fotos) {
  if (!fotos.length) return [];
  const filas = [{ items: fotos.slice(0,1), peso: 1.35, textos: [] }];
  for (let i=1; i<fotos.length;) {
    const items = fotos.slice(i, i + (fotos.length-i === 3 ? 3 : 2));
    filas.push({ items, peso: items.length === 3 ? 1.55 : 1, textos: [] });
    i += items.length;
  }
  return filas;
}

function distribuir(items, fila, y, h, solape) {
  const derecha = fila % 2 === 1;
  function colocar(e, x, dy, w, altura) {
    Object.assign(e, { x: margen + (derecha ? interior-x-w : x), y:y+dy, w, h:altura });
  }
  if (items.length === 1) {
    const w = fila ? interior*.82 : interior;
    colocar(items[0],0,-solape,w,h+solape);
    return;
  }
  const salto = Math.min(64,h*.1);
  const grande = interior*.59, menor = interior*.46;
  colocar(items[0],0,-solape,grande,h+solape-salto);
  const altoMenor = items.length === 3 ? (h-salto)/2 : h-salto;
  colocar(items[1],interior-menor,salto,menor,altoMenor);
  if (items[2]) colocar(items[2],interior-menor,salto+altoMenor,menor,altoMenor);
}

function lineasDeTexto(ctx,e) {
  ctx.font = '600 ' + e.tamano + 'px Outfit';
  const lineas = [];
  for (const parrafo of e.texto.split('\n')) {
    let linea = '';
    for (const palabra of parrafo.split(/\s+/)) {
      const candidata = linea ? linea+' '+palabra : palabra;
      if (linea && ctx.measureText(candidata).width > e.w-48) {
        lineas.push(linea);
        linea = palabra;
      } else linea = candidata;
    }
    lineas.push(linea);
  }
  return lineas;
}

function medirTexto(ctx,e) {
  const lineas = lineasDeTexto(ctx,e);
  const aire = Math.min(36,e.tamano);
  const paso = Math.min(e.tamano*1.25, (alto-aire)/lineas.length);
  e.h = paso*lineas.length + aire;
  return {lineas,paso,aire};
}

export function organizar(elementos) {
  if (!elementos.length) return;
  const fotos = elementos.filter(e => e.foto);
  const textos = elementos.filter(e => !e.foto);
  const filas = filasDeFotos(fotos);
  const ctx = document.createElement('canvas').getContext('2d');
  // Reservar sitio según los saltos reales de línea de Outfit.
  const util = alto-2*margen;
  const maximo = util*(filas.length ? .5 : 1) / (textos.length || 1);
  const espacio = Math.min(32,maximo*.12);
  textos.forEach((e,i) => {
    e.w = interior - 68;
    e.tamano = i ? 56 : 74;
    let medida = medirTexto(ctx,e);
    while (e.h > maximo-espacio && e.tamano > 1) {
      e.tamano *= .92;
      medida = medirTexto(ctx,e);
    }
    const largo = medida.lineas.reduce((w,linea)=>Math.max(w,ctx.measureText(linea).width),0);
    e.w = Math.min(e.w,Math.max(420,largo+112));
    e.x = (ancho-e.w)/2;
    if (!filas.length) e.y = margen+maximo*(i+.5)-e.h/2;
    else filas[Math.min(i,filas.length-1)].textos.push(e);
  });
  if (!filas.length) return;
  const reserva = textos.reduce((s,e)=>s+e.h+espacio,0);
  const unidad = (util-reserva)/filas.reduce((s,f)=>s+f.peso,0);
  let y = margen;
  filas.forEach((fila,i) => {
    const h = unidad*fila.peso;
    const solape = i && !filas[i-1].textos.length ? Math.min(84,h*.14) : 0;
    // Apoyar la primera frase sobre el borde inferior de la imagen.
    const borde = fila.textos.length ? Math.min(h*.12, fila.textos[0].h*.38) : 0;
    distribuir(fila.items,i,y,h+borde,solape);
    y += h;
    for (const e of fila.textos) {
      e.y = y+espacio/2;
      y += e.h+espacio;
    }
  });
  // Las frases quedan por encima de las fotos incluso si se añaden fotos al final.
  elementos.splice(0,elementos.length,...fotos,...textos);
}

function caja(ctx,e,inset=0) {
  ctx.beginPath();
  ctx.roundRect(e.x+inset,e.y+inset,e.w-2*inset,e.h-2*inset,Math.max(3,14-inset));
}

function papel(ctx,e) {
  ctx.save();
  caja(ctx,e);
  ctx.fillStyle = '#fff';
  ctx.shadowColor = 'rgba(27, 44, 71, .17)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  ctx.fill();
  ctx.restore();
}

function rotulo(ctx,e) {
  const {lineas,paso,aire} = medirTexto(ctx,e);
  limitar(e);
  papel(ctx,e);
  caja(ctx,e,Math.min(6,e.h/4));
  ctx.strokeStyle = '#e5cf96';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = azul;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 ' + paso/1.25 + 'px Outfit';
  lineas.forEach((linea,i) => ctx.fillText(linea, e.x+e.w/2,e.y+aire/2+paso*(i+.5),e.w-48));
}

export function dibujar(canvas, elementos, fotos, seleccionado) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = seleccionado ? 'low' : 'high';
  ctx.fillStyle = '#fcf9f3';
  ctx.fillRect(0,0,ancho,alto);
  for (const e of elementos) {
    ctx.save();
    if (e.foto) {
      const foto = fotos.get(e.foto);
      const marco = Math.min(16,e.w*.04,e.h*.04);
      const escala = Math.max((e.w-2*marco)/foto.width,(e.h-2*marco)/foto.height);
      const w = escala*foto.width, h = escala*foto.height;
      papel(ctx,e);
      caja(ctx,e,marco);
      ctx.clip();
      ctx.drawImage(foto,e.x+(e.w-w)/2,e.y+(e.h-h)/2,w,h);
    } else rotulo(ctx,e);
    ctx.restore();
  }
  if (seleccionado) {
    caja(ctx,seleccionado);
    ctx.strokeStyle = '#cba34d';
    ctx.lineWidth = 8;
    ctx.stroke();
  }
}

export function arrastrar(canvas, obtener, elegir, pintar) {
  let gesto;
  function punto(ev) {
    const r = canvas.getBoundingClientRect();
    return [(ev.clientX-r.left)*ancho/r.width,(ev.clientY-r.top)*alto/r.height];
  }
  canvas.onpointerdown = ev => {
    if (gesto || !ev.isPrimary || ev.button !== 0) return;
    const [x,y] = punto(ev);
    const e = obtener().findLast(item => x>=item.x && x<=item.x+item.w && y>=item.y && y<=item.y+item.h);
    if (!e) return;
    canvas.setPointerCapture(ev.pointerId);
    gesto = { e, x, y, dx:x-e.x, dy:y-e.y, id:ev.pointerId };
    elegir(e);
  };
  canvas.onpointermove = ev => {
    if (gesto?.id !== ev.pointerId) return;
    const [x,y] = punto(ev);
    const {e,dx,dy} = gesto;
    if (!gesto.movido && Math.hypot(x-gesto.x,y-gesto.y) < 12) return;
    gesto.movido = true;
    e.x = x-dx;
    e.y = y-dy;
    limitar(e);
    pintar();
  };
  canvas.onlostpointercapture = ev => { if (gesto?.id === ev.pointerId) gesto = null; };
}
