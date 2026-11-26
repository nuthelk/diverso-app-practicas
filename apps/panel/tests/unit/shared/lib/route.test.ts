import { describe, expect, it } from 'vitest';
import { currentRoute } from '@/shared/lib/route';

describe('rutaActual', () => {
  it.each([
    ['http://localhost/#/planes', '/planes'],
    ['http://localhost/#/planes/editar/p-1', '/planes/editar/p-1'],
    ['http://localhost/#/ventas?mes=10', '/ventas'],
    ['http://localhost/#/legal/privacidad#datos', '/legal/privacidad'],
    ['http://localhost/#/', '/'],
    ['http://localhost/', '/'],
    ['http://localhost/#', '/'],
  ])('%s → %s', (url, route) => {
    expect(currentRoute(new URL(url))).toBe(route);
  });
});
