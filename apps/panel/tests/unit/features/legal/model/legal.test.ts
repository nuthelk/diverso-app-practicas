import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DOCUMENTS, LEGAL_VERSION } from '@/features/legal/model/legal';

// Raíz del repo (el cwd de `npm test` es apps/panel).
const ROOT = resolve(process.cwd(), '../..');
const read = (...path: string[]) => readFileSync(resolve(ROOT, ...path), 'utf-8');
// Textos legales de la app del viajero (Expo).
const MOBILE = 'apps/viajero/src/core/legal/legal-document.ts';

const texts = (id: keyof typeof DOCUMENTS) =>
  DOCUMENTS[id].sections.flatMap((s) => [s.title, ...s.paragraphs]).join('\n');

describe('versión de los documentos legales', () => {
  it('es la v3-2026-11 (la política de datos ya nombra fecha de nacimiento, documento y foto de perfil)', () => {
    expect(LEGAL_VERSION).toBe('v3-2026-11');
  });

  it('coincide con la app móvil (legal-document.ts) y con la función SQL version_documentos_legales()', () => {
    const mobile = read(MOBILE);
    expect(mobile).toContain(`export const LEGAL_VERSION = '${LEGAL_VERSION}';`);

    // La última migración que redefine la función manda.
    const migrations = readdirSync(resolve(ROOT, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort();
    let sqlVersion: string | undefined;
    for (const file of migrations) {
      const sql = read('supabase/migrations', file);
      const m = [...sql.matchAll(/version_documentos_legales\(\)\s*returns text language sql immutable as \$\$ select '([^']+)'::text \$\$/g)];
      if (m.length > 0) sqlVersion = m[m.length - 1][1];
    }
    expect(sqlVersion).toBe(LEGAL_VERSION);
  });
});

describe('textos de pagos en los términos', () => {
  it('ya no dicen que los pagos son simulados', () => {
    for (const id of Object.keys(DOCUMENTS) as (keyof typeof DOCUMENTS)[]) {
      expect(texts(id).toLowerCase()).not.toContain('simulad');
    }
  });

  it('los viajeros leen que pagan con Wompi en modo de prueba y que no se cobra dinero real', () => {
    const t = texts('terminos-viajeros');
    expect(t).toContain('Wompi');
    expect(t).toContain('modo de prueba');
    expect(t).toMatch(/no se cobra dinero real/);
    expect(t).not.toContain('Pagos en el piloto');
  });

  it('las agencias leen que la dispersión de saldos es de prueba y no mueve dinero real', () => {
    const t = texts('terminos-agencias');
    expect(t).toContain('Wompi');
    expect(t).toContain('modo de prueba');
    expect(t).toMatch(/Dispersión de prueba/);
    expect(t).toMatch(/no mueve dinero real/);
  });

  it('el texto de pagos es el mismo que el de la app móvil (legal-document.ts)', () => {
    const mobile = read(MOBILE);
    const paragraphs = [
      ...DOCUMENTS['terminos-viajeros'].sections.filter((s) => s.title.startsWith('5.')).flatMap((s) => [s.title, ...s.paragraphs]),
      ...DOCUMENTS['terminos-agencias'].sections.filter((s) => s.title.startsWith('3.')).flatMap((s) => [s.title, ...s.paragraphs]),
    ];
    for (const p of paragraphs) {
      expect(mobile, `legal-document.ts debe contener «${p}»`).toContain(p);
    }
  });
});

describe('política de datos (OK-9)', () => {
  it('nombra la fecha de nacimiento, el documento y la foto de perfil, para qué sirven y quién los ve', () => {
    const t = texts('privacidad');
    expect(t).toContain('fecha de nacimiento');
    expect(t).toContain('tipo y número de documento de identidad');
    expect(t).toContain('foto de perfil');
    expect(t).toContain('seguro de viaje');
    expect(t).toContain('lista de viajeros de la salida');
    expect(t).toContain('solo de los viajeros de sus propias salidas');
  });

  it('es la misma que la de la app móvil (legal-document.ts): títulos y párrafos', () => {
    const mobile = read(MOBILE);
    for (const s of DOCUMENTS.privacidad.sections) {
      for (const p of [s.title, ...s.paragraphs]) {
        expect(mobile, `legal-document.ts debe contener «${p}»`).toContain(p);
      }
    }
  });
});
