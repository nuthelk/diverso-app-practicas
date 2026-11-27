import { useState } from 'react';
import { RefreshControl, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { AgencySummary, Plan } from '@/core';
import { Grid } from '@/features/catalog/components/Grid';
import { PlanCard } from '@/features/catalog/components/PlanCard';
import { AgencyAvatar, CollapsibleHeader, Icon, NewBadge, pageTitleStyle, SectionLabel, Text, VerifiedBadge } from '@/ui/components';
import { AppInsets, AppText, AppTheme, useTheme } from '@/ui/theme';

import { AgencyCover } from './AgencyParts';

/** Puntaje (★ 4.5 (2) o «Nueva»), ciudad y «N planes» en una línea que se parte si no cabe. */
function AgencyInfo({ agency }: { agency: AgencySummary }) {
  const theme = useTheme();
  const cs = theme.colorScheme;
  const mutedText = { fontSize: AppText.largeCaption, color: cs.onSurfaceVariant };
  return (
    <View style={styles.info}>
      {agency.isNew ? (
        <NewBadge text={agency.ratingText} />
      ) : (
        <View style={styles.infoRow}>
          <Icon name="star_rounded" size={17} color={theme.diverso.gold} />
          <Text style={{ marginLeft: 2, fontSize: AppText.detail, fontWeight: '700', color: cs.onSurface }}>{agency.ratingText}</Text>
          <Text style={[mutedText, { marginLeft: 3 }]}>{`(${agency.reviewsTotal})`}</Text>
        </View>
      )}
      {agency.city !== '' ? (
        <View style={styles.infoRow}>
          <Icon name="location_on_outlined" size={14} color={cs.onSurfaceVariant} />
          <Text style={[mutedText, { marginLeft: 2 }]}>{agency.city}</Text>
        </View>
      ) : null}
      <Text style={mutedText}>{agency.plansText}</Text>
    </View>
  );
}

/**
 * El cuerpo de la página de una agencia cargada (`contenido_agencia.dart`): cabecera colapsable
 * con la portada, logo, nombre, datos, sello, descripción y sus planes (sin botón de comparar).
 */
export function AgencyContent({
  agency,
  plans,
  onRefresh,
  onBack,
}: {
  agency: AgencySummary;
  plans: readonly Plan[];
  onRefresh: () => Promise<void>;
  onBack: () => void;
}) {
  const theme = useTheme();
  const cs = theme.colorScheme;
  const { width } = useWindowDimensions();
  const isGrid = width > AppTheme.bpCompact;
  const [refreshing, setRefreshing] = useState(false);
  const description = agency.description.trim();

  const refresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <CollapsibleHeader
      title={agency.name}
      expandedHeight={220}
      onBack={onBack}
      background={<AgencyCover agency={agency} />}
      scrollViewProps={{
        refreshControl: <RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[cs.primary]} tintColor={cs.primary} />,
        alwaysBounceVertical: true,
      }}
    >
      <View style={styles.block}>
        <View style={styles.row}>
          <AgencyAvatar agency={agency} size={64} />
          <View style={{ width: 14 }} />
          <View style={styles.flex}>
            <Text height={1.1} accessibilityRole="header" style={[pageTitleStyle(cs), { fontSize: AppText.headingXl }]}>
              {agency.name}
            </Text>
            <View style={{ height: 8 }} />
            <AgencyInfo agency={agency} />
          </View>
        </View>
        <View style={{ height: 14 }} />
        <View style={styles.start}>
          <VerifiedBadge />
        </View>
        {description !== '' ? (
          <>
            <View style={{ height: 16 }} />
            <Text height={1.5} style={{ fontSize: AppText.largeBody, color: cs.onSurfaceVariant }}>
              {description}
            </Text>
          </>
        ) : null}
        <View style={{ height: 28 }} />
        <SectionLabel text={`Planes publicados (${plans.length})`} />
      </View>
      {plans.length === 0 ? (
        <View style={styles.empty}>
          <Text>Esta agencia no tiene planes disponibles por ahora.</Text>
        </View>
      ) : (
        <View style={AppInsets.list}>
          {isGrid ? (
            <Grid
              items={plans}
              usableWidth={width - 40}
              keyOf={(p) => p.id}
              render={(p) => <PlanCard plan={p} />}
            />
          ) : (
            plans.map((p) => (
              <View key={p.id} style={AppInsets.betweenCards}>
                <PlanCard plan={p} />
              </View>
            ))
          )}
        </View>
      )}
    </CollapsibleHeader>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  start: { alignItems: 'flex-start' },
  block: { paddingLeft: 22, paddingTop: 20, paddingRight: 22, paddingBottom: 8 },
  empty: { paddingLeft: 22, paddingTop: 8, paddingRight: 22, paddingBottom: 32 },
  infoRow: { flexDirection: 'row', alignItems: 'center' },
  info: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 3 },
});
