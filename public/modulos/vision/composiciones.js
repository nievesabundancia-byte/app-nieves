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

// Las fotos de una fila comparten altura. Su anchura depende del encuadre real.
function filasDeFotos(imagenes,estilo,fotos,ancho,alto) {
  const fotosConRatio = imagenes.map(e=>{
    const f = regionFoto(e,fotos);
    return {e,ratio:f.width/f.height};
  });
  const principal = estilo !== 'equilibrio' && imagenes.length > 1;
  const cabecera = principal ? [fotosConRatio[0]] : [];
  // En retratos, llenar el lateral de la foto principal con dos fotos más pequeñas.
  if (principal && fotosConRatio[0].ratio<.9 && imagenes.length>=5) {
    const [a,b] = fotosConRatio.slice(1,3);
    cabecera.push({pila:[a,b],ratio:1/(1/a.ratio+1/b.ratio)});
  }
  const resto = fotosConRatio.slice(cabecera.length===2 ? 3 : cabecera.length);
  const suma = resto.reduce((s,f)=>s+f.ratio,0);
  const reserva = principal ? Math.min(alto*.58,ancho/fotosConRatio[0].ratio) : 0;
  const estimacion = Math.sqrt((alto-reserva)*suma/ancho);
  const hueco = estilo==='collage' ? -34 : estilo==='esencial' ? 34 : estilo==='equilibrio' ? 24 : 16;
  let mejor, puntuacion = -Infinity;
  // Probar unas pocas distribuciones próximas a la altura disponible.
  const centro = Math.min(resto.length,Math.max(Math.ceil(resto.length/4),Math.round(estimacion)));
  for (let n=Math.max(Math.ceil(resto.length/4),centro-2); n<=Math.min(resto.length,centro+3); n++) {
    const filas = principal ? [cabecera] : [];
    let i = 0, pendiente = suma;
    for (let r=n;r>0;r--) {
      const objetivo = pendiente/r;
      const fila = [resto[i++]];
      let total = fila[0].ratio;
      while (i<=resto.length-r && (r===1 || total+resto[i].ratio/2<=objetivo)) {
        total += resto[i].ratio;
        fila.push(resto[i++]);
      }
      filas.push(fila);
      pendiente -= total;
    }
    const espacio = Math.min(hueco,alto/(filas.length*5));
    const util = alto-espacio*(filas.length-1);
    const medidas = filas.map((items,j)=>{
      const ratio = items.reduce((s,f)=>s+f.ratio,0);
      const max = (ancho-espacio*(items.length-1))/ratio;
      const peso = j===0 && principal ? (estilo==='esencial' ? 2.3 : 1.8) : 1;
      return {items,ratio,max,peso,espacio,textos:[]};
    });
    // Devolver el espacio sobrante de las panorámicas a las otras filas.
    let libre = util, pesos = medidas.reduce((s,f)=>s+f.peso,0);
    for (const f of [...medidas].sort((a,b)=>a.max/a.peso-b.max/b.peso)) {
      f.h = Math.min(f.max,libre*f.peso/pesos);
      pesos -= f.peso;
      libre -= f.h;
    }
    const area = medidas.reduce((s,f)=>s+f.h*f.h*f.ratio,0);
    // Evitar que una sola foto grande gane a costa de miniaturas ilegibles.
    const superficie = ancho*alto/imagenes.length;
    const deficit = medidas.reduce((s,f)=>s+f.items.reduce((a,item)=>
      a+Math.max(0,superficie*.43-f.h*f.h*item.ratio),0),0);
    const nota = area - 2*deficit - Math.max(0,libre)*ancho*.25;
    if (nota>puntuacion) { mejor = medidas; puntuacion = nota; }
  }
  return mejor;
}

function distribuir(fila,indice,x,y,ancho,estilo) {
  const {items,h,ratio,espacio} = fila;
  const collage = estilo==='collage';
  let izquierda = x+(ancho-ratio*h-espacio*(items.length-1))/2;
  function colocar({e,ratio},i,izquierda,y,h) {
    const inclinacion = (i+indice)%2 ? 1 : -1;
    const escala = collage ? 1.07 : 1;
    e.w = h*ratio*escala;
    e.h = h*escala;
    e.x = izquierda+(h*ratio-e.w)/2;
    e.y = y+(h-e.h)/2+(collage ? inclinacion*h*.045 : 0);
    e.giro = collage ? inclinacion*(i ? 5 : 3) : 0;
    e.completa = true;
    delete e.marcoOriginal;
    e.marco = collage ? 15 : estilo==='protagonista' ? 9 : 0;
  }
  items.forEach((foto,i)=>{
    if (foto.pila) {
      const w = (h-espacio)*foto.ratio;
      let arriba = y;
      for (const pieza of foto.pila) {
        colocar(pieza,i,izquierda,arriba,w/pieza.ratio);
        arriba += w/pieza.ratio+espacio;
      }
    } else colocar(foto,i,izquierda,y,h);
    izquierda += h*foto.ratio+espacio;
  });
}

// Tras una edición manual, buscar el hueco con menos solapamiento sin mover otras capas.
export function situar(e,elementos,ancho) {
  const alto = 1920;
  let minimo = Infinity;
  for (const y of [.5,.2,.8,.02,.98]) {
    for (const x of [.5,.04,.96,.27,.73]) {
      const izq = (ancho-e.w)*x, arriba = (alto-e.h)*y;
      let coste = 0;
      for (const otro of elementos) {
        const w = Math.min(izq+e.w,otro.x+otro.w)-Math.max(izq,otro.x);
        const h = Math.min(arriba+e.h,otro.y+otro.h)-Math.max(arriba,otro.y);
        if (w>0 && h>0) coste += w*h/Math.min(otro.w*otro.h,e.w*e.h);
      }
      if (coste<minimo) {
        minimo = coste;
        e.x = izq;
        e.y = arriba;
      }
    }
  }
}

export function organizar(elementos, estilo, fotos, medir) {
  if (!elementos.length) return;
  const imagenes = elementos.filter(e => e.foto);
  const textos = elementos.filter(e => !e.foto);
  const esencial = estilo === 'esencial';
  const collage = estilo === 'collage';
  const margen = esencial ? 66 : collage ? 58 : 34;
  const util = 1920-2*margen;
  const maximo = util*(imagenes.length ? .48 : 1)/(textos.length || 1);
  const espacio = Math.min(esencial ? 60 : 32,maximo*.12);
  const ctx = textos.length && document.createElement('canvas').getContext('2d');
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
    if (!imagenes.length) e.y = margen+maximo*(i+.5)-e.h/2;
  });
  if (!imagenes.length) return;
  const reserva = textos.reduce((s,e)=>s+e.h+espacio,0);
  const disponible = util-reserva;
  const ancho = 1080-2*margen;
  const filas = filasDeFotos(imagenes,estilo,fotos,ancho,disponible);
  textos.forEach((e,i)=>filas[esencial ? filas.length-1 : Math.min(i,filas.length-1)].textos.push(e));
  const hueco = filas[0].espacio;
  const sobrante = disponible-filas.reduce((s,f)=>s+f.h,0)-hueco*(filas.length-1);
  const aire = Math.max(0,sobrante)/(filas.length+1);
  let y = margen+aire;
  filas.forEach((fila,i)=>{
    distribuir(fila,i,margen,y,ancho,estilo);
    y += fila.h;
    for (const e of fila.textos) {
      e.y = y+espacio/2;
      y += e.h+espacio;
    }
    y += hueco+aire;
  });
  elementos.splice(0,elementos.length,...imagenes,...textos);
}
