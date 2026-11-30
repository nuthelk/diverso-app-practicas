import { describe, expect, it } from 'vitest';
import { backDestination } from '@/features/legal/model/back';

describe('destinoVolver', () => {
  it('con historial en la pestaña vuelve atrás, haya o no sesión', () => {
    expect(backDestination(2, false)).toBe('back');
    expect(backDestination(5, true)).toBe('back');
  });

  it('en una pestaña nueva (sin historial) sin sesión va a iniciar sesión', () => {
    expect(backDestination(1, false)).toBe('/login');
    expect(backDestination(0, false)).toBe('/login');
  });

  it('en una pestaña nueva con sesión va al resumen', () => {
    expect(backDestination(1, true)).toBe('/dashboard');
  });
});
