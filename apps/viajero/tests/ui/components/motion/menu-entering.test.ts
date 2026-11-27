import { menuEntering } from '@/ui/components/motion';

/**
 * Entrada de los menús desplegables (`fdMenu` de `FinalDatos`, el menú de la foto de `FinalPerfil`):
 * de opacidad 0, 6 px más arriba y al 97 % a su lugar. La comparten el tipo de documento (T17) y
 * «Cambiar foto» (T18).
 */
test('arranca transparente, 6 px arriba y al 97 %', () => {
  const animation = menuEntering({} as never);
  expect(animation.initialValues).toEqual({ opacity: 0, transform: [{ translateY: -6 }, { scale: 0.97 }] });
});
