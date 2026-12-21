import { nodo, boton } from '../contenido/vista-reto.js';

const completa = { x:0, y:0, w:1, h:1 };
const limitar = (n,min,max) => Math.min(max,Math.max(min,n));
const centro = (a,b) => ({x:(a.x+b.x)/2,y:(a.y+b.y)/2});

// Las coordenadas de la ventana y de la foto se expresan como fracciones
// del área de trabajo, que tiene la misma proporción que la foto original.
export function abrirRecorte(vista, elemento, foto, aplicar) {
  const dialogo = nodo('dialog','','v-recorte');
  dialogo.setAttribute('aria-label','Recortar fotografía');
  const titulo = nodo('h2','Recortar fotografía');
  const ayuda = nodo('p');
  const zona = nodo('div','','v-foto-recorte');
  zona.style.setProperty('--proporcion',foto.width/foto.height);
  const imagen = foto.cloneNode();
  imagen.alt = 'Fotografía original';
  imagen.draggable = false;
  const marco = nodo('div','','v-marco');
  for (const esquina of ['si','sd','ii','id']) {
    const control = nodo('i');
    control.dataset.esquina = esquina;
    marco.append(control);
  }
  zona.append(imagen,marco);

  let ventana, origen, gesto, sinEditar;
  const dedos = new Map();
  const modos = nodo('div','','v-modos');
  const moverMarco = boton('Mover marco',()=>modo(false),'');
  const moverFoto = boton('Mover foto',()=>modo(true),'');
  modos.append(moverMarco,moverFoto);
  function modo(fotoActiva) {
    zona.classList.toggle('v-mover-foto',fotoActiva);
    moverMarco.setAttribute('aria-pressed',String(!fotoActiva));
    moverFoto.setAttribute('aria-pressed',String(fotoActiva));
    ayuda.textContent = fotoActiva ? 'Arrastra la foto o pellizca para ajustar el zoom.'
      : 'Arrastra el marco o ajusta sus cuatro esquinas.';
  }
  const escala = nodo('label','Zoom');
  const zoom = nodo('input');
  zoom.type = 'range';
  zoom.min = 1;
  zoom.max = 5;
  zoom.step = .01;
  escala.append(zoom);

  function situar(n,rect) {
    n.style.left = rect.x*100+'%';
    n.style.top = rect.y*100+'%';
    n.style.width = rect.w*100+'%';
    n.style.height = rect.h*100+'%';
  }
  function pintar() {
    situar(imagen,origen);
    situar(marco,ventana);
    zoom.value = origen.w;
  }
  function restablecer(r) {
    const recorte = r || completa;
    sinEditar = recorte;
    // Ampliar encuadres pequeños para poder volver a tocar sus esquinas.
    const z = limitar(.72/Math.max(recorte.w,recorte.h),1,5);
    const x = limitar(.5-(recorte.x+recorte.w/2)*z,1-z,0);
    const y = limitar(.5-(recorte.y+recorte.h/2)*z,1-z,0);
    origen = {x,y,w:z,h:z};
    ventana = {x:x+recorte.x*z,y:y+recorte.y*z,w:recorte.w*z,h:recorte.h*z};
    modo(false);
    pintar();
  }
  // La fotografía siempre debe cubrir la ventana, incluso al alejarla.
  function colocarFoto(base,valor,desde,hasta) {
    sinEditar = null;
    const z = limitar(valor,1,5);
    const x = hasta.x+(base.x-desde.x)*z/base.w;
    const y = hasta.y+(base.y-desde.y)*z/base.w;
    origen = { w:z,h:z,
      x:limitar(x,ventana.x+ventana.w-z,ventana.x),
      y:limitar(y,ventana.y+ventana.h-z,ventana.y) };
    pintar();
  }
  zoom.oninput = ()=>{
    const c = {x:ventana.x+ventana.w/2,y:ventana.y+ventana.h/2};
    colocarFoto(origen,zoom.valueAsNumber,c,c);
    modo(true);
  };

  function punto(ev) {
    const r = zona.getBoundingClientRect();
    return {x:(ev.clientX-r.left)/r.width,y:(ev.clientY-r.top)/r.height};
  }
  function distancia(a,b) {
    return Math.hypot((a.x-b.x)*zona.clientWidth,(a.y-b.y)*zona.clientHeight);
  }
  zona.onpointerdown = ev=>{
    if (ev.button !== 0 || dedos.size>=2) return;
    const p = punto(ev);
    dedos.set(ev.pointerId,p);
    zona.setPointerCapture(ev.pointerId);
    if (dedos.size===2) {
      const [a,b] = dedos.values();
      gesto = {p:centro(a,b),foto:{...origen},distancia:Math.max(1,distancia(a,b))};
      modo(true);
    } else {
      gesto = {p,base:{...ventana},foto:{...origen},esquina:ev.target.dataset.esquina,
        moverFoto:zona.classList.contains('v-mover-foto')};
    }
  };
  zona.onpointermove = ev=>{
    if (!dedos.has(ev.pointerId)) return;
    const p = punto(ev);
    dedos.set(ev.pointerId,p);
    const g = gesto;
    if (dedos.size===2) {
      const [a,b] = dedos.values();
      return colocarFoto(g.foto,g.foto.w*distancia(a,b)/g.distancia,g.p,centro(a,b));
    }
    if (!g.esquina && g.moverFoto) return colocarFoto(g.foto,g.foto.w,g.p,p);
    sinEditar = null;
    const dx = p.x-g.p.x, dy = p.y-g.p.y;
    const iz = Math.max(0,origen.x), sup = Math.max(0,origen.y);
    const der = Math.min(1,origen.x+origen.w), inf = Math.min(1,origen.y+origen.h);
    const {x,y,w,h} = g.base;
    if (!g.esquina) {
      ventana.x = limitar(x+dx,iz,der-w);
      ventana.y = limitar(y+dy,sup,inf-h);
    } else {
      const minW = Math.min(w,44/zona.clientWidth);
      const minH = Math.min(h,44/zona.clientHeight);
      const izquierda = g.esquina[1]==='i', arriba = g.esquina[0]==='s';
      ventana.x = izquierda ? limitar(x+dx,iz,x+w-minW) : x;
      ventana.y = arriba ? limitar(y+dy,sup,y+h-minH) : y;
      ventana.w = izquierda ? x+w-ventana.x : limitar(w+dx,minW,der-x);
      ventana.h = arriba ? y+h-ventana.y : limitar(h+dy,minH,inf-y);
    }
    pintar();
  };
  function terminar(ev) {
    if (!dedos.delete(ev.pointerId)) return;
    gesto = dedos.size ? {p:dedos.values().next().value,foto:{...origen},moverFoto:true} : null;
  }
  zona.onpointerup = zona.onlostpointercapture = zona.onpointercancel = terminar;

  const restaurar = nodo('div','','v-restaurar');
  if (elemento.recorteAnterior) {
    restaurar.append(boton('Encuadre anterior',()=>restablecer(elemento.recorteAnterior),''));
  }
  restaurar.append(boton('Foto completa',()=>restablecer(completa),''));
  const acciones = nodo('div','','v-fin-recorte');
  acciones.append(boton('Cancelar',()=>dialogo.close(),''),boton('Aplicar recorte',()=>{
    const r = sinEditar || {
      x:(ventana.x-origen.x)/origen.w, y:(ventana.y-origen.y)/origen.h,
      w:ventana.w/origen.w, h:ventana.h/origen.h
    };
    dialogo.close();
    aplicar(r.w>=.999999 && r.h>=.999999 ? null : r);
  }));
  dialogo.append(titulo,modos,ayuda,zona,escala,restaurar,acciones);
  restablecer(elemento.recorte === undefined ? {x:.08,y:.08,w:.84,h:.84} : elemento.recorte);
  vista.append(dialogo);
  dialogo.onclose = ()=>dialogo.remove();
  dialogo.showModal();
}
