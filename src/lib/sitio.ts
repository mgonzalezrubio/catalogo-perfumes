/** Direcciones y datos estructurados. */
import { ajustes, categoriaDe, descripcionProducto, descripcionSitio } from './catalogo';
import { clip, fullName, lowestPrice, type Producto } from './texto';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Ruta dentro del sitio, funcione en la raíz de un dominio o en usuario.github.io/repositorio. */
export const href = (path = '') => `${BASE}/${path}`;
export const absolute = (path = '') => new URL(href(path), import.meta.env.SITE).href;
export const absoluteFrom = (url: string) => new URL(url, import.meta.env.SITE).href;

export const productPath = (p: Producto) => `producto/${p.slug}/`;
export const whatsapp = (message: string) => (ajustes.whatsapp ? `https://wa.me/${ajustes.whatsapp}?text=${encodeURIComponent(message)}` : '');

const compact = (data: Record<string, unknown>) => Object.fromEntries(Object.entries(data).filter(([, value]) => value !== '' && value != null));

export function storeSchema() {
  return compact({
    '@type': 'Store', '@id': `${absolute()}#tienda`, name: ajustes.nombre, url: absolute(), description: descripcionSitio,
    image: absolute('social/portada.jpg'), logo: absolute('icono-512.png'),
    telephone: ajustes.whatsapp && `+${ajustes.whatsapp}`, email: ajustes.correo,
    address: ajustes.direccion || ajustes.ciudad
      ? compact({ '@type': 'PostalAddress', streetAddress: ajustes.direccion, addressLocality: ajustes.ciudad, addressCountry: 'CO' }) : null,
    sameAs: [ajustes.instagram, ajustes.facebook, ajustes.tiktok].filter(Boolean),
  });
}

export function productSchema(p: Producto, images: string[]) {
  const price = lowestPrice(p);
  return compact({
    '@type': 'Product', name: fullName(p), description: clip(p.descripcion || descripcionProducto(p), 900), sku: p.id,
    brand: p.marca && { '@type': 'Brand', name: p.marca }, category: categoriaDe(p)?.nombre,
    image: images.map(absoluteFrom),
    offers: price === null ? null : {
      '@type': 'Offer', price, priceCurrency: 'COP', url: absolute(productPath(p)), seller: { '@id': `${absolute()}#tienda` },
      availability: `https://schema.org/${p.agotado ? 'OutOfStock' : 'InStock'}`,
    },
  });
}

export const breadcrumbSchema = (trail: { nombre: string; path: string }[]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: trail.map((step, i) => ({ '@type': 'ListItem', position: i + 1, name: step.nombre, item: absolute(step.path) })),
});

export const listSchema = (items: Producto[], start = 0) => ({
  '@type': 'ItemList',
  itemListElement: items.map((p, i) => ({ '@type': 'ListItem', position: start + i + 1, url: absolute(productPath(p)) })),
});
