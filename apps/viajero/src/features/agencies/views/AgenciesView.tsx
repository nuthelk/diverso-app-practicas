import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDependencies } from '@/composition';
import type { AgencySummary } from '@/core';
import { Grid } from '@/features/catalog/components/Grid';
import { SearchBar } from '@/features/catalog/components/SearchBar';
import { useTabBarClearance } from '@/features/shell/hooks/use-tab-bar-clearance';
import { Button, Skeleton, StatusMessage, Text } from '@/ui/components';
import { Appear, SegmentedControl } from '@/ui/components/motion';
import { AppTheme, manropeFamily, Radii, Stagger, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { AGENCY_SORT_OPTIONS, agencyCountLabel, noAgencyMatchesMessage } from '../model/agency-format';
import { AgencyCard } from '../components/AgencyCard';
import { useAgenciesViewModel } from '../view-models/useAgenciesViewModel';

/** Del borde de arriba al título: los 54 del mockup menos sus 47 de barra de estado. */
const TITLE_TOP = 7;
/** Título → segmentado (106 − 54 − 36) y segmentado → lista (168 − 106 − 48). */
const TITLE_GAP = 16;
const LIST_GAP = 14;
/** Entre tarjetas (`gap: 14px`) y a los lados. */
const CARD_GAP = 14;
const SIDE = 16;
/** Solo entran escalonadas las primeras (las que se ven al llegar); las de abajo ya están. */
const STAGGERED = 6;
/** Alto aproximado de una tarjeta (portada 112 + cuerpo) para el esqueleto. */
const SKELETON_CARD_HEIGHT = 186;

const countType: TypeStyle = { fontSize: 13, fontFamily: manropeFamily('700'), letterSpacing: 0 };

/**
 * Pestaña «Agencias» (`FinalAgencias`): «Agencias» 28/800 con «N verificadas» a la derecha, el buscador
 * de Explorar («Buscar agencia o municipio…», L28) y el segmentado Puntaje / Más planes / Nombre
 * (radios, «Ordenar agencias») fijos arriba; debajo la lista de `AgencyCard`, que entra escalonada (480
 * ms, 14 px, 50 ms por tarjeta) y vuelve a hacerlo al cambiar el orden (otra `key`). Escribir filtra
 * tecla a tecla y no la re-escalona. Ordenar y filtrar es en memoria (el VM), sin volver a consultar. En
 * pantallas anchas (> 640) las tarjetas van en columnas.
 *
 * Buscando, el contador dice «3 de 11 verificadas» (región `polite`: el lector lo anuncia) y, si no
 * queda ninguna, «Sin resultados» con lo buscado y «Limpiar búsqueda». La lista vuelve arriba (sin
 * animar) al cambiar lo buscado: con el scroll de antes, las primeras coincidencias quedaban arriba,
 * fuera de la vista. Arrastrar la lista cierra el teclado y una tarjeta se toca con el teclado abierto.
 *
 * Se puede tirar para recargar aunque la lista esté vacía o haya fallado. Una recarga que falla deja lo
 * que ya se veía (el error solo se muestra sin agencias).
 */
export function AgenciesView() {
  const p = useTheme().palette;
  const insets = useSafeAreaInsets();
  const { catalog } = useDependencies();
  const vm = useAgenciesViewModel({ catalog });
  const { width } = useWindowDimensions();
  const gridWidth = width > AppTheme.bpCompact ? width - SIDE * 2 : null;
  const [refreshing, setRefreshing] = useState(false);
  const { load, setQuery, clearQuery } = vm;
  const tabBarClearance = useTabBarClearance();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  // Lo buscado cambió: la lista (otra) empieza arriba, sin animación.
  const toTop = () => scrollRef.current?.scrollTo({ y: 0, animated: false });
  const search = (text: string) => {
    setQuery(text);
    toTop();
  };
  const clearSearch = () => {
    clearQuery();
    toTop();
  };

  useEffect(() => {
    void load();
  }, [load]);

  // `.finally()` y no `try/finally`: así la vista puede pasar por React Compiler (L10 e).
  const refresh = () => {
    setRefreshing(true);
    return load().finally(() => setRefreshing(false));
  };

  let body: ReactNode;
  if (vm.loading && !vm.hasAgencies) {
    body = <ListSkeleton />;
  } else if (vm.error !== null && !vm.hasAgencies) {
    body = (
      <StatusMessage
        icon="wifi-off"
        title="Sin conexión"
        message={vm.error}
        details={vm.errorDetails}
        action={<Button variant="tonal" size="medium" label="Reintentar" onPress={() => void load()} />}
      />
    );
  } else if (!vm.hasAgencies) {
    body = (
      <StatusMessage
        icon="storefront"
        title="Aún no hay agencias"
        message="Cuando una agencia verificada publique planes, la verás aquí."
      />
    );
  } else if (vm.noMatches) {
    body = (
      <StatusMessage
        icon="search"
        title="Sin resultados"
        message={noAgencyMatchesMessage(vm.query)}
        action={<Button variant="tonal" size="medium" label="Limpiar búsqueda" onPress={clearSearch} />}
      />
    );
  } else {
    body = <AgencyList key={vm.sort} agencies={vm.agencies} gridWidth={gridWidth} />;
  }

  return (
    <View testID="screen-AgenciesView" style={[styles.flex, { backgroundColor: p.background }]}>
      {/* Título + segmentado fuera del scroll: las tarjetas no pasan por encima. */}
      <View testID="agencies-header" style={[styles.header, { paddingTop: insets.top + TITLE_TOP }]}>
        <View style={styles.titleRow}>
          <Text accessibilityRole="header" numberOfLines={1} style={[TypeScale.screenTitle, styles.title, { color: p.ink }]}>
            Agencias
          </Text>
          {vm.hasAgencies ? (
            <Text
              testID="agencies-count"
              height={null}
              numberOfLines={1}
              accessibilityLiveRegion="polite"
              style={[countType, { color: p.muted }]}
            >
              {agencyCountLabel({ shown: vm.agencies.length, total: vm.total, searching: vm.searching })}
            </Text>
          ) : null}
        </View>
        {vm.hasAgencies || vm.loading ? (
          <SearchBar
            testID="agencies-search"
            value={vm.query}
            onChangeText={search}
            onClear={clearSearch}
            returnKeyType="search"
            placeholder="Buscar agencia o municipio…"
            accessibilityLabel="Buscar agencias"
          />
        ) : null}
        {vm.hasAgencies || vm.loading ? (
          <SegmentedControl
            testID="agencies-sort"
            kind="radio"
            accessibilityLabel="Ordenar agencias"
            options={AGENCY_SORT_OPTIONS}
            value={vm.sort}
            onChange={vm.setSort}
          />
        ) : null}
      </View>
      <ScrollView
        ref={scrollRef}
        testID="agencies-scroll"
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingBottom: tabBarClearance }]}
        alwaysBounceVertical
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[p.brand]} tintColor={p.brand} />}
      >
        {body}
      </ScrollView>
    </View>
  );
}

