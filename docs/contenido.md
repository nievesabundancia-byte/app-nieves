# Panel Contenido

La entrada es `/contenido/` en el mismo sitio HTTPS que sirve la app. El panel usa Cloudflare Access, Pages Functions, D1 y R2 Standard. El código y los archivos subidos se mantienen por separado.

## Activación en Cloudflare

1. Crea una base D1, aplica `migrations/0001_contenido.sql` y conecta la base al proyecto de Pages con el binding `CONTENIDO_DB`.
2. Crea dos buckets R2 de clase Standard. Conecta el privado como `MEDIA_PRIVADA` y el de publicaciones como `MEDIA_PUBLICA`. Mantén desactivados el acceso de desarrollo y los dominios públicos del bucket privado.
3. En el bucket público, conecta `audios.nievesgarciaporcel.com` como dominio personalizado desde R2. Configura una regla de caché en ese host para las rutas `/audio/*` y `/portada/*`. Los nombres de objetos se generan una sola vez y cada respuesta lleva una vida de caché. Añade `MEDIA_BASE_URL=https://audios.nievesgarciaporcel.com/` en el proyecto de Pages.
4. En Zero Trust, crea una aplicación de Access que cubra `/contenido`, `/contenido/*`, `/api/contenido/admin` y `/api/contenido/admin/*` bajo el dominio de la app. Usa una política Allow para la cuenta de administradora. Configura `ACCESS_ISSUER` con el dominio HTTPS del equipo de Access y `ADMIN_AUD` con el identificador de esa aplicación. Configura Access para que un fallo de la protección no deje abierto el panel. Las Functions comprueban además la firma, el emisor, la audiencia y la validez del token.
5. Crea `MEDIA_SECRET` como secreto del servidor de al menos 32 caracteres aleatorios. Para oyentes Premium, configura la audiencia `PREMIUM_AUD` de la aplicación de Access que autentica a miembros y la tabla `permisos_premium` con el identificador `sub` verificado y un vencimiento UTC en ISO 8601. La emisión del enlace exige identidad y permiso vigente. La app aún carece de cuentas de suscripción y de una integración que conceda ese permiso automáticamente. Hasta que se conecte, la reproducción Premium para miembros permanece cerrada.
6. Redeploy en Pages con `public` como salida y `functions` en la raíz del proyecto. Configura los bindings tanto en producción como en la vista previa que deba usar Contenido. Usa recursos separados para probar antes de publicar material definitivo.

Documentación de Cloudflare sobre [bindings de Pages](https://developers.cloudflare.com/pages/functions/bindings/), [dominios R2 y caché](https://developers.cloudflare.com/r2/buckets/public-buckets/) y [validación de Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/).

## Uso y publicación

- Añade un audio, comprueba la duración con el reproductor y guarda. Los límites actuales son 75 MiB para audio y 12 MiB para portada. Si una subida falla, vuelve a guardar con los mismos archivos seleccionados. El progreso aparece durante la subida y el reintento reutiliza el identificador del archivo.
- Los audios y retos se guardan en D1 como borradores aunque falten campos. R2 guarda los originales en el bucket privado. Publicar un audio gratuito copia el archivo a una clave pública nueva. Publicar contenido Premium copia la portada y conserva el audio en privado. Los enlaces Premium duran al menos diez minutos, con una vigencia que tiene en cuenta la duración del audio y un tope de dos horas.
- Crea los días del reto, añade texto y ejercicio, y elige audios de la biblioteca. Publica primero los audios que quieras vincular. Un reto gratuito puede enlazar a un audio Premium, cuyo botón comprueba el permiso al pulsarlo.
- La vista previa y Retos comparten el mismo componente de portada y días. Puedes duplicar un reto publicado o un borrador. La copia empieza como borrador, reaprovecha los archivos y queda disponible para cambios. Los registros publicados son versiones cerradas. Para rehacer un reto publicado, trabaja sobre una copia.
- El catálogo público solo devuelve contenido publicado. Las meditaciones gratuitas publicadas se ofrecen en Inicio y se pueden recomendar por área. Descubre y ALMAS pueden reutilizar los mismos identificadores del catálogo. La lógica de progreso de ALMAS sigue usando sus propios datos.

## Prueba y transición desde Bunny

Hace falta el listado de referencias que usa la app y acceso de lectura a un audio real de Bunny. La primera prueba debe usar el mismo fichero en los dos orígenes, sin recodificarlo. Verifica tamaño y SHA-256 antes de actualizar la referencia. Mide con la etiqueta de audio actual desde la pulsación hasta el evento `playing`, y desde el cambio de posición hasta `seeked`. Comprueba pausa y reanudación. Repite con caché fría y caliente y, si es posible, en un móvil con datos. Verifica también HTTP 206 para una petición de rango. Apunta el dispositivo, la conexión y los tiempos de ambos orígenes.

Después de comprobar el primer archivo, registra el resto con su título, modalidad de acceso, duración y portada. Actualiza únicamente las referencias de esta app y conserva los originales de Bunny. Una referencia de prueba solo se promueve a pública tras validar el archivo y sus metadatos.

Prueba funcional sugerida en la vista previa de Pages con sus bindings conectados. Publica una meditación de prueba, crea un reto de tres días y reutiliza el audio en dos. Guarda y reabre desde otro navegador con la misma identidad. Previsualiza cada día, publica y comprueba la aparición en Retos. Duplica y confirma que la copia solo aparece en el panel. Comprueba también un audio Premium con y sin permiso.

## Transcripciones sincronizadas

Para un audio gratuito publicado, busca su `id` en `/api/contenido/catalogo`. Crea
`public/assets/transcripciones/<id>.json` con los fragmentos en orden, sin solapes.
Usa segundos desde el principio de la grabación. El inicio se incluye y el final
se excluye. Se permiten pausas entre fragmentos.

```json
[
  { "inicio": 0.5, "fin": 3.2, "texto": "Primer fragmento." },
  { "inicio": 4, "fin": 8.75, "texto": "Segundo fragmento." }
]
```

Añade el identificador entre comillas al conjunto `disponibles` en
`public/modulos/contenido/transcripcion.js` y aumenta `revision` en `public/sw.js`.
Publica ambos cambios junto con el JSON. Comprueba el inicio, varios saltos y el
final con la grabación correcta. Si sustituyes el audio, revisa los tiempos.
El panel no requiere cambios. Al retirar un audio retira también su JSON y su ID.

Esta carpeta es pública. Nunca incluyas borradores ni textos Premium. Para esos
textos se necesitará una ruta protegida que compruebe el acceso en cada solicitud.
El reproductor solo solicita archivos registrados y muestra el botón tras validar
el contenido. La función `indiceActivo` también sirve para futuros subtítulos
que muestren únicamente el fragmento en curso.
