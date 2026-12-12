import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/ui/components';
import { manropeFamily, pillRadius, useTheme, type TypeStyle } from '@/ui/theme';

import { FiltersSheet, type FiltersSheetModel } from './FiltersSheet';

const SIZE = 52;
const BADGE = 18;
const badgeType: TypeStyle = { fontSize: 11, fontFamily: manropeFamily('800'), letterSpacing: 0 };

/**
 * Botón «Filtros» junto al buscador (`FinalExplorar`): círculo `tonal` de 52 con los deslizadores en
 * `ink`, que abre la hoja. Con filtros activos (destino, precio, fecha) lleva una insignia
 * `inverse` con la cantidad, que el lector de pantalla oye como valor («2 activos»).
 */
export function FiltersButton({ vm, size = SIZE }: { vm: FiltersSheetModel & { activeFilterCount: number }; size?: number }) {
  const p = useTheme().palette;
  const [isOpen, setIsOpen] = useState(false);
  const count = vm.activeFilterCount;
  return (
    <View>
      <Pressable
        testID="filters-button"
        accessibilityRole="button"
        accessibilityLabel="Filtros"
        accessibilityValue={count > 0 ? { text: `${count} ${count === 1 ? 'activo' : 'activos'}` } : undefined}
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => [
          styles.button,
          { width: size, height: size, borderRadius: pillRadius(size), backgroundColor: p.tonal, opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <Icon name="sliders" size={20} color={p.ink} />
      </Pressable>
      {count > 0 ? (
        <View
          testID="filters-badge"
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[styles.badge, { backgroundColor: p.inverse, borderColor: p.background }]}
        >
          <Text height={null} style={[badgeType, { color: p.onInverse }]}>
            {String(count)}
          </Text>
        </View>
      ) : null}
      <FiltersSheet visible={isOpen} vm={vm} onClose={() => setIsOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center' },
  // Arriba a la derecha, con un anillo del fondo de la pantalla que la despega del círculo.
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: BADGE + 4,
    height: BADGE + 4,
    borderRadius: (BADGE + 4) / 2,
    borderWidth: 2,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
