# Cartas de Bendiciones

## Experiencia

La pantalla reparte hasta tres cartas de un catálogo barajado. Cada botón queda asociado a su carta antes de que la usuaria lo toque. El mazo se abre en abanico. Las cartas se elevan 15 píxeles en cuatro segundos y vuelven suavemente a su posición inicial. Se puede barajar antes de elegir. El movimiento se detiene al elegir o al dar foco con el teclado. La animación parte de la posición del reverso elegido y gira en el centro. Con movimiento reducido, el mazo permanece quieto y la carta aparece mediante un fundido breve.

La vista de lectura muestra la fecha local, la ilustración, el título y el mensaje. El botón de escucha usa la síntesis de voz en español del dispositivo cuando está disponible. El botón de compartir envía la dirección de la app o permite copiarla. La elección es privada.

## Elección diaria

`public/modulos/cartas/diario.js` construye la clave con el año, el mes y el día locales. En IndexedDB guarda una copia de la carta en una transacción de lectura y escritura. Dos pestañas que eligen a la vez obtienen la primera carta guardada para esa fecha. La vista bloquea los toques adicionales en cuanto empieza la elección y anuncia el resultado a las demás pestañas que admiten BroadcastChannel.

La vista calcula el intervalo hasta la siguiente medianoche con el calendario local, incluidos los cambios de hora. También comprueba la fecha al recobrar el foco, al volver a primer plano, al restaurar la página y antes de aceptar un toque. Si el navegador impide guardar la elección, aparece la opción de reintentar. Borrar los datos del sitio borra las elecciones.

## Añadir o sustituir cartas

1. Guarda la ilustración en `public/assets/cartas/`. Para las imágenes de muestra usamos WebP horizontal de 640 × 370. La vista mantiene la proporción de las imágenes.
2. Añade una entrada a `public/modulos/cartas/catalogo.json`. Usa un identificador estable y único. La ruta de la ilustración se escribe desde `public/`.
3. Puedes añadir el campo opcional `referenciaLibro` para el número del libro. La interfaz solo muestra la ilustración, el título y el mensaje. El catálogo completo admitirá las 42 entradas.
4. Si cambias el reverso, sustituye `public/assets/cartas/reverso.webp`. Si actualizas recursos ya publicados, incrementa el sufijo de `version` en `public/sw.js` para que se instale una nueva caché. Al activarse la nueva versión se recargan las pestañas de la versión anterior y se recupera la elección de IndexedDB. El servicio obtiene la lista de ilustraciones directamente del catálogo. Conserva los archivos de ilustraciones ya asignadas mientras haya usuarias que puedan consultarlas ese día.

Ejemplo de una entrada:

```json
{
  "id": "prueba-alba",
  "titulo": "El alba",
  "ilustracion": "assets/cartas/alba.webp",
  "mensaje": "Deja que el día empiece poco a poco. Hoy basta con dar ese primer paso que llevas tiempo imaginando."
}
```

## Material provisional

«El alba», «La marea» y «La semilla» son cartas de prueba. Sus títulos, paisajes y mensajes se crearon para validar la experiencia. También es provisional el reverso de loto en turquesa y dorado. Para el mazo definitivo faltan las 42 ilustraciones con sus títulos y mensajes aprobados, y el reverso común.

## Comprobar la experiencia

Para ensayar el giro varias veces, abre la vista previa con `?prueba=1`. El botón **Elegir otra carta** vuelve al mismo reparto. **Barajar cartas** cambia el orden. Esta vista se abre siempre con el mazo boca abajo y funciona en memoria, al margen de la elección diaria de IndexedDB.

- En una sesión nueva, toca uno de los reversos. Comprueba el título y el mensaje al girar. Repite en sesiones independientes para probar las tres posiciones.
- Recarga y vuelve a abrir la app. Debes recuperar la carta del día. Prueba tres pulsaciones seguidas y abre una segunda pestaña para comprobar que ambas muestran la primera elección.
- Con la zona Europe/Madrid, simula las 23:59 y cruza las 00:00 con la app abierta. Debes poder elegir de nuevo. Repite dejando la página en segundo plano y volviendo al día siguiente.
- Activa «Reducir movimiento». Los tres botones deben seguir operativos y la ilustración debe aparecer sin giro.
- En localhost o HTTPS, espera a que se instale el servicio, desconecta la red y recarga. Deben seguir disponibles la elección guardada y el mazo para el día siguiente.
