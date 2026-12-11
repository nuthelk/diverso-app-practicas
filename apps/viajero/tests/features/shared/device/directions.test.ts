import { Linking } from 'react-native';

import { DIRECTIONS_FAILED_MESSAGE, directionsUrl, openDirections } from '@/features/shared/device/directions';
import { showSnackbar } from '@/features/shared/components/snackbar';

jest.mock('@/features/shared/components/snackbar', () => ({ showSnackbar: jest.fn() }));

/**
 * «Cómo llegar» al punto de encuentro: la URL de rutas de Google Maps (sin clave de API) con el
 * destino en decimales fijos y la coma codificada (%2C), y abrirla sin romper nada si no se puede.
 */

afterEach(() => {
  jest.restoreAllMocks();
  jest.mocked(showSnackbar).mockClear();
});

describe('directionsUrl', () => {
  test('rutas de Google Maps hasta el punto, con 6 decimales y la coma como %2C', () => {
    expect(directionsUrl({ latitude: 6.2087, longitude: -75.5676 })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=6.208700%2C-75.567600',
    );
  });

  test('redondea a 6 decimales y nunca usa notación científica', () => {
    expect(directionsUrl({ latitude: 6.123456789, longitude: -75.000000449 })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=6.123457%2C-75.000000',
    );
    expect(directionsUrl({ latitude: 0.0000001, longitude: 0 })).toBe('https://www.google.com/maps/dir/?api=1&destination=0.000000%2C0.000000');
  });
});

describe('openDirections', () => {
  test('abre la URL de rutas', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await openDirections({ latitude: 6.2087, longitude: -75.5676 });
    expect(openURL).toHaveBeenCalledWith('https://www.google.com/maps/dir/?api=1&destination=6.208700%2C-75.567600');
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  test('si no se puede abrir, avisa sin lanzar', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No Activity found to handle Intent'));
    await expect(openDirections({ latitude: 6.2087, longitude: -75.5676 })).resolves.toBeUndefined();
    expect(showSnackbar).toHaveBeenCalledWith(DIRECTIONS_FAILED_MESSAGE);
    expect(DIRECTIONS_FAILED_MESSAGE).toBe('No pudimos abrir Google Maps. Busca el punto de encuentro en tu app de mapas.');
  });
});
