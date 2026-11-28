import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/ui/components';
import { useTheme } from '@/ui/theme';

import { font } from './checkout-type';

const titleType = font(16, '800');

/** Sección del checkout («Personas», «Pago», «Resumen»): encabezado 16/800 y 8 hasta su contenido. */
export function CheckoutSection({ title, children }: { title: string; children: ReactNode }) {
  const p = useTheme().palette;
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" height={null} style={[titleType, { color: p.ink }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
});
