import { processColor } from 'react-native';

import { mixColor } from '@/ui/components/motion';

/**
 * Fundido de color para estilos animados: en reposo devuelve el token EXACTO (el mismo string de la
 * paleta, no un `rgba(…)` recalculado) y en el medio interpola.
 */
describe('mixColor', () => {
  it('en 0 y en 1 devuelve los colores tal cual', () => {
    expect(mixColor(0, '#FFFFFF', '#10261D')).toBe('#FFFFFF');
    expect(mixColor(1, '#FFFFFF', '#10261D')).toBe('#10261D');
  });

  it('fuera de [0, 1] se queda en el extremo (una curva con rebase no inventa colores)', () => {
    expect(mixColor(-0.2, '#FFFFFF', '#10261D')).toBe('#FFFFFF');
    expect(mixColor(1.1, '#FFFFFF', '#10261D')).toBe('#10261D');
  });

  it('en el medio, un color intermedio', () => {
    const middle = processColor(mixColor(0.5, '#000000', '#FFFFFF')) as number;
    expect(middle).not.toBe(processColor('#000000'));
    expect(middle).not.toBe(processColor('#FFFFFF'));
  });
});