/**
 * Las tarjetas en el orden elegido. Quien la usa le pone el orden como `key`: al cambiarlo se monta
 * otra lista y las tarjetas vuelven a entrar escalonadas (el `faIn`/`faIn2` del mockup).
 */
function AgencyList({ agencies, gridWidth }: { agencies: readonly AgencySummary[]; gridWidth: number | null }) {
  const item = (agency: AgencySummary, index: number) => {
    const testID = `agencies-list-item-${agency.id}`;
    const card = <AgencyCard agency={agency} />;
    return index < STAGGERED ? (
      <Appear key={agency.id} testID={testID} entrance="agencies" index={index} step={Stagger.tightStep} style={styles.item}>
        {card}
      </Appear>
    ) : (
      <View key={agency.id} testID={testID} style={styles.item}>
        {card}
      </View>
    );
  };
  return (
    <View testID="agencies-list" style={styles.list}>
      {gridWidth !== null ? <Grid items={agencies} usableWidth={gridWidth} keyOf={(a) => a.id} render={item} /> : agencies.map(item)}
    </View>
  );
}

/** Tres tarjetas de relleno mientras carga, con el radio y la separación de la lista. */
function ListSkeleton() {
  return (
    <View style={styles.list}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} height={SKELETON_CARD_HEIGHT} radius={Radii.listCard} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { paddingHorizontal: SIDE, paddingBottom: LIST_GAP, gap: TITLE_GAP },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flexShrink: 1 },
  // Abajo, la holgura de la barra flotante (`useTabBarClearance`).
  content: { flexGrow: 1, paddingLeft: SIDE, paddingTop: 2, paddingRight: SIDE },
  list: { gap: CARD_GAP },
  // En la rejilla la celda estira la tarjeta (`flexGrow` de `AgencyCard`).
  item: { flexGrow: 1 },
});
