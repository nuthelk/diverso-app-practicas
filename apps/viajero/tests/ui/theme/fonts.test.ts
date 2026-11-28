import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import { Platform } from 'react-native';

import { appFonts } from '@/ui/theme';

/** Lo que carga `useDiversoFonts` antes de ocultar la splash (D-d). */
describe('appFonts', () => {
  it('trae Manrope 400–800, cada peso con su nombre de familia', () => {
    expect(appFonts).toMatchObject({
      Manrope_400Regular,
      Manrope_500Medium,
      Manrope_600SemiBold,
      Manrope_700Bold,
      Manrope_800ExtraBold,
    });
  });

  it('Manrope también en iOS (antes iOS usaba la fuente del sistema)', () => {
    // Jest corre como iOS (preset de jest-expo): si Manrope dependiera de la plataforma, faltaría aquí.
    expect(Platform.OS).toBe('ios');
    expect(Object.keys(appFonts)).toEqual(expect.arrayContaining(['Manrope_400Regular', 'Manrope_800ExtraBold']));
  });

  it.each(['android', 'web', 'ios'] as const)('sin Roboto (%s): la app vieja la cargaba en Android y web (T20)', (os) => {
    jest.isolateModules(() => {
      const { Platform: platform } = require('react-native') as typeof import('react-native');
      jest.replaceProperty(platform, 'OS', os);
      const { appFonts: fonts } = require('@/ui/theme/fonts') as typeof import('@/ui/theme/fonts');
      expect(Object.keys(fonts).filter((name) => /roboto/i.test(name))).toEqual([]);
      expect(Object.keys(fonts)).toEqual(expect.arrayContaining(['Manrope_400Regular', 'Manrope_800ExtraBold']));
    });
  });

  it('trae las fuentes de íconos: Feather (Niebla) y las Material de las pantallas viejas', () => {
    expect(appFonts).toMatchObject(Feather.font);
    expect(appFonts).toMatchObject(MaterialIcons.font);
    expect(appFonts).toMatchObject(MaterialCommunityIcons.font);
  });
});
