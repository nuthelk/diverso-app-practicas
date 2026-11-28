import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DOCUMENTOS, VERSION_LEGAL } from '@/features/legal/model/legal';

// Raíz del repo (el cwd de `npm test` es apps/panel).
const RAIZ = resolve(process.cwd(), '../..');
const leer = (...ruta: string[]) => readFileSync(resolve(RAIZ, ...ruta), 'utf-8');
// Textos legales de la app del viajero (Expo).
const MOVIL = 'apps/viajero/src/core/legal/legal-document.ts';

const textos = (id: keyof typeof DOCUMENTOS) =>
  DOCUMENTOS[id].secciones.flatMap((s) => [s.titulo, ...s.parrafos]).join('\n');

describe('versión de los documentos legales', () => {
  it('es la v3-2026-11 (la política de datos ya nombra fecha de nacimiento, documento y foto de perfil)', () => {
    expect(VERSION_LEGAL).toBe('v3-2026-11');
  });

  it('coincide con la app móvil (legal-document.ts) y con la función SQL version_documentos_legales()', () => {
    const movil = leer(MOVIL);
    expect(movil).toContain(`export const LEGAL_VERSION = '${VERSION_LEGAL}';`);

    // La última migración que redefine la función manda.
    const migraciones = readdirSync(resolve(RAIZ, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort();
    let enSql: string | undefined;
    for (const archivo of migraciones) {
      const sql = leer('supabase/migrations', archivo);
      const m = [...sql.matchAll(/version_documentos_legales\(\)\s*returns text language sql immutable as \$\$ select '([^']+)'::text \$\$/g)];
      if (m.length > 0) enSql = m[m.length - 1][1];
    }
    expect(enSql).toBe(VERSION_LEGAL);
  });
});

describe('política de datos (OK-9)', () => {
  it('nombra la fecha de nacimiento, el documento y la foto de perfil, para qué sirven y quién los ve', () => {
    const t = textos('privacidad');
    expect(t).toContain('fecha de nacimiento');
    expect(t).toContain('tipo y número de documento de identidad');
    expect(t).toContain('foto de perfil');
    expect(t).toContain('seguro de viaje');
    expect(t).toContain('lista de viajeros de la salida');
    expect(t).toContain('solo de los viajeros de sus propias salidas');
  });

  it('es la misma que la de la app móvil (legal-document.ts): títulos y párrafos', () => {
    const movil = leer(MOVIL);
    for (const s of DOCUMENTOS.privacidad.secciones) {
      for (const p of [s.titulo, ...s.parrafos]) {
        expect(movil, `legal-document.ts debe contener «${p}»`).toContain(p);
      }
    }
  });
});

describe('textos de pagos en los términos', () => {
  it('ya no dicen que los pagos son simulados', () => {
    for (const id of Object.keys(DOCUMENTOS) as (keyof typeof DOCUMENTOS)[]) {
      expect(textos(id).toLowerCase()).not.toContain('simulad');
    }
  });

  it('los viajeros leen que pagan con Wompi en modo de prueba y que no se cobra dinero real', () => {
    const t = textos('terminos-viajeros');
    expect(t).toContain('Wompi');
    expect(t).toContain('modo de prueba');
    expect(t).toMatch(/no se cobra dinero real/);
    expect(t).not.toContain('Pagos en el piloto');
  });

  it('las agencias leen que la dispersión de saldos es de prueba y no mueve dinero real', () => {
    const t = textos('terminos-agencias');
    expect(t).toContain('Wompi');
    expect(t).toContain('modo de prueba');
    expect(t).toMatch(/Dispersión de prueba/);
    expect(t).toMatch(/no mueve dinero real/);
  });

  it('el texto de pagos es el mismo que el de la app móvil (legal-document.ts)', () => {
    const movil = leer(MOVIL);
    const parrafos = [
      ...DOCUMENTOS['terminos-viajeros'].secciones.filter((s) => s.titulo.startsWith('5.')).flatMap((s) => [s.titulo, ...s.parrafos]),
      ...DOCUMENTOS['terminos-agencias'].secciones.filter((s) => s.titulo.startsWith('3.')).flatMap((s) => [s.titulo, ...s.parrafos]),
    ];
    for (const p of parrafos) {
      expect(movil, `legal-document.ts debe contener «${p}»`).toContain(p);
    }
  });
});
