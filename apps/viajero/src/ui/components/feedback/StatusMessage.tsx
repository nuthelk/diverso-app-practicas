import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { manropeFamily, monospaceFamily, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { Icon, type IconName } from '../Icon';
import { Text } from '../Text';

const CIRCLE = 56;
const titleType: TypeStyle = { fontSize: 17, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const messageType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('500'), lineHeight: 21, letterSpacing: 0 };

export interface StatusMessageProps {
  icon: IconName;
  title: string;
  message: string;
  /** Causa técnica (excepción cruda) en pequeño, para soporte. */
  details?: string | null;
  /** «Reintentar», «Ir al catálogo»… */
  action?: ReactNode;
  testID?: string;
}

/**
 * Estado vacío o de error Niebla («Sin resultados» de `FinalPlanesAgencia`): ícono 24 en un círculo
 * `tonal` de 56, título 17/800, mensaje 14/500/21 `muted` centrado, detalle técnico opcional y una
 * acción. Es el estado vacío, de error y la 404 de toda la app (el `EmptyState` viejo se borró en T20).
 */
export function StatusMessage({ icon, title, message, details, action, testID }: StatusMessageProps) {
  const p = useTheme().palette;
  return (
    <View testID={testID} style={styles.column}>
      <View style={[styles.circle, { backgroundColor: p.tonal }]}>
        <Icon name={icon} size={24} color={p.muted} />
      </View>
      <Text height={null} accessibilityRole="header" style={[titleType, styles.center, { color: p.ink }]}>
        {title}
      </Text>
      <Text style={[messageType, styles.center, styles.message, { color: p.muted }]}>{message}</Text>
      {details != null ? (
        <Text
          testID="status-message-details"
          height={null}
          style={[
            TypeScale.caption,
            styles.center,
            styles.details,
            { fontFamily: Platform.OS === 'ios' ? monospaceFamily.ios : monospaceFamily.others, color: p.muted },
          ]}
        >
          {details}
        </Text>
      ) : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignItems: 'center', gap: 8, paddingVertical: 48, paddingHorizontal: 24 },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  message: { maxWidth: 320 },
  details: { maxWidth: 340, fontSize: 11, opacity: 0.8 },
  action: { marginTop: 10 },
});
