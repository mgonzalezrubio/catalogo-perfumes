# Catálogo de perfumes

Sitio estático (Astro) publicado en GitHub Pages, con un panel para cambiar todo desde el celular o el computador. No tiene servidor ni base de datos: el contenido vive en `contenido/` y cada cambio es un commit que se puede deshacer.

## Ponerlo en línea (una sola vez)

1. El dueño del repositorio abre **Settings → Pages** y en *Source* elige **GitHub Actions**.
2. Cada cambio en la rama `main` publica el sitio solo. El avance se ve en la pestaña **Actions**.
3. Se abre `<dirección del sitio>/admin/` y se siguen los tres pasos para conectar el panel.

Con dominio propio: **Settings → Pages → Custom domain**. El sitio se ajusta solo en la siguiente publicación.

## Cambiar el catálogo

Desde el panel (`/admin/`): perfumes, precios, fotos, orden, categorías, colores, letra, textos y experiencias. Los cambios quedan en el dispositivo hasta tocar **Publicar** y salen en uno o dos minutos. En **Historial** se recupera cualquier versión anterior.

También se pueden editar a mano `contenido/ajustes.json`, `categorias.json` y `productos.json`, con las fotos en `contenido/fotos/`. Si un dato queda mal, la publicación se detiene, indica qué corregir y sigue en línea la última versión buena.

## Seguridad

- La llave de GitHub sirve solo para este repositorio, se guarda cifrada con la contraseña del panel (AES-GCM, PBKDF2 con 600.000 rondas) y se puede anular en GitHub en cualquier momento.
- La política de contenido (CSP) impide ejecutar código que no sea del propio sitio. No hay servicios externos, rastreadores ni cookies.
- Las fotos se vuelven a dibujar antes de subir: se eliminan ubicación GPS y datos ocultos.
- El repositorio es público: lo que se publique, incluidos los perfumes marcados como ocultos, puede verse en GitHub.

## Google

Al publicar se generan títulos, descripciones, datos estructurados de producto y precio, `sitemap.xml` e imágenes para WhatsApp y redes. Para que Google lo encuentre antes, registra el sitio en [Search Console](https://search.google.com/search-console), pega el código en **Ajustes → Google** y envía `sitemap.xml`.

## Trabajar en tu computador

```bash
npm install
npm run dev      # http://localhost:4321
npm run check    # revisa el código
npm run build    # construye en dist/
```

| Carpeta | Qué hay |
| --- | --- |
| `contenido/` | Textos, precios y fotos |
| `src/pages`, `src/components`, `src/layouts` | Páginas del sitio |
| `src/scripts/site.js`, `src/styles/site.css` | Animaciones, filtros, pedido y diseño |
| `src/panel/` | Panel de administración (Svelte) |
| `src/lib/` | Lectura de datos, fotos y SEO |
