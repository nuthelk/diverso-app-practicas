import { StyleSheet, View } from 'react-native';

import { noLineBreaks, type CancellationPreview } from '@/core';
import { Button, Icon, Text } from '@/ui/components';
import { BottomSheet } from '@/ui/components/motion';
import { manropeFamily, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { cancellationPolicyText, previewRefunds } from '../model/booking-format';

const refundType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('600'), lineHeight: 21, letterSpacing: 0 };

export interface CancelBookingSheetProps {
  visible: boolean;
  code: string;
  /** Lo que daría la política si se cancela AHORA (`vista_previa_cancelacion`). */
  preview: CancellationPreview;
  /** «Mantener», el velo, el back de Android o el arrastre: no se cancela. */
  onKeep: () => void;
  /** «Sí, cancelar». */
  onConfirm: () => void;
  /** Terminó de salir (para soltar sus datos). */
  onClosed?: () => void;
}

/**
 * Hoja «¿Cancelar reserva?» (`FinalReservaDetalle`, reemplaza al diálogo de antes): el código, el
 * reembolso que daría la política ANTES de confirmar (en una caja `tonal` con el ícono de devolver;
 * en `dangerContainer` si no devuelve nada) y «Mantener» / «Sí, cancelar» de 54. La comparten «Mis
 * reservas» y el detalle por `useBookingActions`. El velo se llama «Mantener la reserva».
 */
export function CancelBookingSheet({ visible, code, preview, onKeep, onConfirm, onClosed }: CancelBookingSheetProps) {
  const p = useTheme().palette;
  const refunds = previewRefunds(preview);
  const box = refunds ? { background: p.tonal, content: p.onMint } : { background: p.dangerContainer, content: p.onDangerContainer };
  return (
    <BottomSheet
      testID="cancel-booking-sheet"
      visible={visible}
      onClose={onKeep}
      onClosed={onClosed}
      title="¿Cancelar reserva?"
      dismissLabel="Mantener la reserva"
    >
      <Text style={[TypeScale.body, { color: p.body }]}>
        {`La reserva ${code} se cancelará y los cupos volverán a estar disponibles.`}
      </Text>
      <View testID="cancel-booking-refund" style={[styles.refund, { backgroundColor: box.background }]}>
        <Icon name={refunds ? 'rotate-ccw' : 'alert-circle'} size={20} color={box.content} style={styles.refundIcon} />
        <Text style={[refundType, styles.refundText, { color: box.content }]}>{noLineBreaks(cancellationPolicyText(preview))}</Text>
      </View>
      <View style={styles.actions}>
        <Button variant="outline" size="medium" label="Mantener" onPress={onKeep} style={styles.action} />
        <Button variant="danger" size="medium" label="Sí, cancelar" onPress={onConfirm} style={styles.action} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  refund: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: 16 },
  refundIcon: { marginTop: 1 },
  refundText: { flex: 1, minWidth: 0 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  action: { flex: 1, paddingHorizontal: 12 },
});
