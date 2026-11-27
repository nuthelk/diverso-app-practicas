import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDependencies } from '@/composition';
import { tabBarBottomOffset } from '@/features/shell/use-tab-bar-clearance';
import { AppRoutes, MAX_COMPARE, safeGoBack } from '@/router';
import { Button, ScreenHeader, StatusMessage } from '@/ui/components';
import { AppTheme, useTheme } from '@/ui/theme';

import { ActiveFilterChips } from '../components/ActiveFilterChips';
import { CatalogSkeleton } from '../components/CatalogSkeleton';
import { CategoryChips } from '../components/CategoryChips';
import { AnimatedCompareTray, useCompareTray } from '../components/CompareTray';
import { FiltersButton } from '../components/FiltersButton';
import { PlanCardList } from '../components/PlanCardList';
import { ResultsToolbar } from '../components/ResultsToolbar';
import { SearchBar } from '../components/SearchBar';
import { usePlanListViewModel, type PlanListScope } from '../view-models/usePlanListViewModel';

/** Buscador y «Filtros» de 50 (en Explorar, 52). */
const CONTROL_SIZE = 50;
/** Aire bajo la última tarjeta (el `padding-bottom: 40px` del mockup), más la zona segura. */
const LIST_BOTTOM = 40;
/** 16 a cada lado: el ancho útil de la rejilla en pantallas anchas sale de la ventana. */
const SIDE_PADDING = 32;

export interface PlanListViewProps {
  scope: PlanListScope;
}

/**
 * Lista genérica de planes (T8, `FinalPlanesAgencia`): `/agencia/[id]/planes` («Planes
 * publicados» + el nombre de la agencia) y `/planes/[seccion]` («Ver todos» de Explorar, con el
 * título y el subtítulo de la sección). Arriba, fijos: «Volver», el buscador (filtra al escribir),
 * «Filtros» (la hoja de Explorar, con los destinos de la lista), los chips de las categorías
 * presentes y la cantidad con el orden cíclico; debajo scrollea la lista de `PlanListCard`, que
 * entra escalonada y vuelve a entrar al cambiar el chip, los filtros o el orden (escribir no la
 * re-anima). Sin coincidencias, «Sin resultados». «Volver» sin historial lleva a la agencia o a
 * Explorar. Cada tarjeta compara (T11) con la selección de Explorar y la ficha, y la bandeja de
 * Explorar flota sobre el borde (aquí no hay barra de pestañas) con «Comparar (n)»; la lista suma su
 * alto. El estado vive en `usePlanListViewModel` (MVVM).
 */
