import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatCOP, formatShortDate, localDate, normalizeSearch, todayInBogota } from '@/core';
import { BottomActionBar, Button, Icon, IconButton, Text } from '@/ui/components';
import { BottomSheet } from '@/ui/components/motion';
import { manropeFamily, Radii, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { DatePicker } from './DatePicker';
import { PriceSlider } from './PriceSlider';
import { SearchBar } from './SearchBar';

/** Límites del precio máximo por persona (COP). En [MAX_PRICE] el filtro queda sin límite. */
export const MIN_PRICE = 50000;
export const MAX_PRICE = 600000;
export const PRICE_DIVISIONS = 11;

/** [days] días después de [day] (fechas de calendario, medianoche local). */
const daysAfter = (day: Date, days: number) => localDate(day.getFullYear(), day.getMonth() + 1, day.getDate() + days);
const ALL_DESTINATIONS = 'Todos los destinos';
const NO_LIMIT = 'Sin límite';

/** Lo que la hoja lee del view model del catálogo y el comando que llama al aplicar. */
export interface FiltersSheetModel {
  destination: string | null;
  maxPrice: number | null;
  date: Date | null;
  destinations: readonly string[];
  applyFilters: (f: { destination?: string | null; maxPrice?: number | null; date?: Date | null }) => Promise<void>;
}

interface Draft {
  date: Date | null;
  price: number | null;
  /** '' = todos los destinos. */
  destination: string;
}

const draftOf = (vm: FiltersSheetModel): Draft => ({ date: vm.date, price: vm.maxPrice, destination: vm.destination ?? '' });

/** Título de cada sección y valor del precio (15/800 y 16/800 del mockup). */
const sectionTitleType: TypeStyle = { fontSize: 15, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const priceType: TypeStyle = { fontSize: 16, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const optionType = (selected: boolean): TypeStyle => ({ fontSize: 15, fontFamily: manropeFamily(selected ? '800' : '600'), letterSpacing: 0 });

/** Caja de la fecha y su «Quitar fecha»: 54 de alto, radio 18 (el de los campos). */
const DATE_BOX = 54;

/**
 * Hoja «Filtros» (`FinalFiltros`) sobre `BottomSheet`: «Fecha del plan» (el calendario se abre en
 * otra hoja), «Precio máximo por persona» con su deslizador (al máximo, sin límite) y «Destino» con
 * buscador local (sin tildes ni mayúsculas) y lista con check. Su estado es un borrador que parte de
 * los filtros activos cada vez que se abre (cambiar solo el precio no borra el destino; lo que no se
 * aplicó se descarta). «Limpiar» solo vacía el borrador; «Aplicar filtros» cierra la hoja y los
 * manda juntos con UNA consulta. El pie es una `BottomActionBar` fija fuera del scroll (trae el
 * inset inferior) y la lista de destinos NO es un scroll anidado: el gesto mueve toda la hoja.
 */
export function FiltersSheet({ visible, vm, onClose }: { visible: boolean; vm: FiltersSheetModel; onClose: () => void }) {
  const p = useTheme().palette;
  const [draft, setDraft] = useState<Draft>(() => draftOf(vm));
  const [query, setQuery] = useState('');
  const [pickingDate, setPickingDate] = useState(false);
  // Cada vez que se abre parte de los filtros activos (estado derivado, en el mismo render).
  const [shownVisible, setShownVisible] = useState(visible);
  if (visible !== shownVisible) {
    setShownVisible(visible);
    if (visible) {
      setDraft(draftOf(vm));
      setQuery('');
      setPickingDate(false);
    }
  }
  const change = (changes: Partial<Draft>) => setDraft((d) => ({ ...d, ...changes }));

  const normalizedQuery = normalizeSearch(query);
  const options = vm.destinations.filter((d) => normalizeSearch(d).includes(normalizedQuery));

  const clear = () => {
    setDraft({ date: null, price: null, destination: '' });
    setQuery('');
  };
  const apply = () => {
    onClose();
    void vm.applyFilters({ destination: draft.destination === '' ? null : draft.destination, maxPrice: draft.price, date: draft.date });
  };

  // «Hoy» es el de Bogotá (las salidas son allá), no el del teléfono.
  const today = todayInBogota();
  const dateLabel = draft.date === null ? 'Cualquier fecha' : formatShortDate(draft.date);
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Filtros"
      dismissLabel="Cerrar filtros"
      testID="filters-sheet"
      headerAction={<IconButton icon="x" accessibilityLabel="Cerrar" onPress={onClose} style={{ backgroundColor: p.background }} />}
      footer={
        <BottomActionBar elevated testID="filters-footer" style={styles.footer}>
          <Button variant="outline" size="medium" label="Limpiar" onPress={clear} style={styles.clear} />
          <Button size="medium" icon="check" label="Aplicar filtros" onPress={apply} style={styles.apply} />
        </BottomActionBar>
      }
    >
      <View style={styles.sections}>
        <View style={styles.section}>
          <Text height={null} accessibilityRole="header" style={[sectionTitleType, { color: p.ink }]}>
            Fecha del plan
          </Text>
          <View style={styles.row}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={dateLabel}
              onPress={() => setPickingDate(true)}
              style={({ pressed }) => [
                styles.dateBox,
                { backgroundColor: p.background, borderColor: draft.date === null ? 'transparent' : p.brand, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Icon name="calendar" size={20} color={p.brand} />
              <Text height={null} numberOfLines={1} style={[TypeScale.label, { color: p.ink }]}>
                {dateLabel}
              </Text>
            </Pressable>
            {draft.date !== null ? (
              <IconButton
                icon="x"
                iconSize={18}
                accessibilityLabel="Quitar fecha"
                size={DATE_BOX}
                iconColor={p.muted}
                onPress={() => change({ date: null })}
                style={[styles.clearDate, { backgroundColor: p.background }]}
              />
            ) : null}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.priceHeader}>
            <Text height={null} accessibilityRole="header" style={[sectionTitleType, styles.shrink, { color: p.ink }]}>
              Precio máximo por persona
            </Text>
            <Text testID="price-value" height={null} style={[priceType, { color: p.brand }]}>
              {draft.price === null || draft.price === 0 ? NO_LIMIT : formatCOP(draft.price)}
            </Text>
          </View>
          <PriceSlider
            accessibilityLabel="Precio máximo por persona"
            value={Math.min(Math.max(draft.price ?? MAX_PRICE, MIN_PRICE), MAX_PRICE)}
            min={MIN_PRICE}
            max={MAX_PRICE}
            divisions={PRICE_DIVISIONS}
            label={(v) => (v >= MAX_PRICE ? NO_LIMIT : formatCOP(v))}
            onChange={(v) => change({ price: v >= MAX_PRICE ? null : v })}
          />
          <View style={styles.priceEnds} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <Text height={null} style={[TypeScale.caption, { color: p.muted }]}>
              {formatCOP(MIN_PRICE)}
            </Text>
            <Text height={null} style={[TypeScale.caption, { color: p.muted }]}>
              {NO_LIMIT}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text height={null} accessibilityRole="header" style={[sectionTitleType, { color: p.ink }]}>
            Destino
          </Text>
          <SearchBar
            tone="filled"
            height={48}
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar destino…"
            accessibilityLabel="Buscar destino"
            returnKeyType="search"
            testID="destination-search"
          />
          <View>
            {[ALL_DESTINATIONS, ...options].map((d, i) => {
              const isAll = i === 0;
              const isSelected = draft.destination === (isAll ? '' : d);
              return (
                <Pressable
                  key={d}
                  testID={isAll ? 'destination-all' : `destination-${d}`}
                  accessibilityRole="button"
                  accessibilityLabel={d}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => change({ destination: isAll ? '' : d })}
                  style={({ pressed }) => [styles.option, { borderBottomColor: p.divider, opacity: pressed ? 0.7 : 1 }]}
                >
                  <Text height={null} numberOfLines={1} style={[optionType(isSelected), styles.shrink, { color: p.ink }]}>
                    {d}
                  </Text>
                  {isSelected ? <Icon name="check" size={20} color={p.brand} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
      <DatePicker
        visible={pickingDate}
        initialDate={draft.date ?? daysAfter(today, 1)}
        firstDate={today}
        lastDate={daysAfter(today, 365)}
        onClose={() => setPickingDate(false)}
        onPick={(date) => {
          change({ date });
          setPickingDate(false);
        }}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', gap: 10 },
  clear: { flex: 1 },
  apply: { flex: 1.4 },
  sections: { gap: 24, paddingBottom: 8 },
  section: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateBox: {
    flex: 1,
    height: DATE_BOX,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: Radii.field,
    borderWidth: 1.5,
  },
  clearDate: { borderRadius: Radii.field },
  priceHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  priceEnds: { flexDirection: 'row', justifyContent: 'space-between' },
  shrink: { flexShrink: 1 },
  option: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
  },
});
