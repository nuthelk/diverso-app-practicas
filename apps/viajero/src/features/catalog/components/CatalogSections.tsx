import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ExperienceCategory, Plan } from '@/core';
import { Text } from '@/ui/components';
import { Appear, Rail } from '@/ui/components/motion';
import {
  CATEGORY_TILE_WIDTH,
  CategoryTile,
  PLAN_COMPACT_CARD_WIDTH,
  PLAN_RAIL_CARD_WIDTH,
  PLAN_WIDE_CARD_WIDTH,
  PlanCompactCard,
  PlanRailCard,
  PlanWideCard,
} from '@/ui/components/plan';
import { linkStyle, touchSlop, TypeScale, useTheme } from '@/ui/theme';

import type { CatalogSection, CategoriesSection, CategoryTileEntry, PlanSection, PlanSectionKey, SectionEntry } from '../model/catalog-sections';

export interface CatalogSectionsProps {
  sections: readonly CatalogSection[];
  compareIds: readonly string[];
  /** Todas estables (`useCallback`): la lista es `memo` y las tarjetas también. */
  onToggleCompare: (plan: Plan) => void;
  onSelectCategory: (category: ExperienceCategory) => void;
  onSeeAll: (section: PlanSectionKey) => void;
  /** Lugar de la primera sección en el escalonado de la pantalla (antes van la cabecera y los chips). */
  firstIndex?: number;
}

/** Ancho de las tarjetas de cada carril (`itemWidth` del snap). */
const ITEM_WIDTH: Record<PlanSectionKey, number> = {
  weekend: PLAN_RAIL_CARD_WIDTH,
  mostBooked: PLAN_WIDE_CARD_WIDTH,
  shortTrips: PLAN_COMPACT_CARD_WIDTH,
  topRated: PLAN_WIDE_CARD_WIDTH,
};

const entryKey = (e: SectionEntry) => e.plan.id;

/** La única sección teñida de Explorar. */
const isTinted = (section: CatalogSection) => section.key === 'mostBooked';

/**
 * Las secciones de Explorar (D-e, `FinalExplorar`): título 19/800 + subtítulo 13/600 y «Ver todos»
 * (abre `/planes/{slug}`) sobre un carril con snap de su tarjeta; «Explora por categoría» con
 * mosaicos que eligen el chip. Cada sección entra escalonada (640 ms, 18 px, 60 ms; con reduce motion
 * de una); los ítems de un carril no (es una lista virtualizada). «Lo más reservado» es la sección teñida
 * de la pantalla: una franja `mint` de borde a borde.
 *
 * `memo`: las secciones son la misma referencia mientras no se recargue y los callbacks son estables,
 * así una tecla en el buscador no vuelve a pintar los carriles.
 */
export const CatalogSections = memo(function CatalogSections({
  sections,
  compareIds,
  onToggleCompare,
  onSelectCategory,
  onSeeAll,
  firstIndex = 2,
}: CatalogSectionsProps) {
  const p = useTheme().palette;
  return sections.map((section, i) => (
    <Appear
      key={section.key}
      testID={`section-${section.key}`}
      index={firstIndex + i}
      style={[styles.section, isTinted(section) ? [styles.tinted, { backgroundColor: p.mint }] : null]}
    >
      {section.key === 'categories' ? (
        <CategoriesRail section={section} onSelect={onSelectCategory} />
      ) : (
        <PlanRail section={section} compareIds={compareIds} onToggleCompare={onToggleCompare} onSeeAll={onSeeAll} />
      )}
    </Appear>
  ));
});

function SectionHeader({
  title,
  subtitle,
  onSeeAll,
  tinted = false,
}: {
  title: string;
  subtitle?: string;
  onSeeAll?: () => void;
  tinted?: boolean;
}) {
  const p = useTheme().palette;
  return (
    <View style={styles.header}>
      <View style={styles.titles}>
        <Text height={null} accessibilityRole="header" style={[TypeScale.sectionTitle, { color: p.ink }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text height={null} style={[TypeScale.meta, { color: tinted ? p.inkSecondary : p.muted }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {onSeeAll ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver todos: ${title}`}
          hitSlop={{ top: touchSlop(20), bottom: touchSlop(20), left: 8, right: 8 }}
          onPress={onSeeAll}
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <Text height={null} style={[TypeScale.chip, linkStyle(p)]}>
            Ver todos
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function PlanRail({
  section,
  compareIds,
  onToggleCompare,
  onSeeAll,
}: {
  section: PlanSection;
  compareIds: readonly string[];
  onToggleCompare: (plan: Plan) => void;
  onSeeAll: (key: PlanSectionKey) => void;
}) {
  const renderItem = ({ item }: { item: SectionEntry }) => {
    switch (section.key) {
      case 'weekend':
        return <PlanRailCard plan={item.plan} departure={item.departure} />;
      case 'shortTrips':
        return <PlanCompactCard plan={item.plan} />;
      case 'mostBooked':
      case 'topRated':
        return (
          <PlanWideCard
            plan={item.plan}
            badge={section.key === 'mostBooked' ? 'verified' : 'rating'}
            isCompared={compareIds.includes(item.plan.id)}
            onToggleCompare={onToggleCompare}
            onTint={isTinted(section)}
          />
        );
    }
  };
  return (
    <>
      <SectionHeader title={section.title} subtitle={section.subtitle} onSeeAll={() => onSeeAll(section.key)} tinted={isTinted(section)} />
      <Rail
        testID={`rail-${section.key}`}
        itemWidth={ITEM_WIDTH[section.key]}
        data={section.rail}
        keyExtractor={entryKey}
        renderItem={renderItem}
        // La selección para comparar cambia lo que pinta cada tarjeta ancha.
        extraData={compareIds}
      />
    </>
  );
}

function CategoriesRail({ section, onSelect }: { section: CategoriesSection; onSelect: (category: ExperienceCategory) => void }) {
  return (
    <>
      <SectionHeader title={section.title} />
      <Rail
        testID="rail-categories"
        itemWidth={CATEGORY_TILE_WIDTH}
        data={section.tiles}
        keyExtractor={(t: CategoryTileEntry) => t.category}
        renderItem={({ item }) => <CategoryTile category={item.category} photo={item.photo} onPress={onSelect} />}
      />
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  tinted: { paddingVertical: 20 },
  header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16 },
  titles: { flex: 1, gap: 2 },
});
