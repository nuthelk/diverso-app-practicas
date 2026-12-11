import { forgetLoginNotice, leaveLoginNotice, loginNotice } from '@/features/auth/model/login-notice';

/**
 * Aviso para el login que deja otra pantalla antes de cerrar la sesión (T8: «Eliminamos tu cuenta y
 * tus datos personales.»), con el patrón de `between-screens`: estado de módulo, pequeño y que se
 * olvida al leerlo en el login.
 */
afterEach(forgetLoginNotice);

test('sin aviso: null', () => {
  expect(loginNotice()).toBeNull();
});

test('se deja, se puede leer más de una vez (el doble montaje de React) y se olvida', () => {
  leaveLoginNotice('Eliminamos tu cuenta y tus datos personales.');
  expect(loginNotice()).toBe('Eliminamos tu cuenta y tus datos personales.');
  expect(loginNotice()).toBe('Eliminamos tu cuenta y tus datos personales.');

  forgetLoginNotice();
  expect(loginNotice()).toBeNull();
});

test('uno nuevo reemplaza al anterior', () => {
  leaveLoginNotice('uno');
  leaveLoginNotice('dos');
  expect(loginNotice()).toBe('dos');
});
