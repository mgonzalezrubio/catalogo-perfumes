import { categorias, productos } from '../lib/catalogo';
import { photo } from '../lib/fotos';
import { absolute, absoluteFrom, productPath } from '../lib/sitio';

const xml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

export async function GET() {
  const pages = ['', 'catalogo/', ...categorias.map((c) => `categoria/${c.slug}/`)].map((path) => `<url><loc>${xml(absolute(path))}</loc></url>`);
  const items = await Promise.all(productos.map(async (p) => {
    const images = await Promise.all(p.fotos.map((f) => photo(f.archivo)));
    return `<url><loc>${xml(absolute(productPath(p)))}</loc>${images.map((f) => `<image:image><image:loc>${xml(absoluteFrom(f.grande))}</image:loc></image:image>`).join('')}</url>`;
  }));
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${[...pages, ...items].join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } });
}
