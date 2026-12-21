const ancho = 1080;
const alto = 1920;
const margen = 44;
const espacio = 24;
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

export function organizar(elementos) {
  const fotos = elementos.filter(e => e.foto);
  const textos = elementos.filter(e => !e.foto);
  const filas = Math.ceil(fotos.length / 2);
  const zona = textos.length ? Math.min(alto * .55, 180 * textos.length + 36) : 0;
  const disponible = alto - 2*margen - zona;
  const gap = Math.min(espacio, disponible / (filas || 1) / 5);
  const altura = (disponible + gap) / (filas || 1);
  const impar = fotos.length % 2;
  fotos.forEach((e,i) => {
    const grande = impar && i === 0;
    const w = grande ? ancho-2*margen : (ancho-2*margen-gap)/2;
    e.x = margen + (grande ? 0 : (i-impar)%2 * (w+gap));
    e.y = margen + Math.floor((i+impar)/2)*altura;
    e.w = w;
    e.h = altura-gap;
  });
  const tramo = (fotos.length ? zona : alto-2*margen) / (textos.length || 1);
  textos.forEach((e,i) => {
    e.x = margen;
    e.w = ancho-2*margen;
    e.tamano = Math.min(i ? 52 : 70, tramo*.42);
    e.y = margen + (fotos.length ? disponible : 0) + tramo*(i+.5) - e.tamano;
  });
}

function caja(ctx,e) {
  ctx.beginPath();
  ctx.roundRect(e.x,e.y,e.w,e.h,32);
}

function rotulo(ctx,e) {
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
  const paso = Math.min(e.tamano*1.25, (alto-36)/lineas.length);
  e.h = paso*lineas.length + 36;
  limitar(e);
  caja(ctx,e);
  ctx.fillStyle = 'rgba(255,255,255,.89)';
  ctx.fill();
  ctx.fillStyle = azul;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 ' + paso/1.25 + 'px Outfit';
  lineas.forEach((linea,i) => ctx.fillText(linea, e.x+e.w/2,e.y+18+paso*(i+.5),e.w-48));
}

export function dibujar(canvas, elementos, fotos, seleccionado) {
  const ctx = canvas.getContext('2d');
  const fondo = ctx.createLinearGradient(0,0,ancho,alto);
  fondo.addColorStop(0,'#e6f5ff');
  fondo.addColorStop(.55,'#fff');
  fondo.addColorStop(1,'#faf1dc');
  ctx.fillStyle = fondo;
  ctx.fillRect(0,0,ancho,alto);
  for (const e of elementos) {
    ctx.save();
    if (e.foto) {
      const foto = fotos.get(e.foto);
      const escala = Math.max(e.w/foto.width,e.h/foto.height);
      const w = escala*foto.width, h = escala*foto.height;
      caja(ctx,e);
      ctx.clip();
      ctx.drawImage(foto,e.x+(e.w-w)/2,e.y+(e.h-h)/2,w,h);
    } else rotulo(ctx,e);
    ctx.restore();
  }
  if (seleccionado) {
    caja(ctx,seleccionado);
    ctx.strokeStyle = '#cba34d';
    ctx.lineWidth = 9;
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
    if (!ev.isPrimary || ev.button !== 0) return;
    const [x,y] = punto(ev);
    const e = obtener().findLast(item => x>=item.x && x<=item.x+item.w && y>=item.y && y<=item.y+item.h);
    if (!e) return;
    canvas.setPointerCapture(ev.pointerId);
    gesto = { e, dx:x-e.x, dy:y-e.y, id:ev.pointerId };
    elegir(e);
  };
  canvas.onpointermove = ev => {
    if (gesto?.id !== ev.pointerId) return;
    const [x,y] = punto(ev);
    const {e,dx,dy} = gesto;
    e.x = x-dx;
    e.y = y-dy;
    limitar(e);
    pintar();
  };
  canvas.onlostpointercapture = () => { gesto = null; };
}
