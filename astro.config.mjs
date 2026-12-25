import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';

// GitHub Actions entrega la dirección real del sitio; en tu computador se usa localhost.
export default defineConfig({
  site: process.env.SITIO || 'http://localhost:4321',
  base: process.env.BASE || '/',
  trailingSlash: 'always',
  integrations: [svelte()],
  // Nada de código incrustado en la página: así la política de seguridad puede prohibirlo por completo.
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
});
