# Entorno de pruebas de Manifiesta con Nieves

- [Pruebas](https://staging.manifiesta-con-nieves-prueba.pages.dev/) sigue la rama `staging` en GitHub. Cada envío inicia el despliegue de vista previa en Pages y, en paralelo, las comprobaciones de GitHub Actions. Un fallo en Actions no detiene la vista previa.
- [Web actual](https://manifiesta-con-nieves-prueba.pages.dev/) sigue `feature/cartas-de-bendiciones`. Un envío directo a esa rama puede publicarse inmediatamente. La rama `main` no es el destino de publicación.
- La rama pública contiene el código y una huella SHA-256. La clave aleatoria de 24 bytes en base64url se entrega por separado. Nunca incluirla en commits, incidencias, URLs, capturas ni registros.

## Probar

Abre el enlace de pruebas, pega la clave y pulsa «Entrar». El navegador conserva el acceso durante siete días. Para salir antes, borra la cookie de pruebas de ese sitio o usa una ventana privada y ciérrala al terminar. Para revocar el acceso compartido, genera otra clave aleatoria, sustituye la huella en `functions/_middleware.js` y vuelve a desplegar staging.

Usa datos ficticios y contraseñas exclusivas de pruebas. El acceso al entorno y la sesión personal son distintos. Los perfiles autenticados usan la base D1 `nieves-cuentas-staging` vinculada como `CUENTAS_STAGING` y el bucket R2 privado `nieves-personal-staging` vinculado como `PERSONAL_STAGING`. Ambos se configuran solo en Vista previa. El esquema está en `staging/cuentas.sql`. El diario y el panel se guardan en R2 con control de versión. Las preferencias de avisos, el deseo, las cartas y ALMAS usan D1. La sesión dura siete días y se revoca en Perfil → Ajustes → Cerrar sesión. Los datos de invitada siguen en el navegador y no se importan.

Los recursos de vista previa se comparten entre ramas de Pages. Mantener el despliegue limitado a código de confianza. La aplicación solo habilita la API de cuentas en el dominio de staging tras validar la clave del entorno. El catálogo de pruebas y su editor usan recursos independientes. El servicio sin conexión sigue desactivado. El repositorio es público. No almacenar claves, datos personales ni archivos privados en él.

Antes de admitir datos reales, comprobar el envío de correo de extremo a extremo y completar una revisión de seguridad. Las credenciales derivadas en el navegador también son secretas. No registrar cuerpos ni cabeceras de autenticación. Para ejecutar las pruebas de aislamiento usar Node 24 y `node pruebas/cuentas.mjs`.

## Publicar una mejora aprobada

1. Trabajar en staging. Mantener los cambios de la aplicación en commits separados de la configuración de pruebas.
2. Revisar la ejecución de «Comprobar la app» para el commit exacto y probar la vista previa en móvil. Anotar el SHA aprobado por José y el SHA de la web actual.
3. Tras la aprobación, crear una rama de entrega desde la versión vigente de `feature/cartas-de-bendiciones`. Aplicar solo los commits aprobados de la app con `git cherry-pick`. Dejar en staging el middleware de pruebas, sus rutas globales y sus comprobaciones específicas. Evitar fusionar toda la rama staging.
4. Revisar el diff y ejecutar las comprobaciones de la app en la rama de entrega. Verificar la revisión de `public/sw.js` si hay cambios en archivos almacenados sin conexión. Abrir una solicitud de cambios hacia `feature/cartas-de-bendiciones`. La publicación requiere una fusión manual. Este procedimiento no bloquea técnicamente los envíos directos.
5. Después de la fusión, comprobar el enlace habitual y la versión servida. Si hay una regresión, preparar una reversión del cambio de entrega en GitHub y verificarla antes de publicarla. Conservar el historial.

## Cuentas personales en pruebas

La clave general protege el entorno. En Perfil, el primer acceso confirmado crea la cuenta y los siguientes recuperan sus datos. Los botones de Apple y Google se habilitan cuando hay configuración, lo que por sí solo no garantiza que las credenciales funcionen. Las cuentas antiguas conservan el acceso por contraseña y la recuperación anterior. Las altas con contraseña se han cerrado en la web de pruebas.

En Cloudflare Pages → manifiesta-con-nieves-prueba → Settings → Variables and Secrets → Preview, configurar solo los métodos que se vayan a probar. Usar proyectos de prueba y guardar claves privadas y secretos cifrados. No incluirlos en Git, mensajes o capturas. Limitar los despliegues de vista previa a ramas de confianza antes de añadir credenciales.

- [Google](https://developers.google.com/identity/openid-connect/reference) requiere un cliente OAuth web, GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET. Registrar exactamente `https://staging.manifiesta-con-nieves-prueba.pages.dev/auth/google` como URL de retorno.
- [Apple](https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web) requiere un Services ID asociado a una app habilitada, APPLE_SERVICES_ID, APPLE_TEAM_ID, APPLE_KEY_ID y APPLE_PRIVATE_KEY (contenido de la clave .p8). Registrar el dominio de staging y `https://staging.manifiesta-con-nieves-prueba.pages.dev/auth/apple` como URL de retorno.
- [Resend](https://resend.com/docs/dashboard/api-keys/permissions) requiere RESEND_STAGING_KEY restringida a envío y REMITENTE_STAGING en un dominio verificado. El enlace caduca en diez minutos, funciona una vez y se abre en el navegador que lo pidió. Mientras no haya configuración de correo se ofrece una cuenta ficticia nueva sin posibilidad de recuperar la sesión tras salir. Eliminarla al terminar la prueba.

Volver a desplegar staging después de configurar. Probar cada método con una cuenta autorizada, guardar un deseo y comprobarlo desde otro navegador. Para el segundo navegador solicitar allí su propio enlace. Apple y Google se identifican por proveedor e identificador estable. No se fusionan por coincidencia de correo. Si ya hay cuenta, usar el método de origen. Se conserva el acceso por enlace para cuentas antiguas con correo confirmado.

Para cuentas sin contraseña, eliminar la cuenta o cerrar las demás sesiones requiere haber entrado en los últimos diez minutos, salvo en la cuenta de ejemplo. Para cuentas antiguas con contraseña se aplican las opciones siguientes.

En Perfil → Ajustes → Privacidad y seguridad se puede generar una clave de recuperación de un solo uso, cambiar la contraseña, cerrar todas las sesiones o borrar la cuenta. Guarda la clave fuera de la aplicación. La recuperación y el cambio de contraseña anulan las sesiones y la clave anterior. Las operaciones sensibles piden la contraseña actual. Una sesión revocada no puede hacer nuevas lecturas ni escrituras. La pantalla se actualiza al volver a la app o en la siguiente comprobación con conexión.

Para direcciones reales, configura RESEND_STAGING_KEY como secreto y REMITENTE_STAGING como remitente verificado de Resend solo en Vista previa de Pages. Vuelve a desplegar staging. La tabla codigos_correo se crea al solicitar el primer código. El código caduca en diez minutos. La recuperación por correo solo está disponible para cuentas creadas con verificación. Si no está configurado el correo, usa la clave de recuperación. No guardes los códigos, mensajes, claves ni cookies en el repositorio ni en registros.

Las favoritas y el punto de reproducción de los audios publicados se guardan por identificador en D1 sin almacenar enlaces de escucha. El reproductor guarda al pausar, saltar, cerrar, ocultar la página o avanzar unos quince segundos. Reabrir una sección o recargar permite leer los datos del otro dispositivo. Se rechazan escrituras con una versión antigua.

Ejecuta npm ci --prefix pruebas --ignore-scripts y node pruebas/cuentas.mjs con Node 24. Los correos de esta prueba se interceptan en memoria.

## Comprobación por usuaria

Para cuentas antiguas, mientras el envío de códigos esté desactivado se puede entrar con un alias de prueba de 3 a 63 caracteres (letras latinas sin acentos, números, punto, guion y guion bajo, empezando por letra o número). Es un atajo para el mismo identificador terminado en @example.invalid. Las direcciones ficticias completas anteriores siguen siendo válidas. Este acceso no confirma la propiedad de una dirección de correo. Usar solo datos ficticios. La clave general de staging sigue siendo independiente de cada cuenta.

En Perfil → Ver qué tengo guardado se consulta el servidor. El resumen muestra los datos existentes y el número de sesiones activas. No incluye el texto de las entradas ni las fotos. En Privacidad y seguridad se pueden cerrar las demás sesiones con la contraseña actual y conservar la de este dispositivo.

Al volver a Inicio, al calendario del Diario, a las preferencias o a la lista de Retos se consulta la cuenta, sin reemplazar un formulario en edición. Los retos de orden libre recuerdan el día seleccionado. Si hay escrituras simultáneas, se combinan entradas o retos independientes y se conserva el mayor avance de ALMAS. Un conflicto en la misma nota permite guardar una copia con otro identificador. Los avisos de error indican que hay cambios sin confirmar. Se necesita conexión para guardar. Un borrador en memoria se puede perder si se cierra la pestaña antes de recibir confirmación. Los datos de invitada no se incorporan a una cuenta.

## Perfil y recuperación por apartado

En Perfil → Ajustes → Mis datos, «Editar mi nombre» cambia únicamente el saludo. La escritura comprueba el nombre anterior y la sesión. El correo y el método de acceso siguen asociados a la cuenta original.

En Perfil → Ajustes → Privacidad y seguridad → Copias de seguridad, elige Diario, Panel Visionario, borrador del panel, Retos, deseo, ALMAS o preferencias de avisos. Una copia manual requiere datos guardados. Se conserva además la versión previa al primer cambio con datos existentes del día UTC y la versión anterior a la última restauración. Al restaurar se recarga la app. Recarga también los demás dispositivos antes de seguir editando.

Las copias de recuperación están en el mismo R2 privado de pruebas, bajo la cuenta correspondiente. No cubren la pérdida completa del almacén. Las cartas, el progreso de audio y los datos de acceso quedan fuera del selector. El borrado de cuenta retira todos los objetos y copias de la app, las sesiones, los enlaces y códigos pendientes de ese correo, las identidades y el progreso activo. Las copias técnicas del proveedor tienen su propio ciclo de retención. No revertir una base compartida para recuperar datos de una sola persona.

Para comprobarlo, usa dos ejemplos ficticios. Guarda un dato, crea una copia manual, modifícalo y restaura la copia. Comprueba el resto de apartados, deshaz con «Antes de restaurar» y verifica que la segunda cuenta no ve esos datos. Elimina las dos cuentas de ejemplo. Las pruebas automáticas de cuentas incluyen versiones desactualizadas, anulación de enlaces, cierre de otras sesiones y limpieza al borrar.
