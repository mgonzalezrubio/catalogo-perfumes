/** Convierte cada foto a WebP en varios tamaños y calcula su color, si es un recorte y su vista previa borrosa. */
import path from 'node:path';
import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import sharp from 'sharp';

const files = import.meta.glob<ImageMetadata>('/contenido/fotos/*.{webp,jpg,jpeg,png,WEBP,JPG,JPEG,PNG}', { eager: true, import: 'default' });
const find = (archivo: string) => files[`/contenido/fotos/${archivo}`];

export const photoPath = (archivo: string) => path.join(process.cwd(), 'contenido', 'fotos', archivo);
export const photoNames = Object.keys(files).map((key) => path.basename(key));

export function hasPhoto(archivo: string, owner: string): boolean {
  if (find(archivo)) return true;
  console.warn(`[fotos] «${owner}» usa ${archivo}, pero ese archivo no está en contenido/fotos.`);
  return false;
}

export interface FotoLista {
  srcset: string;
  src: string;
  mini: string;
  grande: string;
  width: number;
  height: number;
  recorte: boolean;
  /** Foto de estudio con fondo blanco: se funde con el panel de color en vez de verse como un recuadro. */
  papel: boolean;
  color: string;
  borrosa: string;
}

const ready = new Map<string, Promise<FotoLista>>();

export function photo(archivo: string): Promise<FotoLista> {
  if (!ready.has(archivo)) ready.set(archivo, prepare(archivo));
  return ready.get(archivo)!;
}

async function prepare(archivo: string): Promise<FotoLista> {
  const meta = find(archivo);
  if (!meta) throw new Error(`No existe contenido/fotos/${archivo}`);
  const widths = [320, 640, 960, 1440].filter((w) => w < meta.width);
  if (meta.width <= 1440) widths.push(meta.width); // Nunca se agranda.
  const [sizes, look] = await Promise.all([
    Promise.all(widths.map(async (width) => ({ width, url: (await getImage({ src: meta, width, format: 'webp', quality: 80 })).src }))),
    analyze(photoPath(archivo)),
  ]);
  const at = (width: number) => (sizes.find((s) => s.width >= width) ?? sizes.at(-1)!).url;
  return {
    srcset: sizes.map((s) => `${s.url} ${s.width}w`).join(', '),
    src: at(640), mini: at(320), grande: at(960),
    width: meta.width, height: meta.height, ...look,
  };
}

async function analyze(file: string): Promise<Pick<FotoLista, 'recorte' | 'papel' | 'color' | 'borrosa'>> {
  const { data, info } = await sharp(file).resize(48, 48, { fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const bins = new Map<number, [number, number, number, number]>();
  let clear = 0;
  let edge = 0;
  let white = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = [data[i]!, data[i + 1]!, data[i + 2]!, data[i + 3]!];
    if (a < 60) clear += 1;
    const max = Math.max(r, g, b);
    const [x, y] = [(i / 4) % info.width, Math.floor(i / 4 / info.width)];
    if (x === 0 || y === 0 || x === info.width - 1 || y === info.height - 1) {
      edge += 1;
      if (a > 250 && Math.min(r, g, b) > 243) white += 1;
    }
    const delta = max - Math.min(r, g, b);
    if (a < 140 || max < 40 || delta < 26) continue;
    const hue = max === r ? ((g - b) / delta + 6) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
    const weight = delta / 255;
    const bin = bins.get(Math.round(hue * 2) % 12) ?? [0, 0, 0, 0];
    [weight, r * weight, g * weight, b * weight].forEach((value, n) => { bin[n]! += value; });
    bins.set(Math.round(hue * 2) % 12, bin);
  }
  const recorte = clear > info.width * info.height * 0.04;
  const papel = !recorte && white > edge * 0.6;
  // El color más vivo y presente tiñe el ambiente de la página. Una foto en blanco y negro no aporta ninguno.
  const best = [...bins.values()].sort((a, b) => b[0] - a[0])[0];
  const color = best ? '#' + best.slice(1).map((v) => Math.round(v / best[0]).toString(16).padStart(2, '0')).join('') : '';
  const borrosa = recorte || papel ? '' : `data:image/webp;base64,${(await sharp(file).resize(20).webp({ quality: 35 }).toBuffer()).toString('base64')}`;
  return { recorte, papel, color, borrosa };
}
