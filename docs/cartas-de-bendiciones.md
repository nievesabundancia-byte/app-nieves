# Cartas de Bendiciones

## Experiencia

La pantalla baraja las 64 cartas una vez y las coloca en un abanico circular. En pantallas de hasta 767 píxeles de ancho o con puntero principal táctil, el abanico en reposo muestra tres cartas más separadas. Un toque lateral mueve una sola posición y solo el centro abre la carta. Las cartas se solapan y se inclinan 10 grados por posición. Cada carta sube y se endereza al acercarse al centro. Al alejarse baja y vuelve a formar parte del arco. Se puede deslizar en ambos sentidos, tocar una lateral para centrarla o usar las flechas de pantalla o del teclado. Retroceder recupera la misma carta.

`public/modulos/cartas/carrusel.js` mantiene nueve cartas en pantalla y en los márgenes. Cada elemento conserva la misma carta mientras sea visible. Las cartas invisibles quedan fuera de la zona de toque. La posición del abanico es continua incluso al pasar de la última carta a la primera. La elevación se suaviza al llegar al centro y al volver a la base del arco.

A partir de 8 píxeles de movimiento se descarta el clic asociado. Dentro del mazo, un gesto con un dedo mueve las cartas a partir de 8 píxeles de recorrido horizontal, aunque empiece en vertical. Así el abanico sigue el movimiento lateral sin esperar a que supere al vertical. Un arrastre solo vertical dentro del mazo deja las cartas quietas. El CSS reserva el zoom con dos dedos para el navegador. En iPhone, el manejador local de `touchmove` evita que un arrastre hacia abajo active la recarga. Fuera del mazo se puede desplazar la página con normalidad.

El navegador actualiza el abanico una vez por fotograma. Al soltar, la velocidad de los últimos 90 ms determina cuánto continúa el movimiento. En el móvil el recorrido limita el impulso para evitar que un roce lance el mazo. La distancia de un paso es como mínimo de 108 píxeles. Si se apoya un segundo dedo en el mazo mientras se arrastra, se anula la elección y el mazo se detiene en la posición más próxima. Al volver a tocarlo durante la frenada, el mazo parte de la posición visible y el toque se usa para frenar, sin gastar la elección.

Si se deja quieto el abanico, la carta central da dos saltitos suaves tras una pausa. Al tocarla o activarla con el teclado, las laterales se desvanecen en 270 ms y la elegida crece mientras gira durante 560 ms. Con movimiento reducido se omiten la inercia, los saltitos y el giro, y la carta se revela con un fundido breve.

La vista de lectura muestra la fecha local, la ilustración, el título y el mensaje. El botón de escucha usa la síntesis de voz en español del dispositivo cuando está disponible. El botón de compartir envía la dirección de la app o permite copiarla. La elección es privada.

## Elección diaria

`public/modulos/cartas/diario.js` construye la clave con el año, el mes y el día locales. En IndexedDB guarda una copia de la carta en una transacción de lectura y escritura. Dos pestañas que eligen a la vez obtienen la primera carta guardada para esa fecha. La vista bloquea los toques adicionales en cuanto empieza la elección y anuncia el resultado a las demás pestañas que admiten BroadcastChannel.

La vista calcula el intervalo hasta la siguiente medianoche con el calendario local, incluidos los cambios de hora. También comprueba la fecha al recobrar el foco, al volver a primer plano, al restaurar la página y antes de aceptar un toque. Si el navegador impide guardar la elección, aparece la opción de reintentar. Borrar los datos del sitio borra las elecciones.

## Las 64 cartas de Nieves

Cada anverso es una copia WebP de la ilustración original a 1000 píxeles de ancho. Las 64 copias ocupan unos 6 MB en total. El título está impreso en cada ilustración y también se incluye en el HTML para los lectores de pantalla y la voz. El mensaje aparece debajo al terminar el giro. La prueba utiliza el primer mensaje de cada geometría. Para «Regalo» se eligió la versión 1.

