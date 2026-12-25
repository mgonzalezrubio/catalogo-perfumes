/** El panel lo consulta para saber cuándo quedó en línea lo que se publicó. */
export const GET = () => Response.json({ version: process.env.GITHUB_SHA ?? 'local' });
