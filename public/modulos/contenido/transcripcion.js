// Solo audios públicos con un JSON publicado en assets/transcripciones/<id>.json.
const disponibles = new Set(['a079a59f-471c-4977-92aa-a767b987ffbd']);

function validos(fragmentos) {
  return Array.isArray(fragmentos) && fragmentos.length > 0 &&
    fragmentos.every(({ inicio, fin, texto }, i) =>
      Number.isFinite(inicio) && Number.isFinite(fin) && inicio >= 0 && fin > inicio &&
      (!i || inicio >= fragmentos[i - 1].fin) && typeof texto === 'string' && texto.trim());
}

// Compartible con una futura vista de subtítulos. Los silencios no tienen texto activo.
export function indiceActivo(fragmentos, tiempo) {
  let izq = 0, der = fragmentos.length;
  while (izq < der) {
    const medio = Math.floor((izq + der) / 2);
    if (fragmentos[medio].inicio <= tiempo) izq = medio + 1;
    else der = medio;
  }
  return izq && tiempo < fragmentos[izq - 1].fin ? izq - 1 : -1;
}

export function crearTranscripcion(dialogo, audio) {
  const boton = dialogo.querySelector('.ver-transcripcion');
  const lista = dialogo.querySelector('#transcripcion');
  const seguir = dialogo.querySelector('.seguir-audio');
  let fragmentos = [];
  let activo = -1;
  let peticion;

  function centrar() {
    const linea = lista.children[activo];
    if (!linea || !seguir.hidden) return;
    lista.scrollTop = linea.offsetTop - (lista.clientHeight - linea.offsetHeight) / 2;
  }

  function sincronizar() {
    if (lista.hidden) return;
    const indice = indiceActivo(fragmentos, audio.currentTime);
    if (indice === activo) return;
    lista.children[activo]?.removeAttribute('aria-current');
    activo = indice;
    lista.children[activo]?.setAttribute('aria-current', 'true');
    centrar();
  }

  function desplegar(abierta) {
    lista.hidden = !abierta;
    seguir.hidden = true;
    boton.textContent = abierta ? 'Cerrar transcripción' : 'Ver transcripción';
    boton.setAttribute('aria-expanded', String(abierta));
    dialogo.classList.toggle('leyendo', abierta);
    dialogo.scrollTop = 0;
    if (abierta) {
      lista.scrollTop = 0;
      sincronizar();
      centrar();
    }
  }

  boton.addEventListener('click', () => desplegar(lista.hidden));
  for (const evento of ['wheel', 'touchmove', 'pointerdown', 'keydown']) {
    lista.addEventListener(evento, () => { seguir.hidden = false; }, { passive: true });
  }
  seguir.addEventListener('click', () => {
    seguir.hidden = true;
    centrar();
    lista.focus({ preventScroll: true });
  });
  for (const evento of ['timeupdate', 'seeking', 'seeked', 'ended']) {
    audio.addEventListener(evento, sincronizar);
  }

  async function cargar(id) {
    peticion?.abort();
    desplegar(false);
    boton.hidden = true;
    lista.replaceChildren();
    fragmentos = [];
    activo = -1;
    if (!disponibles.has(id)) return;
    peticion = new AbortController();
    const { signal } = peticion;
    try {
      const ruta = new URL('../../assets/transcripciones/' + encodeURIComponent(id) + '.json', import.meta.url);
      const respuesta = await fetch(ruta, { signal, priority: 'low' });
      if (!respuesta.ok) return;
      const datos = await respuesta.json();
      if (signal.aborted || !validos(datos)) return;
      fragmentos = datos;
      lista.replaceChildren(...datos.map(({ texto }) => {
        const p = document.createElement('p');
        p.textContent = texto;
        return p;
      }));
      boton.hidden = false;
    } catch {
      // Un recurso opcional ausente o inválido nunca interrumpe el audio.
    }
  };

  return { cargar, sincronizar };
}
