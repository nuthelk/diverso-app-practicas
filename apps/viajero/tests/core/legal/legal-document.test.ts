import { LegalDocument, LEGAL_VERSION } from '@/core/legal/legal-document';

/**
 * Los documentos legales deben describir los pagos como son hoy (Wompi en modo de prueba) y los datos
 * que pide la app (desde T19: fecha de nacimiento, documento y foto de perfil, OK-9), y llevar la
 * misma versión que el panel y la función SQL `version_documentos_legales()` (la del panel lo
 * comprueba leyendo este archivo y las migraciones).
 */
function texts(id: string): string {
  const d = LegalDocument.byId(id)!;
  return d.sections.flatMap((s) => [s.title, ...s.paragraphs]).join('\n');
}

/** Texto de la sección de la política de datos cuyo título empieza por [title]. */
function privacySection(title: string): string {
  const s = LegalDocument.byId('privacidad')!.sections.find((x) => x.title.startsWith(title));
  if (s === undefined) throw new Error(`No hay sección «${title}»`);
  return [s.title, ...s.paragraphs].join('\n');
}

test('versión vigente: v3-2026-11 (la política de datos nombra fecha de nacimiento, documento y foto)', () => {
  expect(LEGAL_VERSION).toBe('v3-2026-11');
});

test('la política de datos cita la versión vigente', () => {
  expect(texts('privacidad')).toContain(`Versión ${LEGAL_VERSION}.`);
});

test('ningún documento dice que los pagos son simulados', () => {
  for (const id of ['privacidad', 'terminos-viajeros', 'terminos-agencias']) {
    expect(texts(id).toLowerCase()).not.toContain('simulad');
  }
});

test('viajeros: Wompi en modo de prueba, sin cobro de dinero real', () => {
  const t = texts('terminos-viajeros');
  expect(t).toContain('Wompi');
  expect(t).toContain('modo de prueba');
  expect(t).toContain('no se cobra dinero real');
  expect(t).not.toContain('Pagos en el piloto');
});

test('agencias: dispersión de prueba que no mueve dinero real', () => {
  const t = texts('terminos-agencias');
  expect(t).toContain('Wompi');
  expect(t).toContain('modo de prueba');
  expect(t).toContain('Dispersión de prueba');
  expect(t).toContain('no mueve dinero real');
});

describe('política de datos: fecha de nacimiento, documento y foto de perfil (OK-9)', () => {
  test('los nombra entre los datos que se tratan, con los tipos de documento que acepta la app', () => {
    const t = privacySection('2.');
    expect(t).toContain('fecha de nacimiento');
    expect(t).toContain('tipo y número de documento de identidad');
    expect(t).toContain('foto de perfil');
    for (const type of ['cédula de ciudadanía', 'cédula de extranjería', 'tarjeta de identidad', 'pasaporte', 'permiso por protección temporal']) {
      expect(t).toContain(type);
    }
  });

  test('la foto es opcional y no se usa como dato biométrico; los menores necesitan la autorización de su representante', () => {
    const t = privacySection('2.');
    expect(t).toContain('la foto de perfil es opcional');
    expect(t).toContain('biométrica');
    expect(t).toContain('representante legal');
    expect(t).toContain('artículo 7 de la Ley 1581 de 2012');
    // Con la tarjeta de identidad la app puede recibir datos de menores: ya no se puede decir que no.
    expect(texts('privacidad')).not.toContain('ni datos de menores de edad');
  });

  test('finalidad: el seguro de viaje y la lista de viajeros de la salida, por eso son obligatorios para pagar', () => {
    const t = privacySection('3.');
    expect(t).toContain('seguro de viaje');
    expect(t).toContain('lista de viajeros de la salida');
    expect(t).toContain('obligatorios para pagar');
  });

  test('quién los ve: el titular; la agencia, solo los de sus viajeros y cuando el panel lo permita; la foto, nadie más', () => {
    const t = privacySection('4.');
    expect(t).toContain('4. Quién ve tus datos');
    expect(t).toContain('solo los ves tú');
    expect(t).toContain('Cuando el panel de agencias lo permita');
    expect(t).toContain('solo de los viajeros de sus propias salidas');
    expect(t).toContain('La foto de perfil no se comparte con las agencias');
  });

  test('derechos de la Ley 1581 y cómo corregir cada dato', () => {
    const t = privacySection('5.');
    expect(t).toContain('Conocer, actualizar y rectificar tus datos');
    expect(t).toContain('Tu foto la cambias o la quitas desde tu perfil');
    expect(t).toContain('rectificar tu fecha de nacimiento o tu documento');
  });

  test('conservación: almacenamiento privado, enlaces que vencen en una hora, supresión salvo deber legal', () => {
    const t = privacySection('7.');
    expect(t).toContain('almacenamiento privado');
    expect(t).toContain('vence en una hora');
    expect(t).toContain('se conservan mientras tu cuenta esté activa');
    expect(t).toContain('obligación legal');
  });

  test('avisa que un cambio de fondo pide aceptar de nuevo', () => {
    expect(privacySection('8.')).toContain('te pediremos aceptarla de nuevo');
  });
});

test('los tres documentos, sus títulos y número de secciones', () => {
  expect(
    LegalDocument.all.map((d) => [d.id, d.title, d.sections.length]),
  ).toEqual([
    ['privacidad', 'Política de tratamiento de datos personales', 8],
    ['terminos-viajeros', 'Términos y condiciones para viajeros', 5],
    ['terminos-agencias', 'Términos y condiciones para agencias', 6],
  ]);
  expect(LegalDocument.byId('privacidad')!.sections.map((s) => s.title)).toEqual([
    '1. Responsable',
    '2. Datos que tratamos',
    '3. Finalidades',
    '4. Quién ve tus datos',
    '5. Derechos del titular',
    '6. Consultas y reclamos',
    '7. Seguridad y conservación',
    '8. Autorización y vigencia',
  ]);
  expect(LegalDocument.byId('no-existe')).toBeNull();
});
