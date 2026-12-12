import { StyleSheet, View } from 'react-native';

import { Card, Stepper, Text } from '@/ui/components';
import { useTheme } from '@/ui/theme';

import { CheckoutSection } from './CheckoutSection';
import { font } from './checkout-type';

const questionType = font(15, '700');
const spotsType = font(13, '600');

/** «16 cupos disponibles para esta fecha» («1 cupo disponible…» en singular). */
export function availableSpotsLabel(spots: number): string {
  return spots === 1 ? '1 cupo disponible para esta fecha' : `${spots} cupos disponibles para esta fecha`;
}

/**
 * «Personas» (`FinalCheckout`): «¿Cuántos viajan?» con el `Stepper` (− contorneado, + relleno en tinta) y
 * los cupos de la fecha. Qué pasos se habilitan lo decide el view model (`canRemoveTraveler` /
 * `canAddTraveler`): aquí solo se traduce a los límites del `Stepper` (un paso que no se puede dar
 * deja su límite en el valor actual, así con la reserva ya creada los dos quedan deshabilitados).
 */
export function TravelersPicker({
  pax,
  availableSpots,
  maxTravelers,
  canRemove,
  canAdd,
  onChange,
}: {
  pax: number;
  availableSpots: number;
  /** Tope de personas por reserva (`MAX_TRAVELERS`). */
  maxTravelers: number;
  canRemove: boolean;
  canAdd: boolean;
  onChange: (value: number) => void;
}) {
  const p = useTheme().palette;
  const min = canRemove ? 1 : pax;
  const max = canAdd ? Math.max(pax + 1, Math.min(availableSpots, maxTravelers)) : pax;
  return (
    <CheckoutSection title="Personas">
      <Card testID="checkout-travelers" variant="inner" style={styles.card}>
        <View style={styles.row}>
          <Text height={null} style={[questionType, styles.question, { color: p.ink }]}>
            ¿Cuántos viajan?
          </Text>
          <Stepper value={pax} min={min} max={max} onChange={onChange} />
        </View>
        <Text height={null} style={[spotsType, { color: p.muted }]}>
          {availableSpotsLabel(availableSpots)}
        </Text>
      </Card>
    </CheckoutSection>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 14, paddingHorizontal: 16, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  question: { flexShrink: 1 },
});
