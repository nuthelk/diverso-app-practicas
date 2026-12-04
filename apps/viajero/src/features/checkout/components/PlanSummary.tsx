import { StyleSheet, View } from 'react-native';

import { formatLongDate, type Plan, type PlanDate } from '@/core';
import { Card, Icon, Text } from '@/ui/components';
import { PlanPhoto } from '@/ui/components/plan';
import { Radii, useTheme } from '@/ui/theme';

import { font } from './checkout-type';

const PHOTO = 84;
const titleType = font(16, '800', 20);
const metaType = font(13, '600');

/**
 * Cabecera del checkout (`FinalCheckout`): tarjeta de radio 24 con la foto de 84 (radio 18; sin foto,
 * el emoji de la categoría), el título 16/800, «martes 8 de diciembre de 2026, Guatapé» y el punto de
 * encuentro con su pin.
 */
export function PlanSummary({ plan, planDate }: { plan: Plan; planDate: PlanDate }) {
  const p = useTheme().palette;
  return (
    <Card testID="checkout-plan-summary" variant="inner" style={styles.card}>
      <View testID="checkout-plan-photo" style={styles.photo}>
        <PlanPhoto uri={plan.mainPhoto} category={plan.category} size="card" />
      </View>
      <View style={styles.texts}>
        <Text height={null} numberOfLines={2} style={[titleType, { color: p.ink }]}>
          {plan.title}
        </Text>
        <Text height={null} style={[metaType, { color: p.muted }]}>
          {`${formatLongDate(planDate.date)}, ${plan.destination}`}
        </Text>
        {plan.meetingPoint !== '' ? (
          <View style={styles.meetingPoint}>
            <Icon name="map-pin" size={14} color={p.muted} />
            <Text height={null} numberOfLines={2} style={[metaType, styles.flexible, { color: p.muted }]}>
              {plan.meetingPoint}
            </Text>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: 12, padding: 10, borderRadius: Radii.compactCard },
  photo: { width: PHOTO, height: PHOTO, borderRadius: Radii.field, overflow: 'hidden' },
  texts: { flex: 1, minWidth: 0, gap: 4, paddingTop: 2 },
  meetingPoint: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  flexible: { flex: 1, minWidth: 0 },
});
