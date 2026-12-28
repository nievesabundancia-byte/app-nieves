import { nodo } from '../modulos/contenido/vista-reto.js';

const formatos = {vertical:[1000,1500],horizontal:[1600,960],diaria:[1200,900]};
export function encuadres(form,r,url) {
  const contenedor=form.querySelector('#encuadres');
  contenedor.replaceChildren();
  const base=form.elements.portada;
  const vistas=[];
  const pendientes=new Map();
  let original;
  function cargar(file,clave){
    if(!file && !clave) return null;
    const imagen=new Image();
    imagen.src=file?URL.createObjectURL(file):url(clave);
    if(file) imagen.addEventListener('load',()=>URL.revokeObjectURL(imagen.src),{once:true});
    return imagen;
  }
  for(const [tipo,[w,h]] of Object.entries(formatos)){
    const caja=nodo('details');
    const canvas=nodo('canvas');
    const extra=nodo('input');
    extra.type='file';extra.accept=base.accept;
    const etiqueta=nodo('label','Otra imagen para este formato');
    etiqueta.append(extra);
    let imagen;
    function rango(nombre,min,max,value){
      const label=nodo('label',nombre);
      const input=nodo('input');
      Object.assign(input,{type:'range',min,max,value});
      input.oninput=()=>dibujar(true);
      label.append(input);
      caja.append(label);
      return input;
    }
    caja.append(nodo('summary',tipo==='vertical'?'Catálogo · 2:3':tipo==='horizontal'?'Destacado · 5:3':'Días · 4:3'),canvas,etiqueta);
    const zoom=rango('Zoom',100,300,100);
    const x=rango('Horizontal',0,100,50), y=rango('Vertical',0,100,50);
    contenedor.append(caja);
    function dibujar(cambio){
      if(!imagen?.naturalWidth)return;
      const ancho=imagen.naturalWidth, alto=imagen.naturalHeight;
      const escala=Math.max(w/ancho,h/alto)*zoom.value/100;
      const a=w/escala,b=h/escala;
      canvas.width=Math.round(Math.min(w,a))||1;
      canvas.height=Math.round(Math.min(h,b))||1;
      canvas.getContext('2d').drawImage(imagen,(ancho-a)*x.value/100,(alto-b)*y.value/100,a,b,0,0,canvas.width,canvas.height);
      if(cambio) pendientes.set(tipo,{canvas});
    }
    async function preparar(cambio){
      const file=extra.files[0];
      const actual=imagen=file?cargar(file):!cambio && r[tipo]?cargar(null,r[tipo]):original;
      if(!actual)return;
      if(cambio)pendientes.set(tipo,null);
      try {
        await actual.decode();
        if(imagen===actual)dibujar(cambio);
      } catch {
        if(imagen===actual) form.querySelector('#portada-estado').textContent='No se pudo leer la imagen. Prueba otra fotografía.';
      }
    }
    extra.onchange=()=>preparar(true);
    vistas.push(preparar);
  }
  base.onchange=()=>{
    original=cargar(base.files[0],r.portada);
    if(!original)pendientes.clear();
    for(const fn of vistas)fn(true);
  };
  original=cargar(null,r.portada);
  for(const fn of vistas)fn(false);
  return async()=>{
    const resultado={};
    for(const [tipo,pendiente] of pendientes){
      if(!pendiente) throw Error('Espera a que se carguen las tres imágenes o revisa la portada.');
      if(!pendiente.files){
        const blob=await new Promise(resolve=>pendiente.canvas.toBlob(resolve,'image/webp',.86));
        if(!blob)throw Error('No se pudo preparar la portada.');
        pendiente.files=[new File([blob],tipo+'.webp',{type:blob.type})];
      }
      resultado[tipo]=pendiente;
    }
    return resultado;
  };
}
