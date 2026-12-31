const alto = 1920;
const distancia = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const centro = (a,b) => ({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const acotar = (n,min,max) => Math.min(max,Math.max(min,n));

export const angulo = e => (e.giro || 0)*Math.PI/180;

function girar(x,y,a) {
  return {x:x*Math.cos(a)-y*Math.sin(a),y:x*Math.sin(a)+y*Math.cos(a)};
}

export function esquinas(e) {
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sy])=>{
    const v = girar(sx*e.w/2,sy*e.h/2,angulo(e));
    return {x:e.x+e.w/2+v.x,y:e.y+e.h/2+v.y};
  });
}

function contiene(e,p) {
  const local = girar(p.x-e.x-e.w/2,p.y-e.y-e.h/2,-angulo(e));
  return Math.abs(local.x)<=e.w/2 && Math.abs(local.y)<=e.h/2;
}

export function limitar(e,ancho=1080) {
  const c = Math.abs(Math.cos(angulo(e))), s = Math.abs(Math.sin(angulo(e)));
  const w = c*e.w+s*e.h, h = c*e.h+s*e.w;
  if (w>ancho+.01 || h>alto+.01) {
    if (!e.foto && e.giro) {
      e.giro = 0;
      return limitar(e,ancho);
    }
    const k = Math.min(ancho/w,alto/h);
    e.w *= k;
    e.h *= k;
    return limitar(e,ancho);
  }
  const dx = (w-e.w)/2, dy = (h-e.h)/2;
  e.x = acotar(e.x,dx,ancho-e.w-dx);
  e.y = acotar(e.y,dy,alto-e.h-dy);
}

// Escalar desde el marco inicial, nunca desde el resultado del movimiento anterior.
export function escalar(e,base,factor,origen,destino=origen,ancho=1080) {
  const min = e.foto ? 50/base.w : Math.max(140/base.w,18/base.tamano);
  const max = Math.min(ancho/base.w,alto/base.h,e.foto ? Infinity : 200/base.tamano);
  const k = acotar(factor,min,max);
  e.w = base.w*k;
  e.h = base.h*k;
  e.x = destino.x+(base.x-origen.x)*k;
  e.y = destino.y+(base.y-origen.y)*k;
  if (!e.foto) e.tamano = base.tamano*k;
  limitar(e,ancho);
}

export function arrastrar(canvas,obtener,actual,elegir,mover,editar,obtenerAncho=()=>1080,antesDeMover=()=>{}) {
  let ancho = obtenerAncho();
  const dedos = new Map();
  let gesto, toque, guardado;
  function punto(ev) {
    ancho = obtenerAncho();
    const r = canvas.getBoundingClientRect();
    return {x:(ev.clientX-r.left)*ancho/r.width,y:(ev.clientY-r.top)*alto/r.height};
  }
  function esquina(p,radio) {
    const e = actual();
    if (!e) return -1;
    // Dejar libre el centro incluso en una foto pequeña para poder moverla.
    radio = Math.min(radio,Math.min(e.w,e.h)*.36);
    const puntos = esquinas(e);
    let indice = -1;
    puntos.forEach((v,i)=>{
      const d = distancia(v,p);
      if (d<radio && (indice<0 || d<distancia(puntos[indice],p))) indice = i;
    });
    return indice;
  }
  canvas.onpointerdown = ev=>{
    if (ev.button !== 0 || dedos.size>=2 || !obtener().length) return;
    const p = punto(ev);
    if (dedos.size && (!gesto?.e || ev.pointerType!=='touch')) return;
    canvas.setPointerCapture(ev.pointerId);
    dedos.set(ev.pointerId,p);
    if (dedos.size === 2) {
      const [a,b] = dedos.values();
      const e = gesto.e;
      gesto = {e,base:{...e},origen:centro(a,b),distancia:Math.max(1,distancia(a,b)),movido:true};
      return;
    }
    guardado = false;
    const radio = (ev.pointerType==='mouse' ? 10 : 22)*ancho/canvas.clientWidth;
    const i = esquina(p,radio);
    const e = i<0 ? obtener().findLast(item=>contiene(item,p)) : actual();
    if (!e) {
      gesto = {scroll:scrollY,inicio:ev.clientY};
      return;
    }
    elegir(e);
    gesto = {e,base:{...e},p};
    if (i>=0) {
      const puntos = esquinas(e);
      gesto.fija = puntos[(i+2)%4];
      gesto.vertice = puntos[i];
    }
  };
  canvas.onpointermove = ev=>{
    const p = punto(ev);
    if (!dedos.has(ev.pointerId)) {
      if (!dedos.size && ev.pointerType==='mouse' && obtener().length) {
        const i = esquina(p,10*ancho/canvas.clientWidth);
        canvas.style.cursor = i<0 ? 'grab' : i%2 ? 'nesw-resize' : 'nwse-resize';
      }
      return;
    }
    dedos.set(ev.pointerId,p);
    const g = gesto;
    if (!g.e) return window.scrollTo(0,g.scroll+g.inicio-ev.clientY);
    if (dedos.size===1 && !g.movido && distancia(p,g.p)*canvas.clientWidth/ancho<3) return;
    if (!guardado) { antesDeMover(); guardado = true; }
    const {e,base,fija,vertice} = g;
    if (dedos.size===2) {
      const [a,b] = dedos.values();
      escalar(e,base,distancia(a,b)/g.distancia,g.origen,centro(a,b),ancho);
    } else {
      if (fija) {
        const dx = vertice.x-fija.x, dy = vertice.y-fija.y;
        const factor = 1+((p.x-g.p.x)*dx+(p.y-g.p.y)*dy)/(dx*dx+dy*dy);
        escalar(e,base,factor,fija,fija,ancho);
      } else {
        e.x = base.x+p.x-g.p.x;
        e.y = base.y+p.y-g.p.y;
        limitar(e,ancho);
      }
    }
    g.movido = true;
    mover();
  };
  function terminar(ev) {
    if (!dedos.delete(ev.pointerId)) return;
    const {e,movido} = gesto;
    if (dedos.size) {
      gesto = {e,p:dedos.values().next().value,base:{...e},movido:true};
      return;
    }
    gesto = null;
    if (ev.type==='pointerup' && e && !movido) {
      if (toque?.e===e && ev.timeStamp-toque.t<350 && distancia(toque.p,punto(ev))<80) {
        toque = null;
        editar(e);
      } else toque = {e,t:ev.timeStamp,p:punto(ev)};
    } else toque = null;
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = terminar;
}
