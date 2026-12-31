import { actividades } from './actividades.js';
import { abrirReproductor } from './reproductor.js';

export function duracion(segundos) {
  const total = Math.round(segundos || 0);
  if (!total) return '';
  return total < 60 ? total + ' s' : Math.floor(total / 60) + ' min ' + (total % 60) + ' s';
}

export function nodo(nombre, texto, clase) {
  const elemento = document.createElement(nombre);
  if (texto) elemento.textContent = texto;
  if (clase) elemento.className = clase;
  return elemento;
}

export function boton(texto, accion, clase = 'accion') {
  const elemento = nodo('button', texto, clase);
  elemento.type = 'button';
  elemento.addEventListener('click', accion);
  return elemento;
}

export function portada(src) {
  const imagen = nodo('img', '', 'portada-contenido');
  imagen.alt = '';
  imagen.src = src;
  return imagen;
}

export function vistaReto(destino, reto, { resolverAudio, indice=0 }) {
  destino.replaceChildren();
  const dia=reto.dias[0];
  const tarjeta=nodo('section','','panel-inicio');
  tarjeta.append(nodo('h3','Día '+(indice+1)+' · '+dia.titulo));
  for (const a of actividades(dia)) {
    if(a.titulo)tarjeta.append(nodo('strong',a.titulo));
    if(a.tipo!=='audio')tarjeta.append(nodo('p',a.texto,'texto-contenido'));
    else {
      const datos=resolverAudio(a.audio);
      if(datos)tarjeta.append(nodo('p',datos.titulo+' · '+duracion(datos.duracion)));
      if(datos?.reproducir)tarjeta.append(boton('Escuchar',()=>abrirReproductor({...datos,fuente:datos.reproducir})));
    }
  }
  destino.append(tarjeta);
}
