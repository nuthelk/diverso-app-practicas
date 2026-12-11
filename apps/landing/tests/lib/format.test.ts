import { describe, expect, it } from 'vitest';
import { formatCOP } from '@/lib/format';

describe('formatCOP', () => {
  it('separa los miles con punto y deja un espacio tras el signo', () => {
    expect(formatCOP(1234000)).toBe('$ 1.234.000');
    expect(formatCOP(290000)).toBe('$ 290.000');
    expect(formatCOP(0)).toBe('$ 0');
  });

  it('redondea los valores intermedios de la animación', () => {
    expect(formatCOP(289999.6)).toBe('$ 290.000');
  });
});
