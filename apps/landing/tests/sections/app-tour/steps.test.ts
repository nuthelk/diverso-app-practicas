import { describe, expect, it } from 'vitest';
import { STEPS } from '@/sections/app-tour/steps';

const screens = Object.keys(import.meta.glob('/src/assets/screens/*.png')).map((path) =>
  path.replace(/^.*\//, '').replace(/\.png$/, ''),
);

describe('pasos del recorrido por la app', () => {
  it('son cuatro y siguen el orden del viaje', () => {
    expect(STEPS.map(({ title }) => title)).toEqual(['Explora', 'Compara', 'Reserva y paga', 'Viaja y cuenta cómo te fue']);
  });

  it('cada paso muestra una pantalla distinta', () => {
    expect(new Set(STEPS.map(({ screen }) => screen)).size).toBe(STEPS.length);
  });

  it.each(STEPS.map((step) => [step.title, step] as const))('«%s» tiene su captura, su texto y su texto alternativo', (_title, step) => {
    expect(screens).toContain(step.screen);
    expect(step.text.trim()).not.toBe('');
    expect(step.alt.trim()).not.toBe('');
  });
});
