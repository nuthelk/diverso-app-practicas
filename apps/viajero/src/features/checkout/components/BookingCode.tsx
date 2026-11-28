import { StyleSheet, View } from 'react-native';

import { IconButton, Text } from '@/ui/components';
import { Radii, tracking, useTheme, withAlpha } from '@/ui/theme';

import { font } from './checkout-type';

const labelType = font(12, '700');
const codeType = font(24, '800', undefined, tracking(0.04, 24));

/**
 * Código de la reserva (`FinalConfirmacion`): tarjeta `inverse` con «Código de reserva» y el código
 * 24/800 (seleccionable) a la izquierda y «Copiar código» a la derecha, un botón redondo de 44 con el
 * velo claro del mockup (`onInverse` al 12 %, que en oscuro también se ve).
 */
export function BookingCode({ code, onCopy }: { code: string; onCopy: () => void }) {
  const p = useTheme().palette;
  return (
    <View testID="booking-code" style={[styles.card, { backgroundColor: p.inverse }]}>
      <View style={styles.texts}>
        <Text height={null} style={[labelType, { color: p.onInverseMuted }]}>
          Código de reserva
        </Text>
        <Text selectable height={null} style={[codeType, { color: p.onInverse }]}>
          {code}
        </Text>
      </View>
      <IconButton
        variant="plain"
        icon="copy"
        iconSize={19}
        iconColor={p.onInverse}
        accessibilityLabel="Copiar código"
        onPress={onCopy}
        style={{ backgroundColor: withAlpha(p.onInverse, 0.12) }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: Radii.innerCard,
  },
  texts: { flex: 1, minWidth: 0, gap: 2 },
});
