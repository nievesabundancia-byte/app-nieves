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

export function boton(texto, accion) {
  const elemento = nodo('button', texto, 'accion');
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

export function vistaReto(destino, reto, { resolverAudio, imagen }) {
  destino.replaceChildren();
  const cabecera = nodo('header', '', 'panel-inicio');
  if (imagen) cabecera.append(portada(imagen));
  cabecera.append(nodo('h2', reto.titulo || 'Reto sin título'), nodo('p', `${reto.dias.length} días`),
    nodo('p', reto.descripcion, 'texto-contenido'));
  destino.append(cabecera);
  for (const [indice, dia] of reto.dias.entries()) {
    const tarjeta = nodo('section', '', 'panel-inicio');
    tarjeta.append(nodo('h3', `Día ${indice + 1} · ${dia.titulo || 'Sin título'}`), nodo('p', dia.texto, 'texto-contenido'));
    if (dia.ejercicio) tarjeta.append(nodo('h4', 'Ejercicio'), nodo('p', dia.ejercicio, 'texto-contenido'));
    if (dia.audio) {
      const datos = resolverAudio(dia.audio);
      if (datos) tarjeta.append(nodo('p', [datos.titulo, duracion(datos.duracion)].filter(Boolean).join(' · ')));
      const aviso = nodo('p');
      aviso.setAttribute('role', 'status');
      const control = boton('Escuchar', async () => {
        control.disabled = true;
        aviso.textContent = '';
        try {
          const src = await datos.reproducir();
          const audio = nodo('audio');
          audio.controls = true;
          audio.preload = 'metadata';
          audio.src = src;
          for (const otro of document.querySelectorAll('audio')) otro.pause();
          control.replaceWith(audio);
          audio.play().catch(() => { aviso.textContent = 'Pulsa reproducir en el control de audio.'; });
        } catch (causa) {
          control.disabled = false;
          aviso.textContent = causa.message;
        }
      });
      if (datos?.reproducir) tarjeta.append(control, aviso);
    }
    destino.append(tarjeta);
  }
}
