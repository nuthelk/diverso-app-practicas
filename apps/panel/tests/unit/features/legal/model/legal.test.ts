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
  it('es la v4-2026-12 (la política ya habla de acompañantes, menores y el contacto de emergencia)', () => {
    expect(LEGAL_VERSION).toBe('v4-2026-12');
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
    expect(t).toContain('de los viajeros de sus propias salidas');
  });

  it('v4: pide los datos de los acompañantes y el contacto de emergencia, con los párrafos del contrato', () => {
    const t = texts('privacidad');
    for (const p of [
      'Acompañantes: si reservas para varias personas, te pedimos de cada acompañante el nombre completo, la fecha de nacimiento, el tipo y número de documento, el celular (opcional para menores de edad) y un celular de contacto de emergencia. También te pedimos un celular de contacto de emergencia tuyo.',
      'Al ingresar los datos de tus acompañantes declaras que te autorizaron a compartirlos con Diverso y con la agencia que presta el servicio, o que eres su madre, padre o representante legal si son menores de edad. Los usamos solo para atender la reserva, el seguro de viaje y la lista de viajeros.',
      'Los datos de niñas, niños y adolescentes se tratan respetando sus derechos prevalentes (Ley 1581, art. 7): solo pedimos los indispensables para el viaje y el seguro.',
      'La agencia que presta el servicio ve la fecha de nacimiento, el documento, el celular y el contacto de emergencia de los viajeros de sus propias salidas, incluidos tus acompañantes, solo para el seguro y la lista de viajeros, y deja de verlos 30 días después del viaje. La foto de perfil no se comparte con las agencias.',
    ]) {
      expect(t).toContain(p);
    }
  });

  it('el párrafo de acompañantes va justo después del de «Viajeros, para poder pagar una reserva»', () => {
    const data = DOCUMENTS.privacidad.sections.find((s) => s.title.startsWith('2.'))!.paragraphs;
    const payment = data.findIndex((p) => p.startsWith('Viajeros, para poder pagar una reserva'));
    expect(payment).toBeGreaterThan(-1);
    expect(data[payment + 1]).toMatch(/^Acompañantes: /);
  });

  it('ya no promete la vista de la agencia «cuando el panel lo permita» (el panel ya la tiene)', () => {
    expect(texts('privacidad')).not.toContain('Cuando el panel de agencias lo permita');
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
