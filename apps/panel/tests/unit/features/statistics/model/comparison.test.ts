import { describe, expect, it } from 'vitest';
import { decimalChange, deltaAmount, percentChange, pointsChange, type Change } from '@/features/statistics/model/comparison';
import { compactCop, percentText, spokenCop } from '@/features/statistics/model/format';

/** Como lo lee la persona: el espacio duro del formato es un espacio. */
const plain = (s: string) => s.replace(/\xa0/g, ' ');
/** El cambio con su texto como lo lee la persona. */
const shown = (c: Change) => ({ ...c, text: plain(c.text) });

describe('cifras de dinero abreviadas', () => {
  it('millones con un decimal (sin «,0»), miles con «mil» y lo demás en pesos', () => {
    expect(plain(compactCop(46_120_000))).toBe('$46,1 M');
    expect(plain(compactCop(12_000_000))).toBe('$12 M');
    expect(plain(compactCop(1_000_000))).toBe('$1 M');
    expect(plain(compactCop(450_400))).toBe('$450 mil');
    expect(plain(compactCop(999_600))).toBe('$1 M');
    expect(plain(compactCop(900))).toBe('$900');
    expect(plain(compactCop(0))).toBe('$0');
  });

  it('dichas en palabras para el lector de pantalla', () => {
    expect(spokenCop(46_120_000)).toBe('46,1 millones de pesos');
    expect(spokenCop(1_000_000)).toBe('1 millón de pesos');
    expect(spokenCop(450_400)).toBe('450 mil pesos');
    expect(spokenCop(900)).toBe('900 pesos');
    expect(spokenCop(0)).toBe('0 pesos');
  });

  it('un porcentaje entero, con espacio antes del signo', () => {
    expect(plain(percentText(0.634))).toBe('63 %');
    expect(plain(percentText(0))).toBe('0 %');
    expect(plain(percentText(1))).toBe('100 %');
  });
});

describe('cambio porcentual frente al período anterior', () => {
  it('sube o baja con su signo y el porcentaje redondeado', () => {
    expect(shown(percentChange(118, 100))).toEqual({ trend: 'up', text: '+18 %' });
    expect(shown(percentChange(95, 100))).toEqual({ trend: 'down', text: '−5 %' });
    expect(shown(percentChange(142, 127))).toEqual({ trend: 'up', text: '+12 %' });
  });

  it('igual (o menos de medio punto) es «Sin cambio»', () => {
    expect(shown(percentChange(100, 100))).toEqual({ trend: 'flat', text: 'Sin cambio' });
    expect(shown(percentChange(1002, 1000))).toEqual({ trend: 'flat', text: 'Sin cambio' });
    expect(shown(percentChange(0, 0))).toEqual({ trend: 'none', text: '—' });
  });

  it('sin nada antes (0 o sin dato) no hay con qué comparar: «—», sin dividir por cero', () => {
    expect(shown(percentChange(50, 0))).toEqual({ trend: 'none', text: '—' });
    expect(shown(percentChange(50, null))).toEqual({ trend: 'none', text: '—' });
    expect(shown(percentChange(null, 10))).toEqual({ trend: 'none', text: '—' });
  });

  it('caer a cero es −100 %', () => {
    expect(shown(percentChange(0, 10))).toEqual({ trend: 'down', text: '−100 %' });
  });
});

describe('cambio en puntos (tasas)', () => {
  it('la diferencia de dos tasas en puntos porcentuales', () => {
    expect(shown(pointsChange(0.63, 0.58))).toEqual({ trend: 'up', text: '+5 pts' });
    expect(shown(pointsChange(0.07, 0.09))).toEqual({ trend: 'down', text: '−2 pts' });
    expect(shown(pointsChange(0.5, 0.49))).toEqual({ trend: 'up', text: '+1 pt' });
    expect(shown(pointsChange(0.5, 0.502))).toEqual({ trend: 'flat', text: 'Sin cambio' });
  });

  it('sin una de las tasas no hay comparación', () => {
    expect(shown(pointsChange(0.5, null))).toEqual({ trend: 'none', text: '—' });
    expect(shown(pointsChange(null, 0.5))).toEqual({ trend: 'none', text: '—' });
  });
});

describe('cambio con un decimal (calificación)', () => {
  it('la diferencia con un decimal y coma', () => {
    expect(shown(decimalChange(4.5, 4.4))).toEqual({ trend: 'up', text: '+0,1' });
    expect(shown(decimalChange(3.8, 4.4))).toEqual({ trend: 'down', text: '−0,6' });
    expect(shown(decimalChange(4.52, 4.5))).toEqual({ trend: 'flat', text: 'Sin cambio' });
    expect(shown(decimalChange(4.5, null))).toEqual({ trend: 'none', text: '—' });
  });
});

describe('la magnitud del cambio, sin signo', () => {
  it('quita el signo cuando subió o bajó (la flecha y el «Subió»/«Bajó» dicen el sentido)', () => {
    expect(plain(deltaAmount(percentChange(120, 100))!)).toBe('20 %');
    expect(plain(deltaAmount(percentChange(80, 100))!)).toBe('20 %');
    expect(plain(deltaAmount(pointsChange(0.7, 0.62))!)).toBe('8 pts');
    expect(deltaAmount(decimalChange(4.6, 4.5))).toBe('0,1');
  });

  it('sin cambio o sin comparación no hay magnitud', () => {
    expect(deltaAmount(percentChange(100, 100))).toBeNull();
    expect(deltaAmount(percentChange(100, 0))).toBeNull();
  });
});
