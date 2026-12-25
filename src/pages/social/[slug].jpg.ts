/** Imagen 1200×630 de cada perfume para la vista previa en WhatsApp, Facebook e Instagram (no todas aceptan WebP). */
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { ajustes, destacados, productos } from '../../lib/catalogo';
import { photo, photoPath } from '../../lib/fotos';

export const getStaticPaths = () => [
  { params: { slug: 'portada' }, props: { archivo: destacados[0]?.fotos[0]?.archivo ?? ajustes.logo } },
  ...productos.filter((p) => p.fotos.length && p.slug !== 'portada').map((p) => ({ params: { slug: p.slug }, props: { archivo: p.fotos[0]!.archivo } })),
];

export const GET: APIRoute = async ({ props }) => {
  const archivo = props.archivo as string;
  const foto = archivo ? await photo(archivo) : null;
  const tone = foto?.color || ajustes.colorBotones;
  const background = '#' + [1, 3, 5].map((i) => Math.round(parseInt(tone.slice(i, i + 2), 16) * 0.24 + 255 * 0.76).toString(16).padStart(2, '0')).join('');
  const layers = archivo ? [{ input: await sharp(photoPath(archivo)).resize(1000, 560, { fit: 'inside' }).png().toBuffer(), blend: foto?.papel ? 'multiply' as const : 'over' as const }] : [];
  const image = await sharp({ create: { width: 1200, height: 630, channels: 3, background } }).composite(layers).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/jpeg' } });
};
