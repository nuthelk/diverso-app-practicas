import { ScrollView, StyleSheet } from 'react-native';

import { Skeleton } from '@/ui/components';
import { Radii } from '@/ui/theme';

/** Alto aproximado de una tarjeta de `FinalReservas` (foto 118 + cuerpo + pie). */
const CARD_HEIGHT = 236;

/** Tres tarjetas de relleno mientras carga «Mis reservas», con el radio y la separación de la lista. */
export function BookingsSkeleton() {
  return (
    <ScrollView contentContainerStyle={styles.list} scrollEnabled={false}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} height={CARD_HEIGHT} radius={Radii.listCard} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { paddingTop: 2, paddingHorizontal: 16, gap: 14 },
});
