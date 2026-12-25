/**
 * Prepara la foto en el celular antes de subirla: la endereza, la reduce y la vuelve a dibujar.
 * Al redibujarla desaparecen la ubicación GPS y los demás datos ocultos del archivo.
 */
import { slugify } from '../lib/texto';

const MAX = 1800;

export async function preparePhoto(file: File): Promise<{ name: string; blob: Blob }> {
  if (!/^image\/(jpeg|png|webp|avif|heic|heif)$/.test(file.type)) throw new Error(`«${file.name}» no es una foto. Usa JPG, PNG o WebP.`);
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  if (!bitmap) throw new Error(`Este navegador no puede abrir «${file.name}». Guárdala como JPG e inténtalo de nuevo.`);
  const scale = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encode = (type: string) => new Promise<Blob>((resolve, reject) => { canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No se pudo preparar la foto.'))), type, 0.9); });
  let blob = await encode('image/webp');
  // Safari no sabe crear WebP y entrega PNG. Para fotos sin transparencia va JPG; el sitio la convierte a WebP al publicar.
  if (blob.type !== 'image/webp' && file.type !== 'image/png') blob = await encode('image/jpeg');
  const extension = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }[blob.type] ?? 'webp';
  const name = `${slugify(file.name.replace(/\.[^.]+$/, '')).slice(0, 40)}-${crypto.randomUUID().slice(0, 8)}.${extension}`;
  return { name, blob };
}

/** «lociones_212-vip.jpg» → «lociones 212 vip». Los nombres automáticos de la cámara no sirven. */
export function nameFromFile(file: File): string {
  const name = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return /^(img|dsc|image|foto|whatsapp|screenshot|pxl|captura|\d+$)/i.test(name) ? '' : name;
}
