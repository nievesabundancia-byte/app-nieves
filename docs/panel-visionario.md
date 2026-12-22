# Mi Panel Visionario

Se abre en **Descubre → Llama a tu Gran Visión** (`#descubre`). El módulo vive en `public/modulos/vision`. En la primera visita se puede elegir «Comenzar mi ritual de creación» o «Crear mi panel». Con un panel guardado se entra por «Revisar con Nieves» o «Editar». Si hay cambios pendientes, continuar o descartar primero el borrador.

## Recorrido y uso diario

El modo guiado comparte editor con el libre. `ritual.js` contiene las indicaciones y los mapas. `vista.js` gestiona el paso, el lienzo y el guardado.

1. Conecta con tu alma.
2. Define tu gran visión. Puedes traer el deseo de Inicio. Las emociones y la descripción de tu identidad se guardan en el panel sin modificar Inicio.
3. Encuentra tus imágenes. Selecciona fotos propias o empieza con palabras.
4. Da forma a tu realidad. En «Nieves te guía» se puede alternar entre Mi gran visión, Mi nueva identidad, Un deseo, una realidad, Las nueve áreas de expansión y el lienzo libre. Puedes llegar sin fotos. El «+» de cada casilla libre abre el selector para una sola foto. La nueva capa usa un recorte centrado y reversible y conserva las posiciones del resto. Para recuperar el original, selecciona «Recortar» y «Foto completa». Al dejar libre una casilla reaparece el «+». Las guías y sus botones son elementos HTML independientes del dibujo y quedan fuera del PNG. «Estilo» reorganiza las capas y «Principal» cambia la foto destacada.
5. Decreta tu realidad. Añade textos o elige los recursos disponibles en Más herramientas.
6. Mi contrato con el Universo. La propuesta se puede personalizar u omitir. Al sellarla se conservan el nombre, la declaración y la fecha con el panel. El contrato queda fuera del PNG y de los duplicados.
7. Activa tu visión. La vista previa permite contemplar, activar, guardar o volver al editor.

El modo libre abre directamente el editor. Ambos modos comparten el historial de las 30 últimas operaciones de edición durante la sesión. Cada gesto o ajuste continuo ocupa un solo paso. Los borradores anteriores sin `modo` se abren en la etapa equivalente del recorrido guiado.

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
