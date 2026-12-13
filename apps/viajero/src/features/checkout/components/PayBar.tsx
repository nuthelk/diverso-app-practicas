import { StyleSheet, View } from 'react-native';

import { formatCOP, noLineBreaks } from '@/core';
import { useKeyboardHeight } from '@/features/shared/hooks/use-keyboard-height';
import { BottomActionBar, Button, Text } from '@/ui/components';
import { useTheme } from '@/ui/theme';

import { font } from './checkout-type';

const totalType = font(22, '800', 26);
const captionType = font(12, '600');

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
        style={styles.pay}
      />
    </BottomActionBar>
  );
}

const styles = StyleSheet.create({
  // Como en `BookingBar`: si el total y el botón no caben juntos (celular angosto, letra grande), el botón
  // baja a su propia línea y la llena, en vez de cortar el total. Juntos, el total se queda con casi todo
  // lo que sobra (999 a 1) y el botón conserva su ancho, a la derecha.
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  total: { flexGrow: 999, flexShrink: 1 },
  pay: { flexGrow: 1, flexShrink: 1 },
});
