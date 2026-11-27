import { FlatList, StyleSheet, View, type FlatListProps } from 'react-native';

/** Espacio entre tarjetas de un carril (`gap: 12px`). */
export const RAIL_GAP = 12;
/** Aire a los lados (`padding: 0 16px` y `scroll-padding: 0 16px`). */
export const RAIL_PADDING = 16;

/** Cada cuánto encaja el carril: una tarjeta más su espacio. */
export function railSnapInterval(itemWidth: number, gap: number = RAIL_GAP): number {
  return itemWidth + gap;
}

export interface RailProps<T>
  extends Omit<
    FlatListProps<T>,
    'horizontal' | 'snapToInterval' | 'snapToAlignment' | 'decelerationRate' | 'showsHorizontalScrollIndicator' | 'ItemSeparatorComponent'
  > {
  /** Ancho de cada tarjeta (todas iguales: 220 las de carril, 296 las anchas, 140 las de categoría). */
  itemWidth: number;
  gap?: number;
}

/**
 * Carril horizontal con snap (S4, `FinalExplorar`/`FinalAgencia`): encaja cada tarjeta al inicio a 16
 * del borde (`snapToInterval` = ancho + 12, `decelerationRate="fast"`), 2 de aire arriba y 4 abajo
 * para la escala al presionar, sin indicador. El espacio va como separador (no `gap`) para que la
 * virtualización mida bien cada celda.
 */
export function Rail<T>({ itemWidth, gap = RAIL_GAP, contentContainerStyle, testID, ...rest }: RailProps<T>) {
  return (
    <FlatList
      testID={testID}
      horizontal
      snapToInterval={railSnapInterval(itemWidth, gap)}
      snapToAlignment="start"
      decelerationRate="fast"
      showsHorizontalScrollIndicator={false}
      ItemSeparatorComponent={() => <View testID={testID ? `${testID}-gap` : undefined} style={{ width: gap }} />}
      contentContainerStyle={[styles.content, contentContainerStyle]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: RAIL_PADDING, paddingTop: 2, paddingBottom: 4 },
});
