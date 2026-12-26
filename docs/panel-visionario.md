# Mi Panel Visionario

Se abre desde **Panel** (`#panel`) en la barra inferior. En Inicio, al guardar un deseo, también aparece «Mi Panel Visionario» justo debajo de «Tu carta de hoy». El módulo vive en `public/modulos/vision`. En la primera visita se puede elegir «Comenzar mi ritual de creación» o «Crear mi panel». Con un panel guardado se entra por «Revisar con Nieves» o «Editar». Si hay cambios pendientes, continuar o descartar primero el borrador.

## Recorrido y uso diario

El modo guiado comparte editor con el libre. `ritual.js` contiene las indicaciones y los mapas. `vista.js` gestiona el paso, el lienzo y el guardado.

1. Conecta con tu alma.
2. Define tu gran visión. Puedes traer el deseo de Inicio. El área y el nombre del panel son opcionales. Las emociones y la descripción de tu identidad se guardan en el panel sin modificar Inicio.
3. Elige tu plantilla. Hay tres opciones para empezar. «Mi gran visión» reúne distintas áreas de la vida, «Mi nueva identidad» organiza tener, ser y hacer, y «Un deseo, una realidad» se centra en un objetivo concreto. Los paneles y borradores que ya usan «Las nueve áreas de expansión» conservan esa guía hasta que elijas otra. Al elegir una, se abre directamente el mapa. Si hay respuestas, una pista recuerda cómo quieres sentirte o qué quieres representar. «Nieves te guía» permite consultar el deseo y la identidad. «Cambiar plantilla» vuelve al selector conservando las posiciones de las capas. El «+» de cada casilla libre abre el selector de fotos. La nueva capa usa un recorte centrado y reversible. Toca una foto para moverla, sustituirla o recortarla y pulsa «Listo» al terminar. «Recortar» y «Foto completa» recuperan el encuadre original. Las guías y sus botones quedan fuera del PNG. Puedes avanzar sin rellenar todas las zonas.
4. Decreta tu realidad. En «Tus palabras», toca el + de una frase para añadirla como texto editable. Solo las frases que incorpores al lienzo aparecerán en el PNG. Editarlas no cambia las respuestas originales. También puedes escribir una frase o seleccionar un decreto o un código disponible. Basta con una foto, un texto o un código para continuar.
5. Mi contrato con el Universo. La propuesta utiliza las respuestas disponibles o la declaración general si están vacías. Se puede personalizar u omitir. Al cambiar las respuestas se actualiza la sugerencia automática y se respetan los textos editados o sellados. Al sellarla se conservan el nombre, la declaración y la fecha con el panel. El contrato queda fuera del PNG y de los duplicados.
6. Activa tu visión. La vista previa permite contemplar, activar, guardar o volver al editor. Tanto aquí como en la galería, «Activar mi visión» recuerda las respuestas antes de empezar la práctica y el audio disponible. Sin respuestas, la práctica empieza directamente. «Contemplar» muestra únicamente el panel.

El modo libre abre directamente el editor. Ambos modos comparten el historial de las 30 últimas operaciones de edición durante la sesión. Cada gesto o ajuste continuo ocupa un solo paso. Los borradores actuales usan `versionRitual: 2` y distinguen la selección de plantilla del tablero dentro del tercer paso. Los anteriores, con siete pasos o sin `modo`, se abren en su etapa equivalente. Si todavía no hay una plantilla se muestran las cuatro opciones antes del tablero.

«Contemplar» muestra solo el panel y el control para cerrar. «Activar mi visión» permite recorrer Contempla, Experimenta, Encarna, Confía y Actúa con el panel a la vista. Funciona por escrito mientras se preparan las grabaciones. Las imágenes de portada son ejemplos de los estilos actuales y no se incorporan al panel.

## Datos y permisos

