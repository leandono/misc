# Buscador de Che Comics

La tienda carga un único archivo generado en [Cloudflare Pages](https://che-comics-misc.pages.dev/checomics.js). Al instalarlo en Empretienda, reemplazá la etiqueta de jsDelivr por esta línea.

```html
<script src="https://che-comics-misc.pages.dev/checomics.js" crossorigin="anonymous"></script>
```

## Publicar cambios

1. Editá [checomics.js](checomics.js) para cambiar los flags, precios o preventas, o [search.js](search.js) para modificar el buscador.
2. Hacé commit y push a `main`. Si trabajás en otra rama, la publicación empieza cuando se integra en `main`.
3. [GitHub Actions](https://github.com/leandono/misc/actions/workflows/publish.yml) ejecuta las pruebas, genera el archivo y, si cambió, lo publica en Cloudflare Pages. Una vez que termina, recargá la tienda para ver el cambio. Empretienda sigue cargando la misma URL.

## Elegir el buscador

En la primera línea de configuración de `checomics.js`, cambiá `var CHE_SEARCH_ENABLED = true;` y seguí el mismo flujo de publicación. El valor debe ser un booleano sin comillas. La primera línea del archivo publicado indica el modo activo.

| Valor | Comportamiento |
| --- | --- |
| `false` | Empretienda para todos. Se publican precios y preventas sin incluir el buscador propio ni el catálogo. Funciona aunque el XML esté caído. |
| `true` | Che Comics para todos. El JS lleva el catálogo integrado. Las búsquedas se resuelven en el navegador. |

Para volver a Empretienda, usá `false`. Si GitHub o Pages están caídos, podés restaurar en la tienda la URL anterior `https://cdn.jsdelivr.net/gh/leandono/misc@v0.47/checomics.js`.

## Nombres en español y errores de escritura

- `CHE_SEARCH_SPANISH` activa las equivalencias de [search-index.js](search-index.js). Para sumar un nombre, agregalo en el listado `names` de ese archivo. Se aceptan tildes y mayúsculas. Por ejemplo, «Los 4 Fantásticos #200» busca el número 200 de Fantastic Four.
- `CHE_SEARCH_SUGGESTIONS` permite sugerir una búsqueda cuando faltan resultados y categorías. Para palabras de al menos cuatro letras, se admite una inserción, omisión, sustitución o inversión de dos letras contiguas. La propuesta tiene que dar resultados en el catálogo o en las categorías y respeta los números.
- Un toque o Enter acepta la sugerencia. Para abrir un resultado único con el teclado, presioná Enter de nuevo. Todo se resuelve en la pestaña.

## Revisión desde Google Apps Script

El proyecto independiente usa [catalogo.gs](catalogo.gs). Cada hora, `revisarCatalogo` compara los campos que usa el buscador con la firma SHA-256 de [catalog.json](https://che-comics-misc.pages.dev/catalog.json). El orden de los productos y las imágenes secundarias no cuentan. Si cambia algún producto, solicita una ejecución de `publish.yml` en main. La firma se publica junto con el JS y se vuelve a consultar en cada revisión. Una solicitud aceptada no confirma una publicación. Si una publicación falla, la próxima revisión puede reintentarlo.

Para instalar o renovar el acceso, usá un proyecto privado de Apps Script, guardá un token fine-grained limitado a este repositorio con Actions de lectura y escritura en la propiedad de script `GITHUB_TOKEN` y ejecutá `instalar`. Verificá que figure un único activador horario para `revisarCatalogo`. Para revisar de inmediato, ejecutá esa función. Si editás catalogo.gs en el repositorio, actualizá también la copia en el editor de Google. Nunca pegues el token en el código.

## Publicación

GitHub tiene un cron de respaldo al minuto 17 de cada hora que omite generar el JS si la firma coincide. También corre con cada push a main y manualmente. Usa las variables de GitHub Actions `CHE_SEARCH_PAGES_PROJECT` (che-comics-misc) y `CLOUDFLARE_ACCOUNT_ID`. La publicación requiere el secreto `CLOUDFLARE_API_TOKEN` con permiso de edición de Cloudflare Pages para la cuenta. El proyecto está dedicado al JS. La demo y preventas tienen proyectos independientes.

Solo se publica si cambia el JS o su firma. Con el buscador activo, el flujo se detiene si falla la lectura, si el XML está vacío o si el recuento baja más del 20 % frente al último catálogo publicado. El recuento se conserva al desactivar el buscador. Un error de generación deja activa la versión anterior.

## Navegación y carrito

La configuración se edita al inicio de `checomics.js`. El generador incluye `navigation.js` con cualquiera de los dos buscadores.

- `CHE_CONTINUE_LATEST` permite que el enlace de Últimos Ingresos continúe en la tanda siguiente. Compara los enlaces de ambas listas en la misma pestaña durante 30 segundos. Si cambió la tanda o no hay almacenamiento de sesión, abre Productos desde el inicio.
- `CHE_REMEMBER_POSITION` recupera la búsqueda y las tandas del catálogo al volver con Atrás. Se guarda la posición en la entrada de historial. Empretienda vuelve a cargar los productos si el navegador descartó la página. Una interacción durante la recuperación interrumpe el desplazamiento automático.
- `CART_TRANSFER_NOTE_SHOW` muestra un aviso bajo el subtotal con el porcentaje de `CASH_DISCOUNT` cuando `CASH_DISCOUNT_SHOW` está activo. Empretienda sigue calculando todos los importes.
- `CHE_CATEGORY_FADE` marca `.block-categories-carrousel__slider-container` con `data-che-fade="right"`, `"left"` o `"both"` cuando hay categorías ocultas hacia ese extremo. Si entran todas en pantalla, quita el atributo. El degradado visual (`mask-image`) vive en el CSS personalizado de Empretienda.
- `CHE_DESKTOP_INFO_RIGHT` mueve el desplegable «Información» al bloque derecho del menú de escritorio, justo antes de «Cuenta», dejando a la izquierda «Inicio», «Comics» y «Preventas» con el logo centrado. En el menú lateral mobile, «Preventas» se ubica inmediatamente debajo de «Comics» y antes de las páginas informativas.

Para probar estos cambios, abrí Ver más desde Últimos Ingresos, cargá otra tanda y volvé desde una ficha. Repetí con otra categoría ordenada por precio y con una búsqueda larga. Verificá que la X deje la lupa vacía y que el aviso del carrito desaparezca al vaciarlo.

## Prueba local

Con Node 24, ejecutá `npm ci`, `npm test` y `npm run build` con el valor elegido en `checomics.js`. Si ya tenés el XML, ejecutá `node build.js ruta/al/catalogo.xml`. El resultado queda en `dist/checomics.js`. Editá las fuentes `checomics.js` y `search.js`. Probá la lupa, los precios al cargar más productos, las cuotas y el menú de preventas.

El buscador muestra los disponibles primero y conserva los agotados con la etiqueta «Sin stock». Calcula la transferencia sobre el precio vigente, con la oferta ya aplicada. Las categorías salen del menú. El stock y los precios corresponden al último catálogo publicado. La ficha confirma la disponibilidad actual.

## WhatsApp contextual y aviso de reposición

- `CHE_CONTEXT_WHATSAPP` actualiza el botón flotante de WhatsApp dentro de las fichas de producto para incluir el título y el enlace del cómic en una consulta predeterminada. En la portada y las categorías conserva el enlace general de la tienda.
- `CHE_RESTOCK_WHATSAPP` agrega «Avisame si vuelve a ingresar» debajo de «Sin stock» y antes de las alternativas. Funciona con cualquiera de los dos buscadores. Toma el número del botón flotante de WhatsApp de Empretienda. Si falta el enlace o el número, se omite el botón.

Al pulsarlo, se abre WhatsApp con un borrador que incluye el título y el enlace de la ficha. El cliente debe enviarlo. La tienda responde manualmente cuando vuelve a conseguir el ejemplar.

## Descripción de producto y créditos clickeables

- `CHE_PRODUCT_DESCRIPTION` reordena y presenta las fichas que siguen la estructura habitual (`Cómic:`, `Año:`, créditos, `Key issue:`, estado y nota de embalaje), ubicando `Key issue` primero con jerarquía tipográfica sobre fondo limpio, una grilla alineada para la ficha técnica, `Estado del ejemplar` separado y la nota de embalaje al pie. Funciona con ambos buscadores y deja intactas las publicaciones con otro formato.
- `CHE_ARTIST_LINKS` convierte en botones de búsqueda los autores acreditados en `Guión`, `Portada` y `Arte` (y sus combinaciones) cuando el catálogo del buscador propio está activo y existen otros ejemplares acreditados a ese nombre. Muestra una única lupa al inicio de cada línea de crédito que tenga al menos un autor enlazado y subraya cada nombre clickeable. Al tocar un autor, el buscador filtra únicamente por créditos explícitos (excluyendo menciones u homenajes en la descripción) e indica el rol en cada resultado.

## Recomendaciones en las fichas

Con el catálogo del buscador activo, hay dos opciones independientes en `checomics.js`.

- `CHE_RELATED_PRODUCTS` muestra hasta cuatro cómics después de la descripción de una ficha con stock.
- `CHE_SOLD_ALTERNATIVES` ofrece hasta dos opciones junto al aviso de agotado de Empretienda. Muestra una tercera si también es una tapa del personaje.

Las dos secciones usan [related-index.js](related-index.js). Dos portadas del mismo personaje tienen prioridad sobre otros números de la serie. También se vincula al protagonista de una serie con sus tapas en otras colecciones. Se tienen en cuenta serie, volumen, cercanía del número, personaje o equipo y artistas. Si alguno es una variante, solo se comparan los artistas de portada.

La detección de portadas usa el título y el campo `Key issue` del catálogo. Por ejemplo, «Variante exclusiva de Black Cat por Sabine Rich». Para sumar personajes, editá `names` en [related-index.js](related-index.js). Se usan textos, sin reconocimiento de imágenes. [related.js](related.js) indica el personaje si no figura en el título de la recomendación, o el artista si es el único vínculo.

Se excluyen la ficha abierta, los enlaces repetidos y los agotados del último catálogo publicado. Si falta una coincidencia, se omite la sección. La disponibilidad y los precios de las recomendaciones se actualizan con el catálogo. Para pagar por transferencia se aplica `CASH_DISCOUNT` sobre el precio vigente, incluida cualquier oferta.
