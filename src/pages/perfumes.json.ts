/** Datos para filtrar, buscar, recomendar y revisar precios del pedido en el navegador. */
import { ajustes, categoriaDe, productos } from '../lib/catalogo';
import { photo } from '../lib/fotos';
import { fullName, lowestPrice, notesOf, plain } from '../lib/texto';

export async function GET() {
  const items = await Promise.all(productos.map(async (p) => {
    const foto = p.fotos[0] ? await photo(p.fotos[0].archivo) : null;
    const notas = notesOf(p).map(plain);
    return {
      id: p.id, slug: p.slug, nombre: p.nombre, completo: fullName(p), tipo: categoriaDe(p)?.nombre ?? '', marca: p.marca, frase: p.frase, categoria: p.categoria,
      precio: lowestPrice(p), presentaciones: p.presentaciones, agotado: p.agotado, para: p.para, familia: p.familia, ocasion: p.ocasion,
      intensidad: p.intensidad, notas, creado: p.creado, papel: foto?.papel ?? false, color: foto?.color || ajustes.colorBotones, mini: foto?.mini ?? '', grande: foto?.grande ?? '',
      buscar: plain([p.nombre, p.marca, categoriaDe(p)?.nombre ?? '', p.frase, p.para, p.familia, p.ocasion, ...notas].join(' ')),
    };
  }));
  return Response.json(items);
}
