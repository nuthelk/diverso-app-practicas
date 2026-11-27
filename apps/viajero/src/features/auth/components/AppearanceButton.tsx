import { AccessibilityInfo, type StyleProp, type ViewStyle } from 'react-native';

import { IconButton, type IconName } from '@/ui/components';
import { nextThemeMode, themeModeLabel, useTheme, useThemeMode, type ThemeMode } from '@/ui/theme';

/** El ícono dice el modo elegido: el teléfono para «Sistema», el sol y la luna. */
const ICONS: Record<ThemeMode, IconName> = { system: 'smartphone', light: 'sun', dark: 'moon' };

/**
 * Botón «Apariencia» del login (`FinalLogin`): redondo `tonal` de 44 con el ícono en
 * `inkSecondary`. Cada toque pasa al modo siguiente (Sistema → Claro → Oscuro) sobre el modo global
 * del tema y lo anuncia: el nombre del botón ya dice el modo, pero un nombre que cambia en el botón
 * enfocado no siempre se vuelve a leer.
 */
export function AppearanceButton({ style }: { style?: StyleProp<ViewStyle> }) {
  const p = useTheme().palette;
  const { mode, setMode } = useThemeMode();

  const cycle = () => {
    const next = nextThemeMode(mode);
    setMode(next);
    AccessibilityInfo.announceForAccessibility(`Apariencia: ${themeModeLabel(next)}`);
  };

  return (
    <IconButton
      icon={ICONS[mode]}
      accessibilityLabel={`Apariencia: ${themeModeLabel(mode)}`}
      iconColor={p.inkSecondary}
      onPress={cycle}
      style={style}
      testID="appearance-button"
    />
  );
}
