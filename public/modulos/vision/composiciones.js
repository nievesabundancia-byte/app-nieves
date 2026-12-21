export const estilos = {
  protagonista: 'Protagonista', equilibrio: 'Equilibrio',
  collage: 'Collage creativo', esencial: 'Esencial'
};

export const formatos = {
  titulo: 'Frase principal', blanco: 'Tarjeta blanca', marfil: 'Tarjeta marfil',
  dorado: 'Palabra en dorado', secundario: 'Texto secundario'
};

export function formato(e) {
  return e.formato || e.sugerido || 'blanco';
}

// Leer siempre de la imagen importada, sin generar copias al cambiar el encuadre.
export function regionFoto(e,fotos) {
  const {width,height} = fotos.get(e.foto);
  const r = e.recorte;
  if (!r) return {x:0,y:0,width,height};
  return {x:r.x*width,y:r.y*height,width:r.w*width,height:r.h*height};
}

// Solo se reparte el espacio. Los objetos y sus archivos se conservan.
function filasDeFotos(fotos, estilo) {
  const filas = [];
  let i = 0;
  while (i < fotos.length) {
    const cabecera = i === 0 && (estilo === 'protagonista' || estilo === 'esencial');
    const quedan = fotos.length-i;
    let cantidad = 2;
    if (cabecera || (estilo === 'equilibrio' && quedan % 2)) cantidad = 1;
    else if (estilo === 'esencial') cantidad = Math.ceil(quedan/Math.ceil(quedan/4));
    else if (quedan === 3 && estilo === 'protagonista') cantidad = 3;
    const items = fotos.slice(i,i+cantidad);
    const peso = cabecera ? (estilo === 'esencial' ? 3 : 2) : 1;
    filas.push({items,peso,textos:[]});
    i += items.length;
  }
  return filas;
}

function distribuir(fila, indice, zona, estilo, fotos) {
  const {x,y,w,h} = zona;
  const {items} = fila;
  const collage = estilo === 'collage';
  function colocar(e, izquierda, arriba, ancho, alto, giro = 0) {
    const foto = regionFoto(e,fotos);
    const escala = Math.min(ancho/foto.width,alto/foto.height);
    e.w = escala*foto.width;
    e.h = escala*foto.height;
    e.x = x+izquierda+(ancho-e.w)/2;
    e.y = y+arriba+(alto-e.h)/2;
    e.giro = giro;
    e.completa = true;
    delete e.marcoOriginal;
    e.marco = collage ? 18 : (estilo === 'protagonista' ? 10 : 0);
  }
  if (items.length === 1) {
    colocar(items[0],0,0,w,h,collage ? -3 : 0);
  } else if (collage) {
    const [a,b] = indice%2 ? [...items].reverse() : items;
    colocar(a,0,-h*.05,w*.62,h*1.1,indice%2 ? 4 : -5);
    colocar(b,w*.52,h*.12,w*.48,h*.91,indice%2 ? -4 : 6);
  } else if (items.length === 3 && estilo === 'protagonista' && indice === 1) {
    colocar(items[0],0,0,w*.56,h);
    colocar(items[1],w*.58,0,w*.42,h*.48);
    colocar(items[2],w*.58,h*.52,w*.42,h*.48);
  } else {
    const celda = Math.min((w-22*(items.length-1))/items.length,h*1.18);
    const inicio = (w-celda*items.length-22*(items.length-1))/2;
    items.forEach((e,i)=>colocar(e,inicio+i*(celda+22),0,celda,h));
  }
}

export function organizar(elementos, estilo, fotos, medir) {
  if (!elementos.length) return;
  const imagenes = elementos.filter(e => e.foto);
  const textos = elementos.filter(e => !e.foto);
  const filas = filasDeFotos(imagenes,estilo);
  const esencial = estilo === 'esencial';
  const collage = estilo === 'collage';
  const margen = esencial ? 105 : collage ? 78 : 48;
  const util = 1920-2*margen;
  const maximo = util*(filas.length ? .48 : 1)/(textos.length || 1);
  const espacio = Math.min(esencial ? 60 : 32,maximo*.12);
  const ctx = document.createElement('canvas').getContext('2d');
  textos.forEach((e,i)=>{
    delete e.escalaTexto;
    e.sugerido = collage ? (i ? 'marfil' : 'blanco')
      : i ? (i%2 ? 'dorado' : 'secundario') : estilo === 'protagonista' ? 'blanco' : 'titulo';
    const tipo = formato(e);
    const grande = tipo === 'titulo' || (!i && !e.formato);
    e.tamano = grande ? (esencial ? 118 : 91) : tipo === 'secundario' ? 48 : 59;
    e.w = 1080-2*margen-(collage ? 80 : 0);
    e.giro = collage ? (i%2 ? 2 : -3) : 0;
    let medida = medir(ctx,e);
    while (e.h > maximo-espacio && e.tamano > 1) {
      e.tamano *= .92;
      medida = medir(ctx,e);
    }
    if (tipo === 'blanco' || tipo === 'marfil') {
      const largo = medida.lineas.reduce((w,linea)=>Math.max(w,ctx.measureText(linea).width),0);
      e.w = Math.min(e.w,Math.max(420,largo+112));
    }
    e.x = (1080-e.w)/2;
    if (!filas.length) e.y = margen+maximo*(i+.5)-e.h/2;
    else filas[esencial ? filas.length-1 : Math.min(i,filas.length-1)].textos.push(e);
  });
  if (!filas.length) return;
  const reserva = textos.reduce((s,e)=>s+e.h+espacio,0);
  const disponible = util-reserva;
  const unidad = disponible/filas.reduce((s,f)=>s+f.peso,0);
  // Mantener la frase cerca de la foto cuando sobra altura (p. ej. una panorámica).
  const unica = imagenes.length === 1 && regionFoto(imagenes[0],fotos);
  const sobrante = unica ? Math.max(0,disponible-(1080-2*margen)*unica.height/unica.width-36) : 0;
  let y = margen+sobrante/2;
  filas.forEach((fila,i)=>{
    const h = unidad*fila.peso-sobrante;
    const gap = Math.min(12,h*.04);
    const tarjeta = fila.textos[0] && ['blanco','marfil'].includes(formato(fila.textos[0]));
    const borde = tarjeta ? Math.min(h*.15, fila.textos[0].h*.5) : 0;
    const extra = collage ? h*.14 : 0;
    distribuir(fila,i,{x:margen,y:y+gap-extra,w:1080-2*margen,h:h-2*gap+borde+extra*2},estilo,fotos);
    y += h;
    for (const e of fila.textos) {
      e.y = y+espacio/2;
      y += e.h+espacio;
    }
  });
  elementos.splice(0,elementos.length,...imagenes,...textos);
}
