import { useEffect, useState } from 'react';
import { Keyboard, Platform, StyleSheet, View } from 'react-native';

import { formatCOP, noLineBreaks } from '@/core';
import { BottomActionBar, Button, Text } from '@/ui/components';
import { useTheme } from '@/ui/theme';

import { font } from './checkout-type';

const totalType = font(22, '800', 26);
const captionType = font(12, '600');

/**
 * Alto del teclado (`MediaQuery.viewInsetsOf(context).bottom`). Ni iOS ni Android (edge-to-edge
 * desde el SDK 58: la ventana ya NO se achica) le hacen lugar solos; en web no hay teclado del
 * sistema. iOS avisa ANTES (`keyboardWill*`); Android solo emite `keyboardDid*`.
 */
function useKeyboardHeight(): number {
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

/**
 * Barra inferior del checkout (`FinalCheckout`): el total 22/800, «total por N personas» y «Pagar con
 * Wompi» con el candado. [onPay] null = botón bloqueado; [processing] muestra el progreso en el botón
 * (sin cambiar su ancho) y lo llama «Procesando…». Va DEBAJO del scroll (no encima), así el contenido
 * termina donde empieza la barra; abajo suma el teclado o la barra de gestos.
 */
export function PayBar({
  total,
  pax,
  processing,
  onPay,
}: {
  total: number;
  pax: number;
  processing: boolean;
  onPay: (() => void) | null;
}) {
  const p = useTheme().palette;
  const keyboard = useKeyboardHeight();
  return (
    <BottomActionBar testID="pay-bar" keyboardHeight={keyboard} style={styles.bar}>
      <View style={styles.total}>
        <Text height={null} numberOfLines={1} style={[totalType, { color: p.ink }]}>
          {noLineBreaks(formatCOP(total))}
        </Text>
        <Text height={null} style={[captionType, { color: p.muted }]}>
          {`total por ${pax} ${pax === 1 ? 'persona' : 'personas'}`}
        </Text>
      </View>
      <Button
        label="Pagar con Wompi"
        icon="lock"
        accessibilityLabel={processing ? 'Procesando…' : 'Pagar con Wompi'}
        onPress={onPay ?? undefined}
        disabled={onPay === null && !processing}
        loading={processing}
      />
    </BottomActionBar>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  total: { flex: 1, minWidth: 0 },
});
