import { absolute, href } from '../lib/sitio';
export const GET = () => new Response(`User-agent: *\nDisallow: ${href('admin/')}\nDisallow: ${href('tarjetas/')}\n\nSitemap: ${absolute('sitemap.xml')}\n`);
