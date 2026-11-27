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
import {
  Roboto_400Regular,
  Roboto_500Medium,
  Roboto_600SemiBold,
  Roboto_700Bold,
  Roboto_800ExtraBold,
  Roboto_900Black,
} from '@expo-google-fonts/roboto';
import { useFonts } from 'expo-font';
import { Platform } from 'react-native';

/**
 * Manrope 400–800 (D-d): la fuente de Niebla en TODAS las plataformas. Cada peso queda registrado
 * con su nombre (`Manrope_700Bold`), que es la familia que resuelve `manropeFamily`.
 */
const manrope = {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
};

/** Roboto de la app anterior (solo Android y web, como antes). Se va con su paquete en T20. */
const roboto = {
  Roboto_400Regular,
  Roboto_500Medium,
  Roboto_600SemiBold,
  Roboto_700Bold,
  Roboto_800ExtraBold,
  Roboto_900Black,
};

export const appFonts = {
  ...manrope,
  ...(Platform.OS === 'ios' ? {} : roboto),
  // Íconos: Feather para Niebla; las Material para las pantallas viejas.
  ...Feather.font,
  ...MaterialIcons.font,
  ...MaterialCommunityIcons.font,
};

/**
 * Carga Manrope y las fuentes de íconos. Devuelve `[listas, error]` como `useFonts`; la raíz no
 * debería pintar texto hasta que `listas` sea true (o haya error: entonces RN usa la fuente del
 * sistema).
 */
export function useDiversoFonts(): [boolean, Error | null] {
  return useFonts(appFonts);
}
