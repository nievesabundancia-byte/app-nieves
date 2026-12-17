# Inicio

La ruta `#inicio` permite elegir un área, guardar un deseo y retomar el recorrido de diez días. El acceso a Cartas está disponible antes y después de guardar. La ruta raíz mantiene Cartas como entrada durante el desarrollo.

La vista `?prueba=1#inicio` empieza en la bienvenida cada vez que se carga. El deseo y el avance de prueba se conservan en memoria al cambiar de sección y se descartan al recargar.

## Datos guardados

`public/modulos/inicio/datos.js` exporta `leerDeseo()` para que el diario y el panel visionario puedan consultar el mismo registro. Devuelve `{ area, texto, actualizado }` o `undefined`. La actualización de IndexedDB agrega un almacén para Inicio y conserva las cartas guardadas en `bendiciones`.

El recorrido guarda en un registro separado el número de días completados. Cambiar de área o editar el deseo conserva ese avance. Los diez días se completan al ritmo de la usuaria y el botón de retomar abre el primer día pendiente.

## Contenido

`public/modulos/inicio/contenido.js` contiene las cuatro áreas y las prácticas escritas iniciales. Cada área acepta `decreto` y `audio`. Para añadir un audio preparado, guarda el archivo en `public/assets/` e indica su ruta desde `public/` en el catálogo. Las prácticas escritas, los audios y los decretos se pueden actualizar por separado. Agrega el audio a la caché del servicio si debe escucharse sin conexión.

Los días están en orden de avance y cada uno señala el paso de ALMAS al que pertenece. El mismo paso admite varios días. Los ejercicios iniciales sirven para probar el recorrido mientras se prepara el contenido definitivo.
