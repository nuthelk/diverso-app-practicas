import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDependencies } from '@/composition';
import type { ExperienceCategory } from '@/core';
import { useTabBarClearance } from '@/features/shell/use-tab-bar-clearance';
import { AppRoutes, type PlanSectionKey } from '@/router';
import { Button, DiversoLogo, StatusMessage, Text } from '@/ui/components';
import { Appear } from '@/ui/components/motion';
import { AppTheme, TypeScale, useReduceMotion, useTheme } from '@/ui/theme';

import { ActiveFilterChips } from '../components/ActiveFilterChips';
import { CatalogResults } from '../components/CatalogResults';
import { CatalogSections } from '../components/CatalogSections';
import { CatalogSkeleton } from '../components/CatalogSkeleton';
import { CategoryChips } from '../components/CategoryChips';
import { AnimatedCompareTray, COMPARE_TRAY_GAP } from '../components/CompareTray';
import { FiltersButton } from '../components/FiltersButton';
import { SearchBar } from '../components/SearchBar';
import { setPlansToCompare } from '../plans-to-compare';
import { MAX_COMPARE, useCatalogViewModel } from '../view-models/useCatalogViewModel';

/** Aire entre la barra de estado y la cabecera (el mockup la pone a 54 con la barra de un iPhone). */
const HEADER_TOP = 8;
/** 16 a cada lado: el ancho útil de la rejilla de resultados sale de la ventana. */
const SIDE_PADDING = 32;

/**
 * Pestaña «Explorar» (`FinalExplorar`, D-e): colibrí + «Descubre Antioquia», buscador (solo busca al
 * enviar o al borrar) y «Filtros», chips Todos + 6 categorías y, debajo:
 * - sin texto, categoría ni filtros: las secciones en carriles con «Ver todos» (`/planes/{slug}`);
 * - si no: los resultados (cantidad, orden cíclico, `PlanListCard`). Si hay planes pero ninguno
 *   entra en una sección (ninguno reservable), también se listan, en vez de una pantalla vacía.
 * La cabecera scrollea con el contenido como en el mockup; un velo fijo del color del fondo tapa la
 * barra de estado (edge-to-edge) para que nada se lea debajo de ella. La bandeja de comparar flota
 * sobre la barra de pestañas y la lista suma su alto. El estado vive en `useCatalogViewModel` (MVVM).
 */
export function CatalogView() {
  const theme = useTheme();
  const p = theme.palette;
  const router = useRouter();
  const { catalog } = useDependencies();
  const vm = useCatalogViewModel({ catalog });
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const tabBarClearance = useTabBarClearance();
  const tabBarOverlap = useTabBarClearance(0);
  const [refreshing, setRefreshing] = useState(false);
  const [trayHeight, setTrayHeight] = useState(0);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const { load, search, setText, toggleCategory, selectCategory, cycleSort, toggleCompare, selection } = vm;

  useEffect(() => {
    void load();
  }, [load]);

  // Sin `try/finally` (React Compiler desiste ante él): la promesa avisa al terminar.
  const refresh = useCallback(() => {
    setRefreshing(true);
    return load().finally(() => setRefreshing(false));
  }, [load]);

  const clearSearch = useCallback(() => {
    setText('');
    void search();
  }, [setText, search]);

  const onChip = useCallback(
    (category: ExperienceCategory | null) => void (category === null ? selectCategory(null) : toggleCategory(category)),
    [selectCategory, toggleCategory],
  );

  // Un mosaico elige su chip: los resultados se ven desde arriba, no a la altura del mosaico.
  const onTile = useCallback(
    (category: ExperienceCategory) => {
      scrollRef.current?.scrollTo({ y: 0, animated: !reduceMotion });
      void selectCategory(category);
    },
    [selectCategory, reduceMotion],
  );

  const onSeeAll = useCallback((section: PlanSectionKey) => router.push(AppRoutes.planSection(section) as Href), [router]);

  const onCompare = useCallback(() => {
    setPlansToCompare(selection);
    router.push(AppRoutes.comparePlans(selection.map((plan) => plan.id)) as Href);
  }, [router, selection]);

  const showSections = vm.mode === 'sections' && vm.sections.length > 0;
  const trayVisible = selection.length > 0;
  const listBottom = tabBarClearance + (trayVisible && trayHeight > 0 ? trayHeight + COMPARE_TRAY_GAP : 0);
  const gridWidth = width > AppTheme.bpCompact ? width - SIDE_PADDING : null;

  const content =
    vm.loading && !refreshing ? (
      <CatalogSkeleton mode={vm.mode} />
    ) : vm.error !== null ? (
      <StatusMessage
        icon="wifi-off"
        title="Sin conexión"
        message={vm.error}
        details={vm.errorDetails}
        action={<Button variant="tonal" size="medium" icon="rotate-ccw" label="Reintentar" onPress={() => void load()} />}
      />
    ) : showSections ? (
      <CatalogSections
        sections={vm.sections}
        compareIds={vm.compareIds}
        onToggleCompare={toggleCompare}
        onSelectCategory={onTile}
        onSeeAll={onSeeAll}
      />
    ) : (
      <CatalogResults
        plans={vm.plans}
        compareIds={vm.compareIds}
        onToggleCompare={toggleCompare}
        sort={vm.sort}
        onCycleSort={cycleSort}
        gridWidth={gridWidth}
      />
    );

  return (
    <View testID="screen-CatalogView" style={[styles.flex, { backgroundColor: p.background }]}>
      <ScrollView
        ref={scrollRef}
        testID="catalog-scroll"
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + HEADER_TOP, paddingBottom: listBottom }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[p.brand]}
            tintColor={p.brand}
            progressBackgroundColor={p.surface}
            progressViewOffset={insets.top}
          />
        }
      >
        <Appear index={0} style={styles.header}>
          <View style={styles.titleRow}>
            <DiversoLogo color={p.brand} size={32} />
            <Text height={null} accessibilityRole="header" numberOfLines={1} style={[TypeScale.screenTitle, styles.shrink, { color: p.ink }]}>
              Descubre Antioquia
            </Text>
          </View>
          <View style={styles.searchRow}>
            <SearchBar
              testID="search-bar"
              style={styles.flex}
              value={vm.text}
              onChangeText={setText}
              onSubmitEditing={() => void search()}
              onClear={clearSearch}
              returnKeyType="search"
              placeholder="Guatapé, café, parapente…"
              accessibilityLabel="Buscar planes"
            />
            <FiltersButton vm={vm} />
          </View>
          <ActiveFilterChips vm={vm} />
        </Appear>
        {/* El mockup sube los chips 12 sobre el espacio de 26 entre bloques (quedan a 14 del buscador). */}
        <Appear index={1} style={styles.chips}>
          <CategoryChips selected={vm.category} onSelect={onChip} />
        </Appear>
        {content}
      </ScrollView>
      <View
        testID="status-bar-backdrop"
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.statusBar, { height: insets.top, backgroundColor: p.background }]}
      />
      <AnimatedCompareTray
        selection={selection}
        bottom={tabBarOverlap + COMPARE_TRAY_GAP}
        onHeightChange={setTrayHeight}
        max={MAX_COMPARE}
        onRemove={toggleCompare}
        onClear={vm.clearCompare}
        onCompare={onCompare}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  content: { flexGrow: 1, gap: 26 },
  header: { gap: 14, paddingHorizontal: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chips: { marginTop: -12 },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0 },
});
