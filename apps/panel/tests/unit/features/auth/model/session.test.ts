import { describe, expect, it } from 'vitest';
import { sessionRedirect } from '@/features/auth/model/session';

describe('redireccionSesion', () => {
  describe('sin sesión', () => {
    it.each(['/dashboard', '/planes', '/planes/nuevo', '/admin', '/consentimiento', '/', '/loginx', '/registrox', '/legal'])(
      'manda %s a /login',
      (path) => {
        expect(sessionRedirect(path, null)).toBe('/login');
      },
    );

    it('trata el userId vacío como sin sesión', () => {
      expect(sessionRedirect('/dashboard', '')).toBe('/login');
    });

    it.each(['/login', '/registro', '/starter', '/legal/terminos', '/legal/'])('deja pasar la ruta pública %s', (path) => {
      expect(sessionRedirect(path, null)).toBeNull();
    });
  });

  describe('con sesión', () => {
    it('manda /login a /starter', () => {
      expect(sessionRedirect('/login', 'u-1')).toBe('/starter');
    });

    it('manda /registro a /starter, como el login', () => {
      expect(sessionRedirect('/registro', 'u-1')).toBe('/starter');
    });

    it.each(['/dashboard', '/starter', '/legal/terminos', '/planes/editar/x', '/', '/login/otro', '/registro/otro'])(
      'no redirige %s',
      (path) => {
        expect(sessionRedirect(path, 'u-1')).toBeNull();
      },
    );
  });
});
