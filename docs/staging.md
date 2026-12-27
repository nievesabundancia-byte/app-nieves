# Entorno de pruebas de Manifiesta con Nieves

- [Pruebas](https://staging.manifiesta-con-nieves-prueba.pages.dev/) sigue la rama `staging` en GitHub. Cada envío inicia el despliegue de vista previa en Pages y, en paralelo, las comprobaciones de GitHub Actions. Un fallo en Actions no detiene la vista previa.
- [Web actual](https://manifiesta-con-nieves-prueba.pages.dev/) sigue `feature/cartas-de-bendiciones`. Un envío directo a esa rama puede publicarse inmediatamente. La rama `main` no es el destino de publicación.
- La rama pública contiene el código y una huella SHA-256. La clave aleatoria de 24 bytes en base64url se entrega por separado. Nunca incluirla en commits, incidencias, URLs, capturas ni registros.

## Probar

Abre el enlace de pruebas, pega la clave y pulsa «Entrar». El navegador conserva el acceso durante siete días. Para salir antes, borra la cookie de pruebas de ese sitio o usa una ventana privada y ciérrala al terminar. Para revocar el acceso compartido, genera otra clave aleatoria, sustituye la huella en `functions/_middleware.js` y vuelve a desplegar staging.

Usa datos ficticios. El perfil es una demostración. El diario, los deseos y el panel se guardan en el navegador de pruebas. El catálogo remoto está vacío. El middleware bloquea la administración, las escrituras y el servicio sin conexión. Ninguna petición a staging pasa a las funciones de datos reales. Las URL alternativas de la vista previa quedan bloqueadas.

El código y los archivos del repositorio son públicos. No poner datos privados en archivos estáticos. Antes de probar usuarios reales, configurar acceso individual, recursos D1 y R2 independientes para las vistas previas y comprobar que el proyecto restringe el tráfico si se agota la cuota de Functions.

## Publicar una mejora aprobada

1. Trabajar en staging. Mantener los cambios de la aplicación en commits separados de la configuración de pruebas.
2. Revisar la ejecución de «Comprobar la app» para el commit exacto y probar la vista previa en móvil. Anotar el SHA aprobado por José y el SHA de la web actual.
3. Tras la aprobación, crear una rama de entrega desde la versión vigente de `feature/cartas-de-bendiciones`. Aplicar solo los commits aprobados de la app con `git cherry-pick`. Dejar en staging el middleware de pruebas, sus rutas globales y sus comprobaciones específicas. Evitar fusionar toda la rama staging.
4. Revisar el diff y ejecutar las comprobaciones de la app en la rama de entrega. Verificar la revisión de `public/sw.js` si hay cambios en archivos almacenados sin conexión. Abrir una solicitud de cambios hacia `feature/cartas-de-bendiciones`. La publicación requiere una fusión manual. Este procedimiento no bloquea técnicamente los envíos directos.
5. Después de la fusión, comprobar el enlace habitual y la versión servida. Si hay una regresión, preparar una reversión del cambio de entrega en GitHub y verificarla antes de publicarla. Conservar el historial.
