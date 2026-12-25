/** Funciones de texto y precio. Las usan por igual el sitio, el navegador y el panel. */

export interface Presentacion { nombre: string; precio: number | null }
export interface Foto { archivo: string; alt: string }

export interface Producto {
  id: string;
  nombre: string;
  slug: string;
  slugsAnteriores: string[];
  marca: string;
  categoria: string;
  frase: string;
  descripcion: string;
  precio: number | null;
  precioAnterior: number | null;
  presentaciones: Presentacion[];
  para: string;
  familia: string;
  ocasion: string;
  intensidad: number | null;
  salida: string[];
  corazon: string[];
  fondo: string[];
  visible: boolean;
  destacado: boolean;
  agotado: boolean;
  fotos: Foto[];
  seoTitulo: string;
  seoDescripcion: string;
  creado: string;
}

export interface Categoria { slug: string; nombre: string; descripcion: string }

export const PARA = ['Mujer', 'Hombre', 'Unisex'];
export const POR_PAGINA = 12;

export const LETRAS = {
  bodoni: { nombre: 'Elegante (Bodoni)', archivo: 'bodoni.woff2', rango: '400 900', peso: 500, espacio: '-0.025em', escala: 1 },
  cinzel: { nombre: 'Clásica (Cinzel)', archivo: 'cinzel.woff2', rango: '400 900', peso: 500, espacio: '-0.01em', escala: 0.78 },
  marcellus: { nombre: 'Suave (Marcellus)', archivo: 'marcellus.woff2', rango: '400', peso: 400, espacio: '-0.015em', escala: 1 },
  syne: { nombre: 'Moderna (Syne)', archivo: 'syne.woff2', rango: '400 800', peso: 700, espacio: '-0.035em', escala: 1 },
} as const;

/** Sin tildes, mayúsculas ni apóstrofos, para buscar y comparar: «victorias secret» encuentra «Victoria’s Secret». */
export const plain = (text: string) => text.normalize('NFD').replace(/[\p{M}'’´`]/gu, '').toLowerCase().trim();

export const slugify = (text: string) =>
  plain(text).replace(/&/g, ' y ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'perfume';

export const splitList = (text: string) => text.split(/[,;\n]+/).map((part) => part.trim()).filter(Boolean);

/** 85000 → «$ 85.000» (el espacio no se parte al final de la línea). */
export const pesos = (amount: number) => '$\u00a0' + String(amount).replace(/\B(?=(\d{3})+$)/g, '.');

export const parsePrice = (text: string): number | null => {
  const amount = Number(String(text).replace(/\D/g, '').slice(0, 9));
  return amount > 0 ? amount : null;
};

export function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : clean.slice(0, max - 1).replace(/[\s,.;:]+\S*$/, '') + '…';
}

/** «Eros» → «Eros Versace»; no repite la marca si el nombre ya la trae. */
export const fullName = (p: Pick<Producto, 'nombre' | 'marca'>) => (p.marca && !plain(p.nombre).includes(plain(p.marca)) ? `${p.nombre} ${p.marca}` : p.nombre);

export const notesOf = (p: Pick<Producto, 'salida' | 'corazon' | 'fondo'>) => [...p.salida, ...p.corazon, ...p.fondo];

/** Precio que se muestra en las tarjetas: el más bajo de las presentaciones o el precio único. */
export function lowestPrice(p: Pick<Producto, 'precio' | 'presentaciones'>): number | null {
  const prices = p.presentaciones.map((v) => v.precio).filter((v): v is number => v !== null);
  return prices.length ? Math.min(...prices) : p.precio;
}

export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

/** Blanco o negro, el que mejor se lea sobre ese color. */
export const onColor = (hex: string) => (contrast(hex, '#ffffff') >= contrast(hex, '#000000') ? '#ffffff' : '#000000');
