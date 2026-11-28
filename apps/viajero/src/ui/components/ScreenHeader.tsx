import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TypeScale, useTheme } from '@/ui/theme';

import { IconButton } from './IconButton';
import { Text } from './Text';

export interface ScreenHeaderProps {
  title: string;
  /** Una línea debajo del título (el nombre de la agencia en «Planes publicados»). */
  subtitle?: string;
  onBack: () => void;
  backLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Barra de las pantallas que no son pestañas: «Volver» tonal de 44 y el título 19/800 (S2: título
 * de barra), en una fila de 52 debajo de la barra de estado (las pantallas son de borde a borde).
 */
export function ScreenHeader({ title, subtitle, onBack, backLabel = 'Volver', style, testID }: ScreenHeaderProps) {
  const p = useTheme().palette;
  const top = useSafeAreaInsets().top;
  return (
    <View testID={testID} style={[{ paddingTop: top }, style]}>
      <View testID={testID ? `${testID}-row` : undefined} style={styles.row}>
        <IconButton icon="arrow-left" accessibilityLabel={backLabel} onPress={onBack} />
        <View style={styles.titles}>
          <Text accessibilityRole="header" numberOfLines={1} style={[TypeScale.sectionTitle, { color: p.ink }]}>
            {title}
          </Text>
          {subtitle ? (
            <Text height={null} numberOfLines={1} style={[TypeScale.meta, { color: p.muted }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  titles: { flex: 1, minWidth: 0 },
});
