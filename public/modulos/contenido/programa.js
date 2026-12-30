import { nodo, boton } from './vista-reto.js';

export { actividades } from './actividades.js';
export function fotos(r, formato, d) {
  const img = nodo('img');
  img.alt = '';
  img.loading = 'lazy';
  img.src = d?.imagen || r[formato] || r.portada;
  img.className = 'r-foto '+(r.escena || '');
  return img;
}
export function portadaReto(r, formato, accion) {
  const caja = accion ? boton('',accion,'r-portada') : nodo('div','','r-portada');
  caja.classList.add('r-'+formato);
  caja.append(fotos(r,formato));
  return caja;
}
function selectorDias(r,p,i,cambiar) {
  const dias=nodo('div','','r-dias');
  dias.setAttribute('role','group');
  dias.setAttribute('aria-label','Días del reto');
  dias.style.setProperty('--columnas',Math.min(7,(r.dias || r.avance).length));
  (r.dias || r.avance).forEach((dia,j)=>{
    const hecho=p.hechos.includes(j);
    const b=boton('',()=>cambiar(j),hecho?'hecho':'pendiente');
    b.append(nodo('small',hecho?'✓':'Día'),nodo('b',j+1));
    b.setAttribute('aria-label','Día '+(j+1)+(hecho?' completado':''));
    b.setAttribute('aria-pressed',String(j===i));
    b.disabled=!!r.progresivo && !hecho && j>r.dias.findIndex((_,k)=>!p.hechos.includes(k));
    dias.append(b);
  });
  return dias;
}

export function ficha(r,{seleccionar,inicial=0}={}) {
  const caja=nodo('article','','r-ficha');
  const foto=portadaReto(r,'horizontal');
  const lista=nodo('ol','','r-programa');
  for(const [i,t] of (r.avance || []).entries()) {
    const li=nodo('li');
    const num=nodo('span','Día');
    num.append(nodo('b',i+1));
    li.append(num,nodo('p',t));
    lista.append(li);
  }
  caja.append(foto,nodo('small','RETO DE '+r.duracionDias+' DÍAS'+(r.acceso==='premium'?' · PREMIUM':'')),
    nodo('h2',r.titulo),nodo('strong',r.subtitulo||''),nodo('p',r.descripcion,'texto-contenido'),
    nodo('div','','r-acciones'),nodo('h3','Lo que vas a experimentar'),lista);
  if (seleccionar && r.avance?.length) {
    const resumen=nodo('p','','r-resumen');
    resumen.setAttribute('aria-live','polite');
    const dias=selectorDias({avance:r.avance},{hechos:[]},0,mostrar);
    function mostrar(i) {
      seleccionar(i);
      for (const [j,b] of [...dias.children].entries()) b.setAttribute('aria-pressed',String(i===j));
      resumen.textContent=r.avance[i];
    }
    mostrar(r.avance[inicial]!==undefined ? inicial : 0);
    const previo=nodo('section','','r-previo');
    previo.append(nodo('h3','Plan por días'),dias,resumen);
    caja.querySelector('h2').after(previo);
  }
  return caja;
}
export function calendario(r,p,i,cambiar,abrir) {
  const caja=nodo('section','','r-activo');
  const dias=selectorDias(r,p,i,cambiar);
  const total=r.dias.length;
  const n=p.hechos.length;
  const barra=nodo('progress');
  barra.max=total;
  barra.value=n;
  barra.setAttribute('aria-label','Progreso del reto');
  caja.append(nodo('h2',r.titulo),nodo('small',n+' de '+total+' días completados · '+Math.round(n/total*100)+' %'),barra,dias);
  const d=r.dias[i];
  const tarjeta=nodo('div','','r-portada r-diaria');
  tarjeta.append(fotos(r,'diaria',d),nodo('strong','Día '+(i+1)+' · '+d.titulo),nodo('span',d.resumen?.startsWith(d.titulo+'. ')?d.resumen.slice(d.titulo.length+2):d.resumen||''),
    boton(p.hechos.includes(i)?'Repasar día':'Ver plan del día',abrir));
  caja.append(tarjeta);
  return caja;
}
