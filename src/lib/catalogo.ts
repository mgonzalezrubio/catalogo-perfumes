/**
 * Lee y revisa los archivos de /contenido al construir el sitio.
 * Si un dato está mal, la construcción se detiene con un mensaje claro y sigue en línea la última versión buena.
 */
import { z } from 'astro/zod';
import ajustesJson from '../../contenido/ajustes.json';
import categoriasJson from '../../contenido/categorias.json';
import productosJson from '../../contenido/productos.json';
import { hasPhoto } from './fotos';
import { clip, fullName, lowestPrice, notesOf, pesos, plain, type Categoria, type Producto } from './texto';

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'solo minúsculas, números y guiones');
const color = z.string().regex(/^#[0-9a-f]{6}$/i, 'debe ser un color como #7a2e5d');
const enlace = z.union([z.literal(''), z.url({ protocol: /^https?$/ })]);
const precio = z.number().int().positive().nullable().default(null);
const texto = z.string().default('');
const lista = z.array(z.string().min(1)).default([]);

const Ajustes = z.object({
  nombre: z.string().min(1),
  lema: texto,
  whatsapp: z.string().regex(/^\d*$/, 'solo números, con indicativo (57…)').default(''),
  mensajeWhatsapp: z.string().default('Hola, quiero hacer este pedido:'),
  instagram: enlace.default(''),
  facebook: enlace.default(''),
  tiktok: enlace.default(''),
  correo: z.union([z.literal(''), z.email()]).default(''),
  direccion: texto,
  ciudad: texto,
  horario: texto,
  envios: texto,
  logo: texto,
  aviso: texto,
  pregunta: texto,
  titulo: z.string().min(1),
  bajada: texto,
  colorFondo: color,
  colorTexto: color,
  colorBotones: color,
  letra: z.enum(['bodoni', 'cinzel', 'marcellus', 'syne']).default('bodoni'),
  rocio: z.boolean().default(true),
  aromaDeHoy: z.boolean().default(true),
  aromaIdeal: z.boolean().default(true),
  explorarNotas: z.boolean().default(true),
  lineaDeTiempo: z.boolean().default(true),
  seoTitulo: texto,
  seoDescripcion: texto,
  verificacionGoogle: texto,
});

const Categorias = z.array(z.object({ slug, nombre: z.string().min(1), descripcion: texto }));

const Productos = z.array(z.object({
  id: z.string().min(1),
  nombre: z.string().min(1),
  slug,
  slugsAnteriores: z.array(slug).default([]),
  marca: texto,
  categoria: texto,
  frase: texto,
  descripcion: texto,
  precio,
  precioAnterior: precio,
  presentaciones: z.array(z.object({ nombre: z.string().min(1), precio })).default([]),
  para: z.enum(['', 'Mujer', 'Hombre', 'Unisex']).default(''),
  familia: texto,
  ocasion: texto,
  intensidad: z.number().int().min(1).max(5).nullable().default(null),
  salida: lista,
  corazon: lista,
  fondo: lista,
  visible: z.boolean().default(true),
  destacado: z.boolean().default(false),
  agotado: z.boolean().default(false),
  fotos: z.array(z.object({ archivo: z.string().regex(/^[\w-]+\.(webp|jpe?g|png)$/i), alt: texto })).default([]),
  seoTitulo: texto,
  seoDescripcion: texto,
  creado: texto,
}));

function read<T>(schema: z.ZodType<T>, data: unknown, file: string): T {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const problems = result.error.issues.map((issue) => {
    const item = Array.isArray(data) ? (data[Number(issue.path[0])] as { nombre?: string } | undefined) : undefined;
    return `  - ${item?.nombre ? `«${item.nombre}», ` : ''}${issue.path.join('.')}: ${issue.message}`;
  });
  throw new Error(`Hay datos por corregir en contenido/${file}:\n${problems.join('\n')}`);
}

export const ajustes = read(Ajustes, ajustesJson, 'ajustes.json');
const todasLasCategorias: Categoria[] = read(Categorias, categoriasJson, 'categorias.json');

/** Productos visibles, los agotados al final. Las fotos que falten se omiten en vez de romper la página. */
export const productos: Producto[] = read(Productos, productosJson, 'productos.json')
  .filter((p) => p.visible)
  .map((p) => ({ ...p, fotos: p.fotos.filter((foto) => hasPhoto(foto.archivo, p.nombre)) }))
  .sort((a, b) => Number(a.agotado) - Number(b.agotado));

const repeated = productos.map((p) => p.slug).filter((value, i, all) => all.indexOf(value) !== i);
if (repeated.length) throw new Error(`Hay perfumes con la misma dirección (slug): ${repeated.join(', ')}`);

export const categorias = todasLasCategorias
  .map((c) => ({ ...c, total: productos.filter((p) => p.categoria === c.slug).length }))
  .filter((c) => c.total > 0);

export const categoriaDe = (p: Producto) => categorias.find((c) => c.slug === p.categoria);

const conFoto = productos.filter((p) => p.fotos.length > 0 && !p.agotado);
export const destacados = [...conFoto].sort((a, b) => Number(b.destacado) - Number(a.destacado)).slice(0, 6);
export const hayAromaDeHoy = ajustes.aromaDeHoy && conFoto.length >= 3;

export const distinct = (key: 'para' | 'familia' | 'ocasion' | 'marca' | 'categoria') =>
  [...new Set(productos.map((p) => p[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));

/** Las preguntas solo tienen sentido si los perfumes traen datos con los que comparar. */
export const hayAromaIdeal = ajustes.aromaIdeal && (['para', 'categoria', 'familia', 'ocasion'] as const).filter((key) => distinct(key).length > 1).length >= 2;

export function notasPopulares(limit = 28): { nota: string; total: number; talla: number }[] {
  const count = new Map<string, { nota: string; total: number }>();
  for (const p of productos) {
    for (const [key, nota] of new Map(notesOf(p).map((n) => [plain(n), n]))) {
      const entry = count.get(key) ?? { nota: nota.charAt(0).toUpperCase() + nota.slice(1), total: 0 };
      entry.total += 1;
      count.set(key, entry);
    }
  }
  const top = [...count.values()].sort((a, b) => b.total - a.total).slice(0, limit);
  const most = top[0]?.total ?? 1;
  const least = top.at(-1)?.total ?? 1;
  return top.map((entry) => ({ ...entry, talla: most === least ? 2 : 1 + Math.round(((entry.total - least) / (most - least)) * 3) }));
}

export function relacionados(p: Producto, limit = 4): Producto[] {
  const score = (o: Producto) =>
    (o.familia && o.familia === p.familia ? 3 : 0) + (o.categoria === p.categoria ? 2 : 0) + (o.para && o.para === p.para ? 1 : 0) + (o.marca && o.marca === p.marca ? 1.5 : 0) - (o.agotado ? 10 : 0);
  return productos.filter((o) => o.id !== p.id).sort((a, b) => score(b) - score(a)).slice(0, limit);
}

/* ---------- Textos para buscadores ---------- */

export const tituloSitio = ajustes.seoTitulo || [ajustes.nombre, ajustes.lema].filter(Boolean).join(' | ');
export const descripcionSitio = ajustes.seoDescripcion || clip(`${ajustes.bajada || `Catálogo de ${ajustes.nombre}. ${ajustes.titulo}.`} Pide por WhatsApp.`, 158);

export function tituloProducto(p: Producto): string {
  return `${p.seoTitulo || clip(fullName(p), 48)} | ${ajustes.nombre}`;
}

export function descripcionProducto(p: Producto): string {
  if (p.seoDescripcion) return p.seoDescripcion;
  const notas = notesOf(p).slice(0, 4).join(', ').toLowerCase();
  const price = lowestPrice(p);
  return clip([
    `${fullName(p)}${p.para && !plain(p.nombre).includes('para ') ? (p.para === 'Unisex' ? ' unisex' : ` para ${p.para.toLowerCase()}`) : ''}.`,
    p.frase || p.descripcion || ajustes.lema && `${ajustes.lema}.`,
    notas && `Notas de ${notas}.`,
    price !== null && `${p.presentaciones.length > 1 ? 'Desde' : 'Precio:'} ${pesos(price)}.`,
    'Pídelo por WhatsApp.',
  ].filter(Boolean).join(' ').replace(/([^.!?])\s+(Notas de|Desde \$|Pídelo)/g, '$1. $2'), 158);
}
