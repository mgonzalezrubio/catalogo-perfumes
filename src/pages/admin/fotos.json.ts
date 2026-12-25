/** Miniaturas ya publicadas, para que el panel no tenga que descargar los originales. */
import { photo, photoNames } from '../../lib/fotos';
export async function GET() {
  return Response.json(Object.fromEntries(await Promise.all(photoNames.map(async (name) => [name, (await photo(name)).mini]))));
}
