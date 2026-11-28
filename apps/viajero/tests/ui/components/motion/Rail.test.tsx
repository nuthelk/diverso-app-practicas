import { screen } from '@testing-library/react-native';
import { StyleSheet, Text, View } from 'react-native';

import { Rail, RAIL_GAP, railSnapInterval } from '@/ui/components/motion';

import { renderWithTheme } from '../../support/render-with-theme';

/**
 * Carriles horizontales de `FinalExplorar` y `FinalAgencia`: `.fx-rail{gap:12px; scroll-snap-type:x
 * mandatory; scroll-padding:0 16px; padding:2px 16px 4px}` con cada tarjeta `scroll-snap-align:start`.
 */
const PLANS = [
  { id: 'p1', title: 'Cascada La Escalera' },
  { id: 'p2', title: 'Café en Jardín' },
  { id: 'p3', title: 'Peñol y Guatapé' },
];

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

async function renderRail(itemWidth = 220) {
  await renderWithTheme(
    <Rail
      testID="rail"
      data={PLANS}
      itemWidth={itemWidth}
      keyExtractor={(plan) => plan.id}
      renderItem={({ item }) => (
        <View style={{ width: itemWidth }}>
          <Text>{item.title}</Text>
        </View>
      )}
    />,
  );
  return screen.getByTestId('rail');
}

describe('railSnapInterval', () => {
  it('el ancho de la tarjeta más el espacio de 12', () => {
    expect(RAIL_GAP).toBe(12);
    expect(railSnapInterval(220)).toBe(232);
    expect(railSnapInterval(296)).toBe(308);
    expect(railSnapInterval(140, 8)).toBe(148);
  });
});

describe('Rail', () => {
  it('es horizontal, frena rápido y encaja cada tarjeta al inicio, sin indicador', async () => {
    const rail = await renderRail(296);
    expect(rail.props).toMatchObject({
      horizontal: true,
      snapToInterval: 308,
      snapToAlignment: 'start',
      decelerationRate: 'fast',
      showsHorizontalScrollIndicator: false,
    });
  });

  it('16 de aire a los lados (el primero encaja en x = 16), 2 arriba y 4 abajo', async () => {
    const rail = await renderRail();
    expect(StyleSheet.flatten(rail.props.contentContainerStyle)).toMatchObject({
      paddingHorizontal: 16,
      paddingTop: 2,
      paddingBottom: 4,
    });
  });

  it('pinta las tarjetas en orden con 12 entre ellas (no después de la última)', async () => {
    await renderRail();
    expect(screen.getAllByText(/Cascada|Café|Peñol/).map((el) => el.props.children)).toEqual(PLANS.map((p) => p.title));
    const gaps = screen.queryAllByTestId('rail-gap', { includeHiddenElements: true });
    expect(gaps).toHaveLength(PLANS.length - 1);
    expect(styleOf(gaps[0]).width).toBe(12);
  });
});
