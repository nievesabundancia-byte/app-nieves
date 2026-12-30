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

Entra con la clave del entorno. Para probar sin enviar mensajes, usa una dirección exclusiva terminada en @example.invalid. Estas cuentas quedan limitadas a staging y nunca acreditan un correo real. El acceso a las cuentas de prueba anteriores se conserva.

En Perfil → Ajustes → Privacidad y seguridad se puede generar una clave de recuperación de un solo uso, cambiar la contraseña, cerrar todas las sesiones o borrar la cuenta. Guarda la clave fuera de la aplicación. La recuperación y el cambio de contraseña anulan las sesiones y la clave anterior. Las operaciones sensibles piden la contraseña actual. Una sesión revocada no puede hacer nuevas lecturas ni escrituras. La pantalla se actualiza al volver a la app o en la siguiente comprobación con conexión.

Para direcciones reales, configura RESEND_STAGING_KEY como secreto y REMITENTE_STAGING como remitente verificado de Resend solo en Vista previa de Pages. Vuelve a desplegar staging. La tabla codigos_correo se crea al solicitar el primer código. El código caduca en diez minutos. La recuperación por correo solo está disponible para cuentas creadas con verificación. Si no está configurado el correo, usa la clave de recuperación. No guardes los códigos, mensajes, claves ni cookies en el repositorio ni en registros.

Las favoritas y el punto de reproducción de los audios publicados se guardan por identificador en D1 sin almacenar enlaces de escucha. El reproductor guarda al pausar, saltar, cerrar, ocultar la página o avanzar unos quince segundos. Reabrir una sección o recargar permite leer los datos del otro dispositivo. Se rechazan escrituras con una versión antigua.

Ejecuta node pruebas/cuentas.mjs con Node 24. Los correos de esta prueba se interceptan en memoria.

## Comprobación por usuaria

Mientras el envío de códigos esté desactivado se puede entrar con un alias de prueba de 3 a 63 caracteres (letras latinas sin acentos, números, punto, guion y guion bajo, empezando por letra o número). Es un atajo para el mismo identificador terminado en @example.invalid. Las direcciones ficticias completas anteriores siguen siendo válidas. Este acceso no confirma la propiedad de una dirección de correo. Usar solo datos ficticios. La clave general de staging sigue siendo independiente de cada cuenta.

En Perfil → Ver qué tengo guardado se consulta el servidor. El resumen muestra los datos existentes y el número de sesiones activas. No incluye el texto de las entradas ni las fotos. En Privacidad y seguridad se pueden cerrar las demás sesiones con la contraseña actual y conservar la de este dispositivo.

Al volver a Inicio, al calendario del Diario, a las preferencias o a la lista de Retos se consulta la cuenta, sin reemplazar un formulario en edición. Los retos de orden libre recuerdan el día seleccionado. Si hay escrituras simultáneas, se combinan entradas o retos independientes y se conserva el mayor avance de ALMAS. Un conflicto en la misma nota permite guardar una copia con otro identificador. Los avisos de error indican que hay cambios sin confirmar. Se necesita conexión para guardar. Un borrador en memoria se puede perder si se cierra la pestaña antes de recibir confirmación. Los datos de invitada no se incorporan a una cuenta.
