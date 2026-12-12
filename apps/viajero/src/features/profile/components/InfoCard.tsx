import { StyleSheet, View } from 'react-native';

import { Card, Icon, Text, type IconName } from '@/ui/components';
import { manropeFamily, useTheme, type TypeStyle } from '@/ui/theme';

/** 15/800 del título y 13/500/20 del texto (`FinalPerfil`). */
const titleType: TypeStyle = { fontSize: 15, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const bodyType: TypeStyle = { fontSize: 13, fontFamily: manropeFamily('500'), lineHeight: 20, letterSpacing: 0 };

/**
 * Tarjeta de «Confianza» de `FinalPerfil` (compra protegida, tus datos): tarjeta interna (radio 22)
 * con el ícono de 20 en un círculo de 40, el título y el texto en `body`. [tinted]: la sección teñida de
 * la pantalla (`mint`), con el ícono en verde sobre `surface`.
 */
export function InfoCard({ icon, title, body, tinted = false }: { icon: IconName; title: string; body: string; tinted?: boolean }) {
  const p = useTheme().palette;
  return (
    <Card testID="trust-card" variant="inner" style={[styles.card, tinted ? { backgroundColor: p.mint, borderColor: p.mintBorder } : null]}>
      <View testID="trust-card-icon" style={[styles.circle, { backgroundColor: tinted ? p.surface : p.field }]}>
        <Icon name={icon} size={20} color={tinted ? p.onMint : p.ink} />
      </View>
      <View style={styles.text}>
        <Text height={null} style={[titleType, { color: p.ink }]}>
          {title}
        </Text>
        <Text style={[bodyType, { color: p.body }]}>{body}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: 12, padding: 16 },
  circle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0, gap: 4 },
});
