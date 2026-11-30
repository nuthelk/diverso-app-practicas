import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/ui/components';
import { useTheme } from '@/ui/theme';

import type { ItineraryPreview } from '../confirmation-text';
import { font } from './checkout-type';

const titleType = font(16, '800');
const timeType = font(13, '800');
const activityType = font(14, '600', 20);
const moreType = font(13, '700');

/**
 * Itinerario inmediato de la confirmación (`FinalConfirmacion`, Anexo 6): «Itinerario», los primeros
 * pasos con la hora 13/800 de la marca en una columna de 44 y, si hay más, «+ N pasos más en la app».
 */
export function ConfirmedItinerary({ preview }: { preview: ItineraryPreview }) {
  const p = useTheme().palette;
  return (
    <Card testID="confirmed-itinerary" variant="inner" style={styles.card}>
      <Text accessibilityRole="header" height={null} style={[titleType, styles.title, { color: p.ink }]}>
        Itinerario
      </Text>
      {preview.steps.map((step, i) => (
        <View key={`${i}-${step.time}`} style={styles.step}>
          <Text height={null} style={[timeType, styles.time, { color: p.brand }]}>
            {step.time}
          </Text>
          <Text height={null} style={[activityType, styles.activity, { color: p.ink }]}>
            {step.activity}
          </Text>
        </View>
      ))}
      {preview.moreLabel !== null ? (
        <Text height={null} style={[moreType, { color: p.muted }]}>
          {preview.moreLabel}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16 },
  title: { marginBottom: 12 },
  step: { flexDirection: 'row', gap: 12, minHeight: 40 },
  time: { width: 44, paddingTop: 1 },
  activity: { flex: 1, minWidth: 0, paddingBottom: 12 },
});
