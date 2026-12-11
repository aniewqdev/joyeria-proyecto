# Proyecto Final — Opción B: Joyería Darling

## Opción escogida
Opción B: Joyería Darling.

## Repositorio público en GitHub
https://github.com/aniewqdev/joyeria-proyecto.git

## Cómo correr el proyecto
1. Descarga o clona el repositorio en tu computadora.
2. Abre la carpeta del proyecto en Visual Studio Code.
3. Iniciarun servidor local (por ejemplo, con la extensión Live Server o ejecutando `python -m http.server 5500` en la terminal dentro de la carpeta del proyecto) y abra la dirección `http://localhost:5500`.

## Estructura del proyecto
- `index.html`: Estructura de la aplicación de una sola página (SPA) con las vistas de Inicio, Catálogo, Detalle, Carrito y Administración.
- `css/styles.css`: Estilos propios, variables en `:root`, diseño con Grid/Flexbox y media queries responsive (1000px, 700px y 400px).
- `js/app.js`: Lógica de carga con `fetch`, navegación SPA, gestión de clientes, filtros combinables, carrito por cliente con sincronización de stock, historial de pedidos, panel de administración y persistencia en `localStorage`.
- `data/productos.json`: Catálogo base de 12 anillos en colones (`₡`).
- `img/`: Imágenes de los productos del catálogo.

## Cómo agregar productos
- Desde el Panel de Administración:Entre a la vista Admin, complete el formulario con los datos validados del producto y pulse Agregar producto. El cambio se guarda en `localStorage` y se refleja en el sitio sin editar el HTML.
- En el catálogo base: Agrege un nuevo objeto dentro de `data/productos.json` con los campos `id`, `nombre`, `precio`, `precioOferta`, `stock`, `coleccion`, `imagen` y `descripcion`.

## Declaración de uso de IA
Utilicé asistencia de IA como apoyo para estructurar el proyecto, resolver dudas de JavaScript, CSS, HTML, y revisar errores. Probé cada funcionalidad en el navegador, ajusté los datos del catálogo y las imágenes, y revisé el funcionamiento de la aplicación.

Qué pregunté: Consulté cómo organizar la estructura general de archivos y vistas de la aplicación, y pedí apoyo y sugerencias para partes específicas de la lógica en JavaScript (manejo de eventos con `addEventListener`, carga de datos con `fetch`, combinación del catálogo base con `localStorage`, validaciones de formularios y reglas de stock y ofertas en el carrito).
Qué se generó como apoyo: Sugerencias de organización de carpetas (`index.html`, `css/styles.css`, `js/app.js`, `data/productos.json`, `img/`) y fragmentos de referencia para funciones específicas de JavaScript.
Qué hice y ajusté: Construí el diseño, definí la identidad visual y el catálogo completo de Joyería Darling (productos, descripciones, precios en colones, colecciones e imágenes), integré y probé cada vista en el servidor local, corregí errores en consola y verifiqué el funcionamiento completo de la aplicación para poder explicarla y modificarla en vivo.
