// @ts-check
import { defineConfig } from 'astro/config';
import { SITE_URL } from './src/config/site.ts';

// `site` solo se define cuando SITE_URL ya es una URL real. Con el marcador `{URL_SITIO}` se deja sin definir:
// Astro no puede construir URLs absolutas y la página muestra el marcador en Open Graph (ver src/config/site.ts).
const site = URL.canParse(SITE_URL) ? SITE_URL : undefined;

export default defineConfig({
  site,
  output: 'static',
  // Una sola página: el CSS (13 KB comprimido) va dentro del HTML y se ahorra una petición que bloquea el pintado.
  build: { inlineStylesheets: 'always' },
});
