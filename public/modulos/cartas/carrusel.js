// La posición es continua durante el gesto. Cada entero corresponde a una carta.
export function crearCarrusel(mazo, elegir, pocoMovimiento) {
  let cartas = [], posicion = 0, destino = 0, gesto, fotograma;
  let descartarClic = false;
  const lugares = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  const botones = lugares.map(lugar => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'carta';
    boton.tabIndex = lugar === 0 ? 0 : -1;
    if (lugar !== 0) boton.setAttribute('aria-hidden', 'true');
    boton.addEventListener('click', evento => {
      // Un arrastre puede terminar en un clic sintético.
      if ((evento.detail && descartarClic) || bloqueado() || gesto || fotograma) return;
      if (lugar === 0) elegir(boton, cartas[circular(posicion)]);
      else pasar(lugar);
    });
    mazo.append(boton);
    return boton;
  });
  const central = botones[lugares.indexOf(0)];
  central.classList.add('central');

  function bloqueado() {
    return mazo.hidden || mazo.classList.contains('pausado');
  }

  function circular(i) {
    return ((i % cartas.length) + cartas.length) % cartas.length;
  }

  // Los centros recorren un arco de radio 3,57 veces el ancho de una carta.
  // Al cruzar la vertical del abanico, cada carta se eleva en su propio eje.
  function colocar(valor) {
    posicion = valor;
    const indice = Math.round(valor);
    botones.forEach((boton, i) => {
      const paso = lugares[i] + indice - valor;
      const distancia = Math.abs(paso);
      const angulo = paso * 10;
      const radianes = angulo * Math.PI / 180;
      const radio = 3.57 + .72 * Math.max(0, 1 - distancia);
      const x = radio * Math.sin(radianes);
      const y = 3.76 - radio * Math.cos(radianes);
      boton.style.transform = 'translate(' + 100 * x + '%, ' + 69 * y + '%) rotate(' + angulo + 'deg)';
      boton.style.opacity = Math.max(0, Math.min(1, 3.4 - distancia));
      boton.dataset.carta = cartas[circular(indice + lugares[i])].id;
    });
  }

  function centrar(indice) {
    cancelAnimationFrame(fotograma);
    fotograma = null;
    destino = circular(indice);
    colocar(destino);
    central.setAttribute('aria-label', 'Abrir carta central, ' + (destino + 1) + ' de ' + cartas.length);
    const imagen = new Image();
    imagen.src = cartas[destino].ilustracion;
    mazo.classList.remove('moviendo');
  }

  function deslizar(hasta) {
    cancelAnimationFrame(fotograma);
    destino = hasta;
    if (pocoMovimiento.matches || hasta === posicion) return centrar(hasta);
    mazo.classList.add('moviendo');
    const desde = posicion;
    const inicio = performance.now();
    const duracion = Math.min(740, 210 + 145 * Math.abs(hasta - desde));
    function avanzar(ahora) {
      const t = Math.min(1, Math.max(0, (ahora - inicio) / duracion));
      if (t === 1) return centrar(hasta);
      colocar(hasta + (desde - hasta) * (1 - t) ** 3);
      fotograma = requestAnimationFrame(avanzar);
    }
    fotograma = requestAnimationFrame(avanzar);
  }

  function pasar(paso) {
    if (!bloqueado() && !gesto && cartas.length > 1) deslizar(destino + paso);
  }

  mazo.addEventListener('pointerdown', evento => {
    if (bloqueado() || !evento.isPrimary || evento.button !== 0 || gesto) return;
    // Un toque durante la inercia frena el mazo sin consumir la elección.
    descartarClic = Boolean(fotograma) && Math.abs(destino - posicion) > .12;
    if (fotograma) {
      cancelAnimationFrame(fotograma);
      fotograma = null;
      if (!descartarClic) centrar(destino);
    }
    gesto = { id: evento.pointerId, x: evento.clientX, y: evento.clientY,
      inicio: posicion, ancho: central.offsetWidth * .64,
      tiempo: evento.timeStamp, ultimoX: evento.clientX, velocidad: 0 };
    evento.target.setPointerCapture(evento.pointerId);
  });

  function arrastrar(evento) {
    if (evento.pointerId !== gesto?.id) return;
    const dx = gesto.x - evento.clientX;
    const dy = gesto.y - evento.clientY;
    if (Math.hypot(dx, dy) < 8 && !descartarClic) return;
    descartarClic = true;
    if (cartas.length < 2 || Math.abs(dy) > Math.abs(dx)) return;
    mazo.classList.add('moviendo');
    const tiempo = evento.timeStamp - gesto.tiempo;
    if (tiempo > 0 && evento.clientX !== gesto.ultimoX) {
      const velocidad = (gesto.ultimoX - evento.clientX) / tiempo;
      gesto.velocidad = .6 * velocidad + .4 * gesto.velocidad;
      gesto.tiempo = evento.timeStamp;
      gesto.ultimoX = evento.clientX;
    }
    colocar(gesto.inicio + dx / gesto.ancho);
  }

  mazo.addEventListener('pointermove', arrastrar);
  mazo.addEventListener('pointerup', evento => {
    if (evento.pointerId !== gesto?.id) return;
    arrastrar(evento);
    const { tiempo, velocidad, ancho, inicio } = gesto;
    gesto = null;
    if (!descartarClic) return;
    // Un impulso rápido recorre varias cartas. Si el dedo se detiene, se queda la más próxima.
    const impulso = evento.timeStamp - tiempo < 85 && Math.abs(posicion - inicio) > .22
      && !pocoMovimiento.matches ? velocidad * 180 / ancho : 0;
    deslizar(Math.round(posicion + Math.max(-3, Math.min(3, impulso))));
  });

  function cancelar(evento) {
    if (evento.pointerId !== gesto?.id) return;
    descartarClic = true;
    const inicio = gesto.inicio;
    gesto = null;
    deslizar(Math.round(inicio));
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
      botones.forEach((b, i) => { b.hidden = Math.abs(lugares[i]) > Math.floor(cartas.length / 2); });
      centrar(0);
    },
    pasar,
    enfocar: () => central.focus({ preventScroll: true })
  };
}
