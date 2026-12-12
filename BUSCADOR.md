# Buscador de Che Comics

La tienda carga un único archivo generado en [Cloudflare Pages](https://che-comics-misc.pages.dev/checomics.js). Al instalarlo en Empretienda, reemplazá la etiqueta de jsDelivr por esta línea.

```html
<script src="https://che-comics-misc.pages.dev/checomics.js" crossorigin="anonymous"></script>
```

## Elegir el buscador

1. Editá [CHE_SEARCH_ENABLED](https://github.com/leandono/misc/settings/variables/actions/CHE_SEARCH_ENABLED) en las variables del repositorio y guardá el cambio.
2. Ejecutá [Catálogo de Che Comics](https://github.com/leandono/misc/actions/workflows/publish.yml) en la rama `main` o esperá la siguiente ejecución programada.
3. Comprobá que el flujo termine correctamente. La primera línea del JS publicado indica el valor activo. Recargá la tienda y probá la lupa.

| Valor | Comportamiento |
| --- | --- |
| `false` o vacío | Empretienda para todos. Se publican precios y preventas sin incluir el buscador propio ni el catálogo. Funciona aunque el XML esté caído. |
| `true` | Che Comics para todos. El JS lleva el catálogo integrado. Las búsquedas se resuelven en el navegador. |

El flujo admite mayúsculas y minúsculas. Cualquier otro valor detiene la publicación. Para volver a Empretienda, usá `false`. Si GitHub o Pages están caídos, podés restaurar en la tienda la URL anterior `https://cdn.jsdelivr.net/gh/leandono/misc@v0.47/checomics.js`.

## Publicación

El flujo corre al minuto 17 de cada hora, con cada push a main y manualmente. Usa las variables de GitHub Actions `CHE_SEARCH_PAGES_PROJECT` (che-comics-misc), `CLOUDFLARE_ACCOUNT_ID` y `CHE_SEARCH_ENABLED`. La publicación requiere el secreto `CLOUDFLARE_API_TOKEN` con permiso de edición de Cloudflare Pages para la cuenta. El proyecto está dedicado al JS. La demo y preventas tienen proyectos independientes.

Solo se publica si cambia el JS. Con el buscador activo, el flujo se detiene si falla la lectura, si el XML está vacío o si el recuento baja más del 20 % frente al último catálogo publicado. El recuento se conserva al desactivar el buscador. Un error de generación deja activa la versión anterior.

## Prueba local

Con Node 24, ejecutá `npm ci`, `npm test` y `npm run build` para Empretienda. Para Che Comics, usá `CHE_SEARCH_ENABLED=true npm run build`. Si ya tenés el XML, ejecutá `CHE_SEARCH_ENABLED=true node build.js ruta/al/catalogo.xml`. El resultado queda en `dist/checomics.js`. Editá las fuentes `checomics.js` y `search.js`. Probá la lupa, los precios al cargar más productos, las cuotas y el menú de preventas.

El buscador muestra los disponibles primero y conserva los agotados con la etiqueta «Sin stock». Calcula la transferencia sobre el precio vigente, con la oferta ya aplicada. Las categorías salen del menú. El stock y los precios corresponden al último catálogo publicado. La ficha confirma la disponibilidad actual.
