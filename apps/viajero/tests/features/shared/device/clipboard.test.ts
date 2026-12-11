import { Clipboard } from 'react-native';

import { copyText } from '@/features/shared/device/clipboard';

/**
 * `copyText` deja el texto en el portapapeles con el `Clipboard` del núcleo de React Native (sin
 * dependencias nativas nuevas; en Jest, el mock del preset de RN).
 */
test('copia el texto en el portapapeles', () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  copyText('DIV-ABC123');
  expect(Clipboard.setString).toHaveBeenCalledWith('DIV-ABC123');
});
