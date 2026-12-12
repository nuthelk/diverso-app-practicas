import { describe, expect, it } from 'vitest';

// Las capas del panel (ver ARQUITECTURA.md): app → features → shared. Estas pruebas leen el código fuente y fallan
// si una dependencia vuelve a subir de capa o si una feature cuelga de otra.
const sources = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** Los módulos que importa un archivo (`from '…'`, `import '…'`, `import('…')`), sin los comentarios. */
function importsOf(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const found: string[] = [];
  for (const match of code.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)['"]([^'"]+)['"]/g)) found.push(match[1]);
  return found;
}

/** Cada importación de los archivos bajo `folder` que cumple `forbidden`, como «archivo → módulo». */
function violations(folder: string, forbidden: (module: string) => boolean): string[] {
  return Object.entries(sources)
    .filter(([file]) => file.startsWith(folder))
    .flatMap(([file, source]) => importsOf(source).filter(forbidden).map((module) => `${file} → ${module}`));
}

describe('importsOf', () => {
  it('lee los import, los export … from y los import() dinámicos, y se salta los comentarios', () => {
    const source = `
      import a from '@/features/x/a';
      import type { B } from "@/app/b";
      import '@/shared/c';
      export { d } from '../d';
      const e = await import('@/features/e');
      // import z from '@/features/comentado';
      /* import y from '@/app/comentado'; */
    `;
    expect(importsOf(source)).toEqual(['@/features/x/a', '@/app/b', '@/shared/c', '../d', '@/features/e']);
  });
});

describe('capas del panel', () => {
  it('el código de src/ se leyó (la guarda no pasa por estar vacía)', () => {
    expect(Object.keys(sources).filter((f) => f.startsWith('/src/shared/')).length).toBeGreaterThan(20);
    expect(Object.keys(sources).filter((f) => f.startsWith('/src/features/admin/')).length).toBeGreaterThan(5);
  });

  it('shared/ nunca importa de features/ ni de app/ (ni por alias ni por ruta relativa)', () => {
    const upward = (module: string) =>
      /^@\/(features|app)(\/|$)/.test(module) || (module.startsWith('.') && /(^|\/)(features|app)(\/|$)/.test(module));
    expect(violations('/src/shared/', upward)).toEqual([]);
  });

  it('admin no usa el marco, el menú ni la interfaz de agencies: solo el modelo del dominio (Agency, verificación)', () => {
    // Admin administra agencias, así que lee su modelo; lo que no debe tocar es lo que dibuja o navega (R2-001).
    const agenciesInterface = (module: string) =>
      /^@\/features\/agencies\/(components|hooks|pages)(\/|$)/.test(module) || /^@\/features\/agencies\/model\/navigation$/.test(module);
    expect(violations('/src/features/admin/', agenciesInterface)).toEqual([]);
  });
});
