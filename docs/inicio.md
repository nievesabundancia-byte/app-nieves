# Inicio

La ruta `#inicio` abre la elección de área y la escritura como dos pasos. El primer guardado presenta el deseo junto a la acción «Empieza tu camino». El acceso a Cartas está disponible antes y después de guardar. La ruta raíz mantiene Cartas como entrada durante el desarrollo.

La vista `?prueba=1#inicio` empieza en la bienvenida cada vez que se carga. El deseo y el avance de prueba se conservan en memoria al cambiar de sección y se descartan al recargar.

## Datos guardados

`public/modulos/inicio/datos.js` exporta `leerDeseo()` para que el diario y el panel visionario puedan consultar el mismo registro. Devuelve `{ area, texto, actualizado }` o `undefined`. La actualización de IndexedDB agrega un almacén para Inicio y conserva las cartas guardadas en `bendiciones`.

El recorrido guarda en un registro separado el número de días completados. Cambiar de área o editar el deseo conserva ese avance. Los diez días se completan al ritmo de la usuaria y el botón de retomar abre el primer día pendiente.

## Contenido

Inicio usa Outfit con los pesos compartidos de `estilo.css`. El bloque de práctica admite `tituloPractica`, `duracion` y una `foto` de Nieves. Los tiempos de las prácticas escritas son orientativos.

Añade audios a `meditaciones` con `titulo`, `duracion` y `audio`. La sección solo se muestra si hay entradas con audio. La práctica y las meditaciones usan el mismo reproductor.

`public/modulos/inicio/contenido.js` contiene las diez áreas, las prácticas escritas iniciales y la práctica general. Cada área acepta `decreto`, `audio` y `entrenamientos`. Los entrenamientos se añaden como una lista de elementos con `titulo` y `url`. Para añadir un audio preparado, guarda el archivo en `public/assets/` e indica su ruta desde `public/` en el catálogo. Las prácticas escritas, los audios y los decretos se pueden actualizar por separado. Agrega el audio a la caché del servicio si debe escucharse sin conexión.

Los días están en orden de avance y cada uno señala el paso de ALMAS al que pertenece. El mismo paso admite varios días. Los ejercicios iniciales sirven para probar el recorrido mientras se prepara el contenido definitivo.
