import { BASE_TEXT_STYLE, manropeFamily, resolveTextStyle, tracking, TypeScale } from '@/ui/theme';

describe('Manrope por peso (todas las plataformas, D-d)', () => {
  it('cada peso usa su propio archivo de Manrope', () => {
    expect(manropeFamily('400')).toBe('Manrope_400Regular');
    expect(manropeFamily('500')).toBe('Manrope_500Medium');
    expect(manropeFamily('600')).toBe('Manrope_600SemiBold');
    expect(manropeFamily('700')).toBe('Manrope_700Bold');
    expect(manropeFamily('800')).toBe('Manrope_800ExtraBold');
    expect(manropeFamily('bold')).toBe('Manrope_700Bold');
    expect(manropeFamily('normal')).toBe('Manrope_400Regular');
    expect(manropeFamily(undefined)).toBe('Manrope_400Regular');
  });

  it('solo se cargan 400–800: lo más fino cae a 400 y el 900 de la app vieja a 800', () => {
    expect(manropeFamily('300')).toBe('Manrope_400Regular');
    expect(manropeFamily('100')).toBe('Manrope_400Regular');
    expect(manropeFamily('900')).toBe('Manrope_800ExtraBold');
    expect(manropeFamily('black')).toBe('Manrope_800ExtraBold');
  });
});

describe('tracking (letter-spacing de CSS en em → px de RN)', () => {
  it('−0,02 em × 28 = −0,56 px; −0,01 em × 19 = −0,19 px; 0 queda 0', () => {
    expect(tracking(-0.02, 28)).toBe(-0.56);
    expect(tracking(-0.01, 19)).toBe(-0.19);
    expect(tracking(0, 15)).toBe(0);
  });
});

/** La escala del mockup (S2): tamaño/peso/interlínea/tracking, ya resuelta para RN. */
describe('TypeScale', () => {
  it('cada estilo con su tamaño, familia, interlínea y tracking en px', () => {
    expect(TypeScale).toEqual({
      display: { fontSize: 30, fontFamily: 'Manrope_800ExtraBold', lineHeight: 36, letterSpacing: -0.6 },
      screenTitle: { fontSize: 28, fontFamily: 'Manrope_800ExtraBold', lineHeight: 36, letterSpacing: -0.56 },
      planTitle: { fontSize: 26, fontFamily: 'Manrope_800ExtraBold', lineHeight: 31, letterSpacing: -0.52 },
      headline: { fontSize: 24, fontFamily: 'Manrope_800ExtraBold', lineHeight: 30, letterSpacing: -0.48 },
      sheetTitle: { fontSize: 22, fontFamily: 'Manrope_800ExtraBold', letterSpacing: 0 },
      sectionTitle: { fontSize: 19, fontFamily: 'Manrope_800ExtraBold', lineHeight: 24, letterSpacing: -0.19 },
      subtitle: { fontSize: 17, fontFamily: 'Manrope_800ExtraBold', letterSpacing: 0 },
      cardTitle: { fontSize: 16, fontFamily: 'Manrope_800ExtraBold', lineHeight: 21, letterSpacing: 0 },
      body: { fontSize: 15, fontFamily: 'Manrope_500Medium', lineHeight: 23, letterSpacing: 0 },
      label: { fontSize: 15, fontFamily: 'Manrope_700Bold', letterSpacing: 0 },
      chip: { fontSize: 14, fontFamily: 'Manrope_700Bold', letterSpacing: 0 },
      tabLabel: { fontSize: 14, fontFamily: 'Manrope_800ExtraBold', letterSpacing: 0 },
      meta: { fontSize: 13, fontFamily: 'Manrope_600SemiBold', letterSpacing: 0 },
      caption: { fontSize: 12, fontFamily: 'Manrope_600SemiBold', letterSpacing: 0 },
      dateBoxSmall: { fontSize: 10, fontFamily: 'Manrope_800ExtraBold', lineHeight: 12, letterSpacing: 0 },
    });
  });

  it('ningún estilo lleva fontWeight: el peso lo da el archivo (sin negritas sintéticas)', () => {
    for (const style of Object.values(TypeScale)) {
      expect(style).not.toHaveProperty('fontWeight');
    }
  });
});

/**
 * Lo que hereda TODO texto (`BASE_TEXT_STYLE`, el bodyMedium de Flutter, + el color del tema): altura y
 * letter-spacing se heredan aunque el sitio cambie el tamaño. La familia es Manrope del peso pedido
 * en todas las plataformas.
 */
describe('resolveTextStyle', () => {
  const base = { ...BASE_TEXT_STYLE, color: '#10261D' };

  it('la base: 14, 400, interlínea ×1.43 y letter-spacing 0.25 (el bodyMedium de Flutter)', () => {
    expect(BASE_TEXT_STYLE).toEqual({ fontSize: 14, fontWeight: '400', height: 1.43, letterSpacing: 0.25 });
  });

  it('texto sin estilo: Manrope 400, 14, lineHeight 14×1.43, letterSpacing 0.25, color por defecto', () => {
    const r = resolveTextStyle({ base });
    expect(r.fontSize).toBe(14);
    expect(r.lineHeight).toBeCloseTo(20.02, 5);
    expect(r.letterSpacing).toBe(0.25);
    expect(r.color).toBe('#10261D');
    expect(r.fontFamily).toBe('Manrope_400Regular');
  });

  it('un tamaño propio hereda altura 1.43 y letterSpacing 0.25; el peso elige el archivo', () => {
    const r = resolveTextStyle({ base, style: { fontSize: 13, fontWeight: '700' } });
    expect(r.lineHeight).toBeCloseTo(13 * 1.43, 5);
    expect(r.letterSpacing).toBe(0.25);
    expect(r.fontFamily).toBe('Manrope_700Bold');
    // Un fontWeight encima de un archivo de un solo peso sintetiza negritas (Android y web).
    expect(r.fontWeight).toBeUndefined();
  });

  it('altura explícita (TextStyle.height) y altura natural (null)', () => {
    const withHeight = resolveTextStyle({ base, style: { fontSize: 28 }, height: 1.1 });
    expect(withHeight.lineHeight).toBeCloseTo(30.8, 5);
    const natural = resolveTextStyle({ base, height: null });
    expect(natural.lineHeight).toBeUndefined();
  });

  it('un lineHeight explícito gana', () => {
    const r = resolveTextStyle({ base, style: { lineHeight: 18 } });
    expect(r.lineHeight).toBe(18);
  });

  it('un estilo de TypeScale se aplica tal cual (tracking propio, sin heredar 0.25)', () => {
    const r = resolveTextStyle({ base, style: TypeScale.screenTitle });
    expect(r.fontFamily).toBe('Manrope_800ExtraBold');
    expect(r.letterSpacing).toBe(-0.56);
    expect(r.lineHeight).toBe(36);
    expect(r.fontWeight).toBeUndefined();
  });

  it('una familia explícita (monospace) se respeta con su peso', () => {
    const r = resolveTextStyle({ base, style: { fontFamily: 'monospace', fontWeight: '700' } });
    expect(r.fontFamily).toBe('monospace');
    expect(r.fontWeight).toBe('700');
  });
});
