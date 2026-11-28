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
import { useFonts } from 'expo-font';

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

export const appFonts = {
  ...manrope,
  // Íconos: Feather y MaterialCommunityIcons (Niebla); MaterialIcons para los dos nombres viejos que quedan.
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