- El editor guarda un borrador local en IndexedDB por proyecto y perfil, separado de la versión guardada. Conserva el paso y las capas. «Continuar borrador» lo recupera en el mismo navegador. Borrar los datos del sitio borra también los borradores y paneles locales.
- «Guardar panel» conserva un proyecto editable. Sin sesión se guarda en el dispositivo. Con sesión se usa la ruta privada de R2 `MEDIA_PRIVADA/paneles/<persona>/<id>` y se comprueba la versión antes de escribir. Una versión en conflicto requiere revisar el panel guardado antes de descartar el borrador.
- El primer proyecto usa `principal` dentro de cada perfil. Los demás y las capas reciben UUID. Duplicar crea identificadores nuevos. Proyectos anteriores sin formato se abren en vertical.
- `functions/api/paneles.js` reutiliza la identidad de Access y `tienePremium` de `servidor/acceso.js`. Las administradoras y las personas con permiso vigente en `permisos_premium` tienen Premium. Si caduca, los proyectos adicionales se conservan en R2 hasta recuperar el acceso.
- La invitación utiliza la variable opcional de Pages `VISION_SUSCRIPCION_URL` con la URL HTTPS del flujo de suscripción oficial. Sin URL, se indica que estará disponible próximamente. Este módulo no cobra ni concede permisos.
- «＋ Fotos» abre directamente el selector de imágenes, con selección múltiple para añadir y simple para sustituir. La composición inicial aprovecha las proporciones de las fotos. Al mover una capa, los siguientes elementos buscan espacio sin desplazar los anteriores.
- La galería agrupa por ID la miniatura guardada y las acciones del borrador. El guardado local actualiza el proyecto y retira su borrador en una sola transacción. Los paneles adicionales de la antigua prueba local quedan intactos en IndexedDB bajo el prefijo `prueba:`, fuera de la galería gratuita.
- La versión gratuita conserva un panel vertical editable. Crear otro, elegir un formato de descarga o descargar requiere Premium. El servidor comprueba los permisos antes de cada exportación.

## Incorporar material aprobado

Editar los datos de `servidor/vision.js` y desplegar. Los catálogos empiezan vacíos. Los identificadores deben ser estables.

| Clave en audios | Pista | Duración prevista | Acceso |
| --- | --- | --- | --- |
| bienvenida | Bienvenida y conexión con la visión | 45 s | Gratis |
| deseo | Definición del deseo | 40 s | Gratis |
| imagenes | Selección de imágenes | 45 s | Gratis |
| composicion | Composición del panel | 60 s | Gratis |
| decretos | Decretos y códigos de manifestación | 40 s | Gratis |
| express | Activación express | 3–5 min | Gratis |
| profunda | Activación profunda | 22 min | Premium |

Publicar cada audio en la [biblioteca existente](contenido.md) y sustituir el valor nulo por su ID. La pista profunda debe publicarse con acceso Premium. El reproductor solicita la URL al pulsar y usa el permiso del catálogo. Las duraciones previstas se definen en `guia.js`.

- **Decretos**. Añadir a `decretos` objetos con `id`, `texto`, `acceso` y `etiquetas`. Esta última es una lista con uno o varios nombres exactos de las doce categorías de `guia.js`.
- **Códigos**. Subir los originales transparentes PNG o WebP a `MEDIA_PRIVADA/vision/`. Añadir a `codigos` objetos con `id`, `titulo`, `archivo` (nombre con extensión, sin el prefijo) y `acceso`.
- Ambos catálogos usan `gratis` o `premium`. El servidor filtra los recursos. Una capa ya incorporada se conserva dentro del proyecto editable.

## Exportación y pruebas

El selector Premium permite recolocar el diseño antes de exportar. Los PNG se generan desde el lienzo sin la selección. Los formatos son 1080 × 1920, 1920 × 1080 y A4 de 2480 × 3508 con densidad de 11 811 píxeles por metro (300 ppp). Se conserva la importación de fotos del editor, con conversión a WebP de hasta 2160 px en su lado mayor. La definición de impresión depende de la resolución de cada imagen. La descarga solicita autorización al servidor, aunque un lienzo visible en el navegador no impide capturas.

Ejecutar `node pruebas/paneles.mjs` y `node pruebas/composiciones.mjs` en la raíz con Node 24. Las pruebas usan claves efímeras y almacenamiento en memoria. Para verificar la interfaz, añadir varias fotos y reabrir el borrador antes de guardar, editar una foto recortada, cambiar de formato, duplicar y comprobar los tres PNG. Con las grabaciones publicadas, probar ambas activaciones en el móvil y confirmar que se puede pausar sin ocultar el panel.
