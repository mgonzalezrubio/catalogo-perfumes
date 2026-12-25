/** Ícono del sitio: el logo sobre el color de fondo o, si no hay logo, un frasco con el color de los botones. */
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { ajustes } from '../lib/catalogo';
import { hasPhoto, photoPath } from '../lib/fotos';
import { onColor } from '../lib/texto';

export const getStaticPaths = () => ['180', '192', '512'].map((size) => ({ params: { size } }));

export const GET: APIRoute = async ({ params }) => {
  const size = Number(params.size);
  let image: Buffer;
  if (ajustes.logo && hasPhoto(ajustes.logo, 'Logo')) {
    const inner = Math.round(size * 0.78);
    const logo = await sharp(photoPath(ajustes.logo)).resize(inner, inner, { fit: 'inside' }).png().toBuffer();
    image = await sharp({ create: { width: size, height: size, channels: 3, background: ajustes.colorFondo } }).composite([{ input: logo }]).png().toBuffer();
  } else {
    const ink = onColor(ajustes.colorBotones);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}"><rect width="100" height="100" fill="${ajustes.colorBotones}"/><g fill="${ink}"><rect x="41" y="18" width="18" height="15" rx="2.500"/><rect x="45.500" y="35" width="9" height="5"/><rect x="27" y="42" width="46" height="40" rx="7"/></g></svg>`;
    image = await sharp(Buffer.from(svg)).png().toBuffer();
  }
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/png' } });
};
