import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Alto del teclado abierto (`MediaQuery.viewInsetsOf(context).bottom`), para la barra de abajo que
 * tiene que subir con él (`BottomActionBar keyboardHeight`). Ni iOS ni Android (edge-to-edge desde
 * el SDK 58: la ventana ya NO se achica) le hacen lugar solos; en web no hay teclado del sistema.
 * iOS avisa ANTES (`keyboardWill*`); Android solo emite `keyboardDid*`.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
    const ios = Platform.OS === 'ios';
    const showListener = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) =>
      setHeight(e.endCoordinates.height),
    );
    const hideListener = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setHeight(0));
    return () => {
      showListener.remove();
      hideListener.remove();
    };
  }, []);
  return height;
}
