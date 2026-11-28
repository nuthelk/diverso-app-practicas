import { StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/ui/components';
import { Radii, useTheme } from '@/ui/theme';

import { font } from './checkout-type';

const textType = font(14, '600', 20);

/**
 * Caja de error del checkout con el mensaje del view model (sin mockup; `dangerContainer` como el
 * estado «Cancelada»). Es una sola parada del lector de pantalla y se anuncia como alerta.
 */
export function PaymentErrorNotice({ message }: { message: string }) {
  const p = useTheme().palette;
  return (
    <View accessible accessibilityRole="alert" style={[styles.box, { backgroundColor: p.dangerContainer }]}>
      <Icon name="alert-circle" size={20} color={p.onDangerContainer} />
      <Text height={null} style={[textType, styles.text, { color: p.onDangerContainer }]}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: Radii.field,
  },
  text: { flex: 1, minWidth: 0 },
});
