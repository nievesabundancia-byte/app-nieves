# Manifiesta con Nieves

App web instalable de Nieves García Porcel. Su primer módulo es **Cartas de Bendiciones**. El mazo contiene 64 geometrías de Nieves. Desliza las cartas en cualquier dirección horizontal y toca la del centro para abrirla. Puedes volver a leerla durante el día.

[Probar las cartas en el móvil](https://manifiesta-con-nieves-prueba.pages.dev/?prueba=1) permite repetir el giro sin cambiar [la carta del día](https://manifiesta-con-nieves-prueba.pages.dev/).

## Arrancar y abrir la vista previa

Desde la raíz del repositorio, con Python 3 instalado, ejecuta:

```sh
python3 -m http.server 4173 --directory public
```

En el ordenador, abre [la vista previa local](http://localhost:4173/). Para probarla desde un móvil, conecta ambos dispositivos a la misma wifi y abre `http://IP-DEL-ORDENADOR:4173/`. En macOS puedes consultar la IP en los detalles de la conexión wifi. Mantén abierta la terminal mientras pruebas. Pulsa Ctrl+C para cerrar el servidor.

## Instalar en el móvil

Sirve el contenido de `public/` en una dirección HTTPS. En Safari de iPhone, abre el menú Compartir y elige «Añadir a pantalla de inicio». En Chrome para Android, busca la opción de instalación en el menú. La vista por IP local y HTTP permite probar las cartas. La instalación y el servicio sin conexión requieren un contexto seguro, como HTTPS o localhost.

Tras la primera carga completa en un contexto seguro, la app almacena el mazo disponible para abrirlo sin conexión. Cada navegador y dirección de la app tiene su propio almacenamiento.

## Mantenimiento

La app utiliza HTML, CSS y módulos JavaScript nativos. Se puede publicar la carpeta `public/` en un alojamiento estático, también bajo una subruta. Los siguientes módulos se podrán incorporar a `public/modulos/`. El catálogo, las reglas de la elección diaria y las comprobaciones están en la [guía de Cartas de Bendiciones](docs/cartas-de-bendiciones.md).

## Panel Contenido

El panel privado se abre en `/contenido/` cuando el sitio está conectado a Cloudflare Access, D1 y R2. Consulta la [configuración y el flujo de publicación](docs/contenido.md).