Las 64 cartas comparten el reverso de geometría dorada de Nieves. La copia de `REVERSO.png` en WebP conserva las dimensiones originales de 1024 × 1536 píxeles y pesa 94 KB. El abanico y el giro usan el mismo archivo. El reverso se guarda aparte del catálogo de anversos.

La vista traduce las elecciones del prototipo al recuperar la carta del día. «El alba» corresponde a «Iniciación», «La marea» a «Presencia» y «La semilla» a «Gratitud». Así se conserva la fecha sin permitir una segunda elección ni borrar datos del navegador.

## Añadir o sustituir cartas

1. Guarda la ilustración vertical con el título incorporado en `public/assets/cartas/`. Conserva los originales fuera de la carpeta pública.
2. Añade una entrada a `public/modulos/cartas/catalogo.json`. Usa un identificador estable y único, una ruta desde `public/` y las dimensiones reales en píxeles. La vista reserva ese espacio durante el giro para evitar saltos y recortes.
3. Escribe el título en texto para la lectura accesible y el mensaje completo sin numeración. Los números de referencia son internos y nunca se imprimen sobre la carta.
4. Si cambias el reverso, sustituye `public/assets/cartas/reverso.webp`. Al publicar cambios, incrementa el sufijo de `version` en `public/sw.js`. El servicio descarga el catálogo y las ilustraciones por lotes para usarlos sin conexión. Conserva los archivos de las cartas que se hayan podido elegir ese día.

Ejemplo de una entrada del catálogo

```json
{
  "id": "geo-01",
  "titulo": "Iniciación",
  "ilustracion": "assets/cartas/01.webp",
  "ancho": 1000,
  "alto": 1302,
  "mensaje": "Hoy me abro a la posibilidad de que mi vida sea mucho más extraordinaria de lo que jamás imaginé."
}
```

## Comprobar la experiencia

Para ensayar el giro varias veces, abre la vista previa con `?prueba=1`. El botón **Elegir otra carta** vuelve a la misma posición. **Barajar cartas** mezcla todo el catálogo. Esta vista se abre siempre con el mazo boca abajo y funciona en memoria, al margen de la elección diaria de IndexedDB.

- Desliza despacio una posición y vuelve. Comprueba que se recupera la misma carta central y que ninguna se abre. Prueba también un gesto corto, un desplazamiento vertical y un toque lateral.
- En el iPhone, empieza sobre la carta central, baja un poco el dedo y, sin levantarlo, desliza hacia la izquierda. Repite hacia la derecha y hacia arriba en diagonal. El título debe quedar fijo y el navegador debe conservar su barra sin mostrar los controles de recarga. Arrastra solo en vertical y comprueba que la carta sigue cerrada y en su sitio.
- En móvil, prueba los bordes izquierdo y derecho. Cada toque debe pasar una posición. Comprueba que un roce de 20 píxeles desde el reposo deja la misma carta y que con dos dedos no se abre ninguna.
- Da un impulso rápido. Comprueba que pasan varias cartas, que puedes frenar con un toque y que solo se confirma la elección al tocar la central una vez asentada.
- Encadena varios impulsos en el mismo sentido. Interrumpe el último mientras frena y arrastra en sentido contrario sin levantar el dedo. Comprueba que ninguna carta salta de posición. Repite con un recorrido en diagonal.
- Recorre 64 posiciones con la flecha derecha y regresa con la izquierda. Debes recuperar el mismo orden y volver al principio. Toca la carta central y comprueba su ilustración y mensaje.
- Recarga y vuelve a abrir la app. Debes recuperar la carta del día. Prueba tres pulsaciones seguidas y abre una segunda pestaña para comprobar que ambas muestran la primera elección.
- Con la zona Europe/Madrid, simula las 23:59 y cruza las 00:00 con la app abierta. Debes poder elegir de nuevo. Repite dejando la página en segundo plano y volviendo al día siguiente.
- Activa «Reducir movimiento». El carrusel debe seguir operativo sin saltitos y la ilustración debe aparecer sin giro.
- En localhost o HTTPS, espera a que se instale el servicio, desconecta la red y recarga. Deben seguir disponibles la elección guardada y el mazo para el día siguiente.
