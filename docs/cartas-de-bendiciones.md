# Cartas de Bendiciones

## Experiencia

La pantalla reparte hasta tres cartas de un catálogo barajado. Cada botón queda asociado a su carta antes de que la usuaria lo toque. El mazo se abre en abanico. Las cartas se elevan 15 píxeles en cuatro segundos y vuelven suavemente a su posición inicial. Se puede barajar antes de elegir. El movimiento se detiene al elegir o al dar foco con el teclado. La animación parte de la posición del reverso elegido y gira en el centro. Con movimiento reducido, el mazo permanece quieto y la carta aparece mediante un fundido breve.

La vista de lectura muestra la fecha local, la ilustración, el título y el mensaje. El botón de escucha usa la síntesis de voz en español del dispositivo cuando está disponible. El botón de compartir envía la dirección de la app o permite copiarla. La elección es privada.

## Elección diaria

`public/modulos/cartas/diario.js` construye la clave con el año, el mes y el día locales. En IndexedDB guarda una copia de la carta en una transacción de lectura y escritura. Dos pestañas que eligen a la vez obtienen la primera carta guardada para esa fecha. La vista bloquea los toques adicionales en cuanto empieza la elección y anuncia el resultado a las demás pestañas que admiten BroadcastChannel.

La vista calcula el intervalo hasta la siguiente medianoche con el calendario local, incluidos los cambios de hora. También comprueba la fecha al recobrar el foco, al volver a primer plano, al restaurar la página y antes de aceptar un toque. Si el navegador impide guardar la elección, aparece la opción de reintentar. Borrar los datos del sitio borra las elecciones.

## Las 64 cartas de Nieves

Cada anverso es una copia WebP de la ilustración original a 1000 píxeles de ancho. Las 64 copias ocupan unos 6 MB en total. El título está impreso en cada ilustración y también se incluye en el HTML para los lectores de pantalla y la voz. El mensaje aparece debajo al terminar el giro. La prueba utiliza el primer mensaje de cada geometría. Para «Regalo» se eligió la versión 1. El reverso común de loto turquesa y dorado sigue siendo provisional.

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

Para ensayar el giro varias veces, abre la vista previa con `?prueba=1`. El botón **Elegir otra carta** vuelve al mismo reparto. **Barajar cartas** vuelve a repartir tres cartas del catálogo completo. Esta vista se abre siempre con el mazo boca abajo y funciona en memoria, al margen de la elección diaria de IndexedDB.

- En una sesión nueva, toca uno de los reversos. Comprueba el título y el mensaje al girar. Repite en sesiones independientes para probar las tres posiciones.
- Recarga y vuelve a abrir la app. Debes recuperar la carta del día. Prueba tres pulsaciones seguidas y abre una segunda pestaña para comprobar que ambas muestran la primera elección.
- Con la zona Europe/Madrid, simula las 23:59 y cruza las 00:00 con la app abierta. Debes poder elegir de nuevo. Repite dejando la página en segundo plano y volviendo al día siguiente.
- Activa «Reducir movimiento». Los tres botones deben seguir operativos y la ilustración debe aparecer sin giro.
- En localhost o HTTPS, espera a que se instale el servicio, desconecta la red y recarga. Deben seguir disponibles la elección guardada y el mazo para el día siguiente.
