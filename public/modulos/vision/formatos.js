import { esquinas } from './gestos.js';

export const formatosPanel = {
  movil: {nombre:'Móvil', w:1080,h:1920},
  ordenador: {nombre:'Ordenador', w:1920,h:1080},
  a4: {nombre:'Impresión A4', w:2480,h:3508}
};

// El editor conserva 1920 unidades de altura, independientemente de los píxeles de salida.
export function anchoPanel(id='movil') {
  const {w,h} = formatosPanel[id];
  return 1920*w/h;
}

export function preparar(canvas,id='movil',mini=false) {
  const {w,h} = formatosPanel[id];
  const k = mini ? Math.min(1,640/Math.max(w,h)) : 1;
  canvas.width = Math.round(w*k);
  canvas.height = Math.round(h*k);
  canvas.dataset.formato = id;
  canvas.style.aspectRatio = w+'/'+h;
}

export function cambiarFormato(panel,id) {
  const ancho = anchoPanel(id);
  const origen = anchoPanel(panel.formato);
  const puntos = panel.elementos.flatMap(esquinas).map(v=>v.x);
  const izq = Math.min(origen/2,...puntos), der = Math.max(origen/2,...puntos);
  const k = Math.min(1,ancho/(der-izq || 1));
  const dx = Math.min(ancho-der*k,Math.max(-izq*k,(ancho-origen*k)/2));
  for (const e of panel.elementos) {
    e.x = e.x*k+dx;
    e.y = (e.y-960)*k+960;
    e.w *= k;
    e.h *= k;
    if (!e.foto) {
      e.tamano *= k;
      e.escalaTexto = (e.escalaTexto || 1)*k;
    }
  }
  panel.formato = id;
  panel.manual = true;
}

// El navegador codifica a 96 ppp. Reemplazar solo pHYs, conservando los píxeles del PNG.
async function impresion(blob) {
  const png = new Uint8Array(await blob.arrayBuffer());
  const vista = new DataView(png.buffer);
  const bloque = new Uint8Array(21);
  const datos = new DataView(bloque.buffer);
  datos.setUint32(0,9);
  bloque.set([112,72,89,115],4);
  datos.setUint32(8,11811);
  datos.setUint32(12,11811);
  bloque[16] = 1;
  let crc = 0xffffffff;
  for (const byte of bloque.subarray(4,17)) {
    crc ^= byte;
    for (let n=0;n<8;n++) crc = (crc>>>1)^((crc&1) ? 0xedb88320 : 0);
  }
  datos.setUint32(17,~crc);
  let pos = 8;
  while (pos < png.length) {
    const tipo = vista.getUint32(pos+4);
    if (tipo===0x70485973 || tipo===0x49444154) {
      const fin = tipo===0x70485973 ? pos+12+vista.getUint32(pos) : pos;
      return new Blob([png.subarray(0,pos),bloque,png.subarray(fin)],{type:'image/png'});
    }
    pos += 12+vista.getUint32(pos);
  }
  throw new Error('No se pudo preparar el PNG.');
}

export async function exportar(canvas,nombre) {
  const permiso = await fetch('/api/paneles?descarga=1',{cache:'no-store'});
  if (permiso.status === 403) return false;
  if (!permiso.ok || (await permiso.json()).premium !== true) throw new Error('No se pudo comprobar el acceso.');
  const blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if (!blob) throw new Error('No se pudo crear la imagen. Inténtalo otra vez.');
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(canvas.dataset.formato==='a4' ? await impresion(blob) : blob);
  enlace.download = nombre+'.png';
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(()=>URL.revokeObjectURL(enlace.href),60000);
  return true;
}
