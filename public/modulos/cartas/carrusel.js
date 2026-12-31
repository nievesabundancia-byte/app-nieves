// Cada entero es una carta. La posición sigue siendo continua al pasar de la última a la primera.
export function crearCarrusel(mazo, elegir, pocoMovimiento) {
  let cartas = [], posicion = 0, destino = 0, gesto, fotograma, central;
  let descartarClic = false;
  const compacto = matchMedia('(max-width: 767px), (pointer: coarse)');
  const lugares = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  const botones = lugares.map(() => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'carta';
    boton.tabIndex = -1;
    boton.setAttribute('aria-hidden', 'true');
    mazo.append(boton);
    return boton;
  });

  function bloqueado() {
    return mazo.hidden || mazo.classList.contains('pausado');
  }

  function circular(i) {
    return ((i % cartas.length) + cartas.length) % cartas.length;
  }

  // El mismo nodo acompaña a su carta durante todo el arco. Solo se recicla fuera de vista.
  function botonEn(indice) {
    const n = botones.length;
    return botones[((indice % n) + n) % n];
  }

  function colocar(valor) {
    posicion = valor;
    const movil = compacto.matches;
    const indice = Math.round(valor);
    for (const lugar of lugares) {
      const boton = botonEn(indice + lugar);
      if (boton.dataset.lugar !== String(lugar)) {
        boton.dataset.lugar = lugar;
        boton.style.zIndex = lugar + 4;
        boton.hidden = Math.abs(lugar) > Math.floor(cartas.length / 2);
      }
      const id = cartas[circular(indice + lugar)].id;
      if (boton.dataset.carta !== id) boton.dataset.carta = id;
      const paso = indice + lugar - valor;
      const distancia = Math.abs(paso);
      const angulo = paso * 10;
      const radianes = angulo * Math.PI / 180;
      // El avance horizontal sigue al dedo. La subida se suaviza en la cima y en la base.
      const t = Math.max(0, 1 - distancia);
      const altura = .72 * t * t * (3 - 2 * t);
      const x = (movil ? 4.65 : 3.57) * Math.sin(radianes);
      const y = 3.76 - 3.57 * Math.cos(radianes) - altura;
      boton.style.transform = `translate(${100 * x}%, calc(var(--ancho) * ${y})) rotate(${angulo}deg)`;
      // En el móvil solo quedan el centro y las dos vecinas. La siguiente entra al deslizar.
      const opacidad = Math.max(0, Math.min(1, (movil ? 2 : 3.4) - distancia));
      boton.style.opacity = opacidad;
      boton.style.pointerEvents = opacidad > 0 ? 'auto' : 'none';
    }
  }

  function centrar(indice) {
    cancelAnimationFrame(fotograma);
    fotograma = null;
    destino = indice;
    colocar(indice);
    const enfocar = mazo.contains(document.activeElement);
    if (central) {
      central.classList.remove('central');
      central.tabIndex = -1;
      central.setAttribute('aria-hidden', 'true');
      central.removeAttribute('aria-label');
    }
    central = botonEn(indice);
    central.classList.add('central');
    central.tabIndex = 0;
    central.removeAttribute('aria-hidden');
    const numero = circular(indice);
    central.setAttribute('aria-label', 'Abrir carta central, ' + (numero + 1) + ' de ' + cartas.length);
    if (enfocar) central.focus({ preventScroll: true });
    const imagen = new Image();
    imagen.src = cartas[numero].ilustracion;
    mazo.classList.remove('moviendo');
  }

  function iniciarMovimiento() {
    if (mazo.classList.contains('moviendo')) return;
    // Si el dedo alcanza la carta durante un saltito, devuélvela suavemente a su eje.
    const salto = getComputedStyle(central).translate;
    mazo.classList.add('moviendo');
    if (!pocoMovimiento.matches && salto !== 'none' && salto !== '0px') {
      central.animate([{ translate: salto }, { translate: '0px' }], { duration: 120, easing: 'ease-out' });
    }
  }

  function deslizar(hasta, velocidad = 0) {
    cancelAnimationFrame(fotograma);
    destino = hasta;
    const desde = posicion;
    const recorrido = hasta - desde;
    if (pocoMovimiento.matches || Math.abs(recorrido) < .001) return centrar(hasta);
    iniciarMovimiento();
    const inicio = performance.now();
    const duracion = Math.min(650, 155 + 180 * Math.abs(recorrido));
    // Interpolación cúbica con la velocidad de salida del gesto y velocidad final cero.
    const pendiente = Math.max(0, Math.min(3, velocidad * duracion / recorrido));
    function avanzar(ahora) {
      const t = Math.max(0, (ahora - inicio) / duracion);
      if (t >= 1) return centrar(hasta);
      const tramo = t * t * (3 - 2 * t) + pendiente * t * (1 - t) ** 2;
      colocar(desde + recorrido * tramo);
      fotograma = requestAnimationFrame(avanzar);
    }
    fotograma = requestAnimationFrame(avanzar);
  }

  function pasar(paso) {
    if (bloqueado() || gesto || cartas.length < 2) return;
    const base = Math.sign(destino - posicion) === Math.sign(paso) ? destino : Math.round(posicion);
    deslizar(base + paso);
  }

  compacto.addEventListener('change', () => {
    if (cartas.length) colocar(posicion);
  });

  mazo.addEventListener('click', evento => {
    if ((evento.detail && descartarClic) || bloqueado() || gesto || fotograma) return;
    const boton = evento.target.closest('.carta');
    if (!boton || boton.style.pointerEvents === 'none') return;
    if (boton === central) elegir(boton, cartas[circular(posicion)]);
    else {
      const lugar = Number(boton.dataset.lugar);
      pasar(compacto.matches ? Math.sign(lugar) : lugar);
    }
  });

  mazo.addEventListener('pointerdown', evento => {
    if (gesto && evento.pointerId !== gesto.id) {
      gesto.multiple = true;
      descartarClic = true;
      return;
    }
    if (bloqueado() || !evento.isPrimary || evento.button !== 0 || gesto) return;
    // Al interrumpir la inercia se toma exactamente la posición que se ve en pantalla.
    descartarClic = Boolean(fotograma);
    cancelAnimationFrame(fotograma);
    fotograma = null;
    gesto = {
      id: evento.pointerId, x: evento.clientX, y: evento.clientY, inicio: posicion,
      ancho: compacto.matches ? Math.max(108, central.offsetWidth * .81) : central.offsetWidth * .62,
      objetivo: posicion, horizontal: false, multiple: false,
      muestras: [{ x: evento.clientX, tiempo: evento.timeStamp }]
    };
    evento.target.setPointerCapture(evento.pointerId);
  });

  // En iOS, evita que tirar del mazo hacia abajo inicie la recarga de la página.
  mazo.addEventListener('touchmove', evento => {
    if (evento.cancelable && evento.touches.length === 1 && !bloqueado()) {
      evento.preventDefault();
    }
  }, { passive: false });

  // Agrupa eventos táctiles en una sola actualización por fotograma.
  function seguir(ahora) {
    const dt = Math.min(32, Math.max(1, ahora - gesto.ultimoFotograma));
    gesto.ultimoFotograma = ahora;
    const diferencia = gesto.objetivo - posicion;
    if (pocoMovimiento.matches || Math.abs(diferencia) < .001) {
      colocar(gesto.objetivo);
      fotograma = null;
      return;
    }
    colocar(posicion + diferencia * (1 - Math.exp(-dt / 17)));
    fotograma = requestAnimationFrame(seguir);
  }

  function arrastrar(evento) {
    if (evento.pointerId !== gesto?.id || gesto.multiple) return;
    const dx = gesto.x - evento.clientX;
    const dy = gesto.y - evento.clientY;
    if (!gesto.horizontal) {
      if (Math.hypot(dx, dy) < 8) return;
      descartarClic = true;
      // Si empieza en vertical, sigue el eje horizontal en cuanto se desplace lo suficiente.
      if (cartas.length < 2 || Math.abs(dx) < 8) return;
      gesto.horizontal = true;
      iniciarMovimiento();
    }
    gesto.objetivo = gesto.inicio + dx / gesto.ancho;
    const muestras = gesto.muestras;
    muestras.push({ x: evento.clientX, tiempo: evento.timeStamp });
    while (muestras.length > 1 && evento.timeStamp - muestras[0].tiempo > 90) muestras.shift();
    if (!fotograma) {
      gesto.ultimoFotograma = performance.now() - 8;
      fotograma = requestAnimationFrame(seguir);
    }
  }

  mazo.addEventListener('pointermove', arrastrar);
  mazo.addEventListener('pointerup', evento => {
    if (evento.pointerId !== gesto?.id) return;
    arrastrar(evento);
    const { objetivo, inicio, muestras, ancho, horizontal, multiple } = gesto;
    gesto = null;
    if (!descartarClic) return;
    if (multiple) return deslizar(Math.round(posicion));
    const recorrido = objetivo - inicio;
    const primera = muestras[0];
    const tiempo = Math.max(35, evento.timeStamp - primera.tiempo);
    const velocidad = (primera.x - evento.clientX) / tiempo / ancho;
    // Un roce rápido no debe lanzar el abanico. Aumenta la inercia según el recorrido.
    const limite = compacto.matches
      ? Math.min(2.2, Math.max(0, (Math.abs(recorrido) - .55) * 2))
      : Math.abs(recorrido) > .22 ? 2.2 : 0;
    const impulso = horizontal && !pocoMovimiento.matches
      ? Math.max(-limite, Math.min(limite, velocidad * 145)) : 0;
    let final = Math.round(objetivo + impulso);
    // Un desplazamiento corto pero deliberado también pasa una carta.
    if (Number.isInteger(inicio) && final === inicio && Math.abs(recorrido) >= .32 &&
        Math.sign(impulso) !== -Math.sign(recorrido)) final += Math.sign(recorrido);
    deslizar(final, impulso / 145);
  });

  function cancelar(evento) {
    if (evento.pointerId !== gesto?.id) return;
    descartarClic = true;
    const inicio = gesto.inicio;
    gesto = null;
    deslizar(Math.round(Math.abs(inicio - posicion) < 1 ? inicio : posicion));
  }
  mazo.addEventListener('pointercancel', cancelar);
  mazo.addEventListener('lostpointercapture', cancelar);
  mazo.addEventListener('keydown', evento => {
    if (!['ArrowLeft', 'ArrowRight'].includes(evento.key)) return;
    evento.preventDefault();
    pasar(evento.key === 'ArrowRight' ? 1 : -1);
    central.focus({ preventScroll: true });
  });

  return {
    repartir(baraja) {
      cartas = baraja;
      gesto = null;
      centrar(0);
    },
    pasar,
    enfocar: () => central.focus({ preventScroll: true })
  };
}
