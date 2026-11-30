import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, ScreenHeader, StatusMessage } from '@/ui/components';
import { useTheme } from '@/ui/theme';

/** «Volver» + «Confirmar y pagar» de los estados del checkout sin formulario (cargando, error, fecha no disponible). */
export function CheckoutFrame({ children, onBack }: { children: ReactNode; onBack: () => void }) {
  const p = useTheme().palette;
  return (
    <View testID="screen-CheckoutView" style={[styles.screen, { backgroundColor: p.background }]}>
      <ScreenHeader title="Confirmar y pagar" onBack={onBack} />
      {children}
    </View>
  );
}

/**
 * «Fecha no disponible»: la fecha pedida ya no se puede reservar (partió, no es del plan o la agencia
 * la canceló, T5). [message] dice por qué; «Ver fechas del plan» lleva a la ficha recién cargada.
 */
export function DateUnavailable({ message, onSeeDates }: { message: string; onSeeDates: () => void }) {
  return (
    <StatusMessage
      icon="calendar"
      title="Fecha no disponible"
      message={message}
      action={<Button variant="tonal" size="medium" label="Ver fechas del plan" onPress={onSeeDates} />}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
