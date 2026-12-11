import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Las pruebas viven en `tests/`, que espeja `src/`; `@/` apunta a `src/` igual que en tsconfig.json.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { include: ['tests/**/*.test.ts'] },
});
