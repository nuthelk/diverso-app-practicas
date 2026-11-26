import { describe, expect, it } from 'vitest';
import { currentRoute } from '@/shared/lib/route';
import { redireccionSesion } from '@/features/auth/model/sesion';

describe('guard desde la URL del router por hash', () => {
  it.each([
    ['http://localhost/', null, '/login'],
    ['http://localhost/#/planes', null, '/login'],
    ['http://localhost/#/legal/privacidad', null, null],
    ['http://localhost/#/legal', null, '/login'],
    ['http://localhost/#/starter', null, null],
    ['http://localhost/#/login?x=1', 'u1', '/starter'],
    ['http://localhost/#/planes/editar/p-1', 'u1', null],
  ])('%s con usuario %s → %s', (url, uid, destino) => {
    expect(redireccionSesion(currentRoute(new URL(url)), uid)).toBe(destino);
  });
});
