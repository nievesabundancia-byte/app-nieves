import { anchoPanel, preparar } from './formatos.js';
import { formato, regionFoto, organizar as distribuir } from './composiciones.js';
import { esquinas, limitar, angulo } from './gestos.js';


const alto = 1920;
const azul = '#092967';

export function lienzo(id,mini) {
  const canvas = document.createElement('canvas');
  preparar(canvas,id,mini);
  canvas.setAttribute('aria-label', 'Panel Visionario');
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

function lineasDeTexto(ctx,e) {
  ctx.font = peso(e) + ' ' + e.tamano + 'px Outfit';
  const lineas = [];
  for (const parrafo of e.texto.split('\n')) {
    let linea = '';
    for (const palabra of parrafo.split(/\s+/)) {
      const candidata = linea ? linea+' '+palabra : palabra;
      if (linea && ctx.measureText(candidata).width > e.w-48*(e.escalaTexto || 1)) {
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
  const aire = Math.min(36*(e.escalaTexto || 1),e.tamano);
  const paso = Math.min(e.tamano*1.25, (alto-aire)/lineas.length);
  e.h = paso*lineas.length + aire;
  return {lineas,paso,aire};
}

function peso(e) {
  if (e.peso) return e.peso;
  return formato(e) === 'secundario' ? 400 : 600;
}

export function organizar(elementos,estilo,fotos) {
  const fotosYTextos = elementos.filter(e=>!e.codigo);
  distribuir(fotosYTextos,estilo || 'protagonista',fotos,medirTexto);
  let n = 0;
  elementos.forEach((e,i)=>{
    if (!e.codigo) elementos[i] = fotosYTextos[n++];
    limitar(elementos[i]);
  });
}

function caja(ctx,e,inset=0) {
  ctx.beginPath();
  ctx.roundRect(e.x+inset,e.y+inset,e.w-2*inset,e.h-2*inset,Math.max(3,14-inset));
}

function papel(ctx,e,color='#fff') {
  ctx.save();
  caja(ctx,e);
  ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(27, 44, 71, .17)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  ctx.fill();
  ctx.restore();
}

function rotulo(ctx,e,{lineas,paso,aire}) {
  const tipo = formato(e);
  if (tipo === 'blanco' || tipo === 'marfil') {
    papel(ctx,e,tipo === 'marfil' ? '#fff9ec' : '#fff');
    caja(ctx,e,Math.min(6,e.h/4));
    ctx.strokeStyle = '#e5cf96';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = e.color || (tipo === 'dorado' ? '#996e23' : azul);
  ctx.textAlign = e.alineacion || 'center';
  ctx.textBaseline = 'middle';
  ctx.font = peso(e)+' '+paso/1.25+'px Outfit';
  const lado = 24*(e.escalaTexto || 1);
  const x = e.x + (ctx.textAlign === 'center' ? e.w/2 : ctx.textAlign === 'left' ? lado : e.w-lado);
  lineas.forEach((linea,i)=>ctx.fillText(linea,x,e.y+aire/2+paso*(i+.5),e.w-48*(e.escalaTexto || 1)));
}

function fotografia(ctx,e,fotos) {
  const foto = regionFoto(e,fotos);
  const marco = Math.min(e.marco ?? 16,e.w*.04,e.h*.04);
  const ajustar = e.completa ? Math.min : Math.max;
  const escala = ajustar((e.w-2*marco)/foto.width,(e.h-2*marco)/foto.height);
  const w = escala*foto.width, h = escala*foto.height;
  if (marco) papel(ctx,e);
  caja(ctx,e,marco);
  ctx.clip();
  ctx.drawImage(fotos.get(e.foto),foto.x,foto.y,foto.width,foto.height,
    e.x+(e.w-w)/2,e.y+(e.h-h)/2,w,h);
}

export function dibujar(canvas,elementos,fotos,seleccionado) {
  const ctx = canvas.getContext('2d');
  const ancho = anchoPanel(canvas.dataset.formato);
  ctx.setTransform(canvas.width/ancho,0,0,canvas.height/alto,0,0);
  ctx.imageSmoothingQuality = seleccionado ? 'low' : 'high';
  ctx.fillStyle = '#fcf9f3';
  ctx.fillRect(0,0,ancho,alto);
  for (const e of elementos) {
    ctx.save();
    const medida = e.foto ? null : medirTexto(ctx,e);
    limitar(e,ancho);
    const x = e.x+e.w/2, y = e.y+e.h/2;
    ctx.translate(x,y);
    ctx.rotate(angulo(e));
    ctx.translate(-x,-y);
    if (e.codigo) {
      ctx.globalAlpha = e.opacidad ?? 1;
      ctx.drawImage(fotos.get(e.foto),e.x,e.y,e.w,e.h);
    } else if (e.foto) fotografia(ctx,e,fotos);
    else rotulo(ctx,e,medida);
    ctx.restore();
  }
  if (seleccionado) {
    const puntos = esquinas(seleccionado);
    const unidad = ancho/(canvas.clientWidth || ancho);
    ctx.save();
    ctx.strokeStyle = '#b58a36';
    ctx.fillStyle = '#fff';
    ctx.lineWidth = 1.6*unidad;
    ctx.beginPath();
    for (const {x,y} of puntos) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.stroke();
    for (const {x,y} of puntos) {
      ctx.beginPath();
      ctx.arc(x,y,4.7*unidad,0,Math.PI*2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}
