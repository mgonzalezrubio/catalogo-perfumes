import { ajustes } from '../lib/catalogo';
import { href } from '../lib/sitio';
import { clip } from '../lib/texto';

export const GET = () => new Response(JSON.stringify({
  name: ajustes.nombre, short_name: clip(ajustes.nombre, 14), lang: 'es-CO', start_url: href(), scope: href(), display: 'standalone',
  background_color: ajustes.colorFondo, theme_color: ajustes.colorFondo,
  icons: [192, 512].map((size) => ({ src: href(`icono-${size}.png`), sizes: `${size}x${size}`, type: 'image/png' })),
}), { headers: { 'Content-Type': 'application/manifest+json' } });
