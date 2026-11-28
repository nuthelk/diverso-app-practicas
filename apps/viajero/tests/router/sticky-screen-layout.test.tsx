import { render, screen } from '@testing-library/react-native';
import { Text, View } from 'react-native';

import { StickyScreenLayout } from '@/router/StickyScreenLayout';

/**
 * Las pantallas de acceso y el consentimiento no cargan datos protegidos: una vez a la vista, el
 * guard no las cambia por el fondo vacío al sacarlas (D-l, T21). Se quedan montadas hasta que la
 * navegación las quita, así la pantalla siguiente entra con su fundido ENCIMA (del abanico, o de
 * «Antes de continuar») y no queda ningún cuadro vacío entre las dos. Si nunca estuvo a la vista (un
 * enlace a `/login` con sesión) no se monta.
 */

const content = <Text testID="login">login</Text>;
const placeholder = <View testID="empty" />;

test('a la vista muestra la pantalla', async () => {
  await render(
    <StickyScreenLayout visible placeholder={placeholder}>
      {content}
    </StickyScreenLayout>,
  );
  expect(screen.getByTestId('login')).toBeOnTheScreen();
});

test('si el guard la saca (deja de estar a la vista) sigue montada, no pasa al fondo vacío', async () => {
  const { rerender } = await render(
    <StickyScreenLayout visible placeholder={placeholder}>
      {content}
    </StickyScreenLayout>,
  );
  await rerender(
    <StickyScreenLayout visible={false} placeholder={placeholder}>
      {content}
    </StickyScreenLayout>,
  );
  expect(screen.getByTestId('login')).toBeOnTheScreen();
  expect(screen.queryByTestId('empty')).toBeNull();
});

test('si nunca estuvo a la vista no se monta (no asoma en un arranque con sesión)', async () => {
  const { rerender } = await render(
    <StickyScreenLayout visible={false} placeholder={placeholder}>
      {content}
    </StickyScreenLayout>,
  );
  expect(screen.queryByTestId('login')).toBeNull();
  expect(screen.getByTestId('empty')).toBeOnTheScreen();

  await rerender(
    <StickyScreenLayout visible placeholder={placeholder}>
      {content}
    </StickyScreenLayout>,
  );
  expect(screen.getByTestId('login')).toBeOnTheScreen();
});
