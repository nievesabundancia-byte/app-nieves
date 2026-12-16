// Cada posición del recorrido conserva su carta hasta volver a barajar.
export function crearCarrusel(mazo, elegir, pocoMovimiento) {
  let cartas = [], indice = 0, gesto, fotograma, destino = 0;
  let descartarClic = false;
  const posiciones = [-2, -1, 0, 1, 2];
  const botones = posiciones.map(posicion => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'carta';
    boton.tabIndex = posicion === 0 ? 0 : -1;
    if (posicion !== 0) boton.setAttribute('aria-hidden', 'true');
    boton.addEventListener('click', evento => {
      // Algunos navegadores envían un clic después de soltar un arrastre.
      if ((evento.detail && descartarClic) || bloqueado() || gesto || fotograma) return;
      if (posicion === 0) elegir(boton, cartas[indice]);
      else pasar(Math.sign(posicion));
    });
    mazo.append(boton);
    return boton;
  });
  const central = botones[2];
  central.classList.add('central');

  function bloqueado() {
    return mazo.hidden || mazo.classList.contains('pausado');
  }

  function circular(i) {
    return (i + cartas.length * 2) % cartas.length;
  }

  // Desplazamiento en unidades de carta, también mientras sigue al dedo.
  function colocar(avance) {
    botones.forEach((boton, i) => {
      const x = posiciones[i] - avance;
      const distancia = Math.min(1, Math.abs(x));
      boton.style.transform = 'translate(' + x * 105 + '%, ' + distancia * 3 +
        '%) scale(' + (1 - distancia * .12) + ') rotate(' + Math.sign(x) * distancia * 4 + 'deg)';
      boton.style.opacity = Math.max(0, 1 - distancia * .22 - Math.max(0, Math.abs(x) - 1));
    });
  }

  function centrar(paso) {
    cancelAnimationFrame(fotograma);
    fotograma = null;
    indice = circular(indice + paso);
    botones.forEach((boton, i) => {
      const posicion = posiciones[i];
      boton.hidden = cartas.length === 1 && posicion !== 0;
      boton.dataset.carta = cartas[circular(indice + posicion)].id;
    });
    central.setAttribute('aria-label', 'Abrir carta central, ' + (indice + 1) + ' de ' + cartas.length);
    const imagen = new Image();
    imagen.src = cartas[indice].ilustracion;
    colocar(0);
    mazo.classList.remove('moviendo');
  }

  function pasar(paso, desde = 0) {
    if (bloqueado() || gesto || cartas.length < 2) return;
    if (fotograma) centrar(destino);
    destino = paso;
    if (pocoMovimiento.matches || desde === paso) return centrar(paso);
    mazo.classList.add('moviendo');
    const inicio = performance.now();
    const duracion = 150 + 150 * Math.abs(paso - desde);
    function avanzar(ahora) {
      const t = Math.min(1, Math.max(0, (ahora - inicio) / duracion));
      if (t === 1) return centrar(paso);
      colocar(paso + (desde - paso) * (1 - t) ** 3);
      fotograma = requestAnimationFrame(avanzar);
    }
    fotograma = requestAnimationFrame(avanzar);
  }

  mazo.addEventListener('pointerdown', evento => {
    if (bloqueado() || !evento.isPrimary || evento.button !== 0 || gesto) return;
    descartarClic = false;
    if (fotograma) centrar(destino);
    gesto = { id: evento.pointerId, x: evento.clientX, y: evento.clientY,
      ancho: central.offsetWidth * 1.05, avance: 0 };
    // Al encadenar dos gestos, captura en la posición que acaba de asentarse.
    const objetivo = document.elementFromPoint(evento.clientX, evento.clientY);
    (mazo.contains(objetivo) ? objetivo : mazo).setPointerCapture(evento.pointerId);
  });

  function arrastrar(evento) {
    if (evento.pointerId !== gesto?.id) return;
    const dx = gesto.x - evento.clientX;
    const dy = gesto.y - evento.clientY;
    if (Math.hypot(dx, dy) < 8 && !descartarClic) return;
    descartarClic = true;
    if (cartas.length < 2 || Math.abs(dy) > Math.abs(dx)) return;
    mazo.classList.add('moviendo');
    gesto.avance = Math.max(-1, Math.min(1, dx / gesto.ancho));
    colocar(gesto.avance);
  }

  mazo.addEventListener('pointermove', arrastrar);
  mazo.addEventListener('pointerup', evento => {
    if (evento.pointerId !== gesto?.id) return;
    arrastrar(evento);
    const { avance } = gesto;
    gesto = null;
    if (descartarClic) pasar(Math.abs(avance) >= .16 ? Math.sign(avance) : 0, avance);
  });

  function cancelar(evento) {
    if (evento.pointerId !== gesto?.id) return;
    descartarClic = true;
    gesto = null;
    centrar(0);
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
      indice = 0;
      centrar(0);
    },
    pasar,
    enfocar: () => central.focus({ preventScroll: true })
  };
}