export function PlanListView({ scope }: PlanListViewProps) {
  const p = useTheme().palette;
  const router = useRouter();
  const { catalog } = useDependencies();
  const vm = usePlanListViewModel({ catalog, scope });
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [refreshing, setRefreshing] = useState(false);
  const { load, setText, toggleCategory, cycleSort, selection, toggleCompare } = vm;
  const tray = useCompareTray(selection, router);

  useEffect(() => {
    void load();
  }, [load]);

  // Sin `try/finally` (React Compiler desiste ante él): la promesa avisa al terminar.
  const refresh = useCallback(() => {
    setRefreshing(true);
    return load().finally(() => setRefreshing(false));
  }, [load]);

  const isAgency = scope.kind === 'agency';
  const goBack = () => safeGoBack(router, scope.kind === 'agency' ? AppRoutes.agency(scope.agencyId) : AppRoutes.explore);
  const gridWidth = width > AppTheme.bpCompact ? width - SIDE_PADDING : null;
  // Otra clave = la lista vuelve a entrar escalonada (como el `flip` del mockup: chip y orden; aquí
  // también los filtros). El texto no: filtra tecla a tecla.
  const animationKey = [vm.sort, vm.category, vm.destination, vm.maxPrice, vm.date?.getTime()].join(':');

  let body: ReactNode;
  if (vm.loading && !refreshing) {
    body = (
      <View style={styles.skeleton}>
        <CatalogSkeleton mode="results" />
      </View>
    );
  } else if (vm.error !== null) {
    body = (
      <StatusMessage
        icon="wifi-off"
        title="Sin conexión"
        message={vm.error}
        details={vm.errorDetails}
        action={<Button variant="tonal" size="medium" icon="rotate-ccw" label="Reintentar" onPress={() => void load()} />}
      />
    );
  } else if (vm.notFound) {
    body = <StatusMessage icon="storefront" title="Agencia no disponible" message="Esta agencia no existe o ya no tiene planes publicados." />;
  } else if (vm.total === 0) {
    body = <StatusMessage icon="compass" title="Sin planes por ahora" message="Cuando haya planes disponibles, los verás aquí." />;
  } else {
    body = (
      <>
        <View style={styles.controls}>
          <View style={styles.searchRow}>
            <SearchBar
              testID="plan-list-search"
              style={styles.flex}
              height={CONTROL_SIZE}
              value={vm.text}
              onChangeText={setText}
              onClear={() => setText('')}
              returnKeyType="search"
              placeholder={isAgency ? 'Buscar en sus planes…' : 'Buscar en estos planes…'}
              accessibilityLabel={isAgency ? 'Buscar en los planes de la agencia' : 'Buscar en estos planes'}
            />
            <FiltersButton vm={vm} size={CONTROL_SIZE} />
          </View>
          <ActiveFilterChips vm={vm} />
        </View>
        <View style={styles.chips}>
          <CategoryChips selected={vm.category} onSelect={toggleCategory} categories={vm.categories} size="small" />
        </View>
        <View style={styles.toolbar}>
          <ResultsToolbar count={vm.entries.length} sortLabel={vm.sortLabel} onCycleSort={cycleSort} />
        </View>
        <ScrollView
          testID="plan-list-scroll"
          style={styles.scroll}
          contentContainerStyle={[styles.list, { paddingBottom: LIST_BOTTOM + insets.bottom + tray.room }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              colors={[p.brand]}
              tintColor={p.brand}
              progressBackgroundColor={p.surface}
            />
          }
        >
          {vm.entries.length === 0 ? (
            <StatusMessage icon="search" title="Sin resultados" message="Prueba con otro nombre o quita algunos filtros." />
          ) : (
            <PlanCardList
              entries={vm.entries}
              variant={isAgency ? 'agency' : 'catalog'}
              compareIds={vm.compareIds}
              onToggleCompare={toggleCompare}
              gridWidth={gridWidth}
              animationKey={animationKey}
            />
          )}
        </ScrollView>
      </>
    );
  }

  return (
    <View testID="screen-PlanListView" style={[styles.flex, { backgroundColor: p.background }]}>
      <ScreenHeader title={vm.title} subtitle={vm.subtitle ?? undefined} onBack={goBack} />
      {body}
      {/* Sin barra de pestañas: la bandeja va a la separación de los flotantes (16 o la zona segura). */}
      <AnimatedCompareTray
        selection={selection}
        bottom={tabBarBottomOffset(insets.bottom)}
        onHeightChange={tray.onHeightChange}
        max={MAX_COMPARE}
        onRemove={toggleCompare}
        onClear={vm.clearCompare}
        onCompare={tray.onCompare}
      />
    </View>
  );
}

// Medidas del mockup (390 × 844): buscador a 16 del botón «Volver», chips a 14 del buscador,
// cantidad a 12 de los chips y la lista 6 debajo (más los 2 de arriba de la lista).
const styles = StyleSheet.create({
  flex: { flex: 1 },
  controls: { gap: 12, paddingHorizontal: 16, paddingTop: 12 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  // Los chips traen 2 arriba y 4 abajo (aire para la escala al presionar).
  chips: { marginTop: 12 },
  toolbar: { marginTop: 8, paddingHorizontal: 16 },
  scroll: { flex: 1, marginTop: 6 },
  list: { flexGrow: 1, paddingHorizontal: 16 },
  skeleton: { paddingTop: 12 },
});
