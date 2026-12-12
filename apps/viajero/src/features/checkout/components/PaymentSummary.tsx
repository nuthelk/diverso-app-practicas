import { StyleSheet, View } from 'react-native';

import { formatCOP, noLineBreaks } from '@/core';
import { Card, Icon, Text } from '@/ui/components';
import { useTheme } from '@/ui/theme';

import { CheckoutSection } from './CheckoutSection';
import { font } from './checkout-type';

const labelType = font(15, '600');
const valueType = font(15, '700');
const totalLabelType = font(15, '800');
const totalType = font(20, '800');
const finalPriceType = font(12, '700');

/** «Resumen» del checkout (`FinalCheckout`): precio por persona, personas y el total a pagar. */
export function PaymentSummary({ pricePerPerson, pax, total }: { pricePerPerson: number; pax: number; total: number }) {
  const p = useTheme().palette;
  return (
    <CheckoutSection title="Resumen">
      <Card testID="payment-summary" variant="inner" style={styles.card}>
        <SummaryLine label="Precio por persona" value={noLineBreaks(formatCOP(pricePerPerson))} />
        <SummaryLine label="Personas" value={String(pax)} />
        <View style={[styles.divider, { backgroundColor: p.divider }]} />
        <View style={[styles.line, styles.baseline]}>
          <Text height={null} style={[totalLabelType, { color: p.ink }]}>
            Total a pagar
          </Text>
          <Text height={null} style={[totalType, { color: p.ink }]}>
            {noLineBreaks(formatCOP(total))}
          </Text>
        </View>
        <View style={styles.finalPrice}>
          <Icon name="lock" size={14} color={p.inkSecondary} />
          <Text height={null} style={[finalPriceType, { color: p.inkSecondary }]}>
            Precio final, sin cargos ocultos
          </Text>
        </View>
      </Card>
    </CheckoutSection>
  );
}

function SummaryLine({ label, value }: { label: string; value: string }) {
  const p = useTheme().palette;
  return (
    <View style={styles.line}>
      <Text height={null} style={[labelType, { color: p.body }]}>
        {label}
      </Text>
      <Text height={null} style={[valueType, { color: p.ink }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 10 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  baseline: { alignItems: 'baseline' },
  divider: { height: 1 },
  finalPrice: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
