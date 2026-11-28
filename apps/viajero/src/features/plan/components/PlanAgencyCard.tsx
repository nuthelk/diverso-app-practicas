import { useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AgencySummary, type Agency } from '@/core';
import { AppRoutes } from '@/router';
import { AgencyAvatar, Icon, Text } from '@/ui/components';
import { PressableScale } from '@/ui/components/motion';
import { manropeFamily, Radii, useTheme, type TypeStyle } from '@/ui/theme';

const nameType: TypeStyle = { fontSize: 15, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const sealType: TypeStyle = { fontSize: 13, fontFamily: manropeFamily('700'), letterSpacing: 0 };

/**
 * Agencia del plan (`FinalPlan`): tarjeta blanca de radio 20 con el mismo avatar de la lista de
 * agencias (logo o iniciales), el nombre y, si está verificada y con el RNT vigente, «Verificada RNT
 * {n}» en la marca con el escudo; si no, solo «RNT {n}». Abre la página de la agencia.
 */
export function PlanAgencyCard({ agency }: { agency: Agency }) {
  const p = useTheme().palette;
  const router = useRouter();
  const summary = new AgencySummary({ id: agency.id, name: agency.name, city: agency.city, logoUrl: agency.logoUrl });
  const seal = agency.isVerified ? `Verificada RNT ${agency.rntNumber}` : `RNT ${agency.rntNumber}`;
  return (
    <PressableScale
      testID="plan-agency-card"
      accessibilityRole="button"
      accessibilityLabel={`${agency.name}, ${seal}`}
      onPress={() => router.push(AppRoutes.agency(agency.id) as Href)}
      style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}
    >
      <AgencyAvatar agency={summary} size={44} />
      <View testID="plan-agency-card-texts" style={styles.texts}>
        <Text height={null} style={[nameType, { color: p.ink }]}>
          {agency.name}
        </Text>
        <View testID="agency-seal" style={styles.seal}>
          {agency.isVerified ? <Icon name="shield-check" size={14} color={p.brand} /> : null}
          <Text height={null} style={[sealType, styles.shrinkable, { color: agency.isVerified ? p.brand : p.muted }]}>
            {seal}
          </Text>
        </View>
      </View>
      <Icon name="chevron-right" size={20} color={p.muted} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: Radii.photo, borderWidth: 1 },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  seal: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  shrinkable: { flexShrink: 1 },
});
