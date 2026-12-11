import { Clipboard } from 'react-native';

/**
 * Deja [text] en el portapapeles («Copiar código» de la confirmación).
 *
 * Usa el `Clipboard` del núcleo de React Native: sigue en RN 0.88 (módulo nativo en Android e iOS, y
 * `react-native-web` en web) aunque está deprecado («extracted from react-native core»), y es lo
 * único que copia sin sumar una dependencia nativa ni reconstruir el dev build. En desarrollo avisa
 * una sola vez, al primer uso (el getter de `react-native` corre recién aquí). Cuando se reconstruya
 * el dev build se puede pasar a `expo-clipboard` cambiando solo este archivo.
 */
export function copyText(text: string): void {
  Clipboard.setString(text);
}
