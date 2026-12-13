import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { glyphOf, Icon, iconNames, type IconName } from '@/ui/components';
import { darkTheme, lightTheme } from '@/ui/theme';

import { renderWithTheme } from '../support/render-with-theme';

const glyphMaps = {
  FE: Feather.glyphMap,
  MCI: MaterialCommunityIcons.glyphMap,
  MI: MaterialIcons.glyphMap,
} as const;

/** Íconos de Niebla: Feather (trazo 2 redondeado, como el mockup) + MCI para lo que Feather no tiene. */
const nieblaIcons: [IconName, 'FE' | 'MCI'][] = [
  ['compass', 'FE'],
  ['storefront', 'MCI'],
  ['file-text', 'FE'],
  ['user', 'FE'],
  ['users', 'FE'],
  ['sliders', 'FE'],
  ['search', 'FE'],
  ['map-pin', 'FE'],
  ['clock', 'FE'],
  ['calendar', 'FE'],
  ['shield', 'FE'],
  ['shield-check', 'MCI'],
  ['shield-alert', 'MCI'],
  ['copy', 'FE'],
  ['camera', 'FE'],
  ['log-out', 'FE'],
  ['arrow-left', 'FE'],
  ['chevron-right', 'FE'],
  ['chevron-left', 'FE'],
  ['chevron-down', 'FE'],
  ['check', 'FE'],
  ['x', 'FE'],
  ['plus', 'FE'],
  ['minus', 'FE'],
  ['lock', 'FE'],
  ['mail', 'FE'],
  ['phone', 'FE'],
  ['smartphone', 'FE'],
  ['eye', 'FE'],
  ['eye-off', 'FE'],
  ['edit', 'FE'],
  ['send', 'FE'],
  ['rotate-ccw', 'FE'],
  ['sun', 'FE'],
  ['moon', 'FE'],
  ['trash', 'FE'],
  ['image', 'FE'],
  ['alert-circle', 'FE'],
  ['info', 'FE'],
  ['wifi-off', 'FE'],
  ['credit-card', 'FE'],
  ['compare', 'MCI'],
  ['sort', 'MCI'],
  ['flask', 'MCI'],
  ['star', 'MCI'],
  // Ayuda por WhatsApp (T4): el globo de conversación y «se abre fuera de la app».
  ['message-circle', 'FE'],
  ['external-link', 'FE'],
  // «Compartir plan».
  ['share', 'FE'],
];

describe('Icon', () => {
  it('cada nombre resuelve a una familia y a un glifo que existe en esa fuente', () => {
    for (const name of iconNames) {
      const [family, glyph] = glyphOf(name);
      expect([name, glyph in glyphMaps[family]]).toEqual([name, true]);
    }
  });

  it.each(nieblaIcons)('%s es de la familia %s', (name, family) => {
    expect(iconNames).toContain(name);
    expect(glyphOf(name)[0]).toBe(family);
  });

  it('la estrella llena es la de MCI y la tienda la «storefront-outline»', () => {
    expect(glyphOf('star')).toEqual(['MCI', 'star']);
    expect(glyphOf('storefront')).toEqual(['MCI', 'storefront-outline']);
  });

  it('pinta el glifo de Feather con su fuente, oculto a lectores de pantalla', async () => {
    await renderWithTheme(<Icon name="compass" size={21} />);
    const glyph = screen.getByTestId('icon-compass', { includeHiddenElements: true });
    const style = StyleSheet.flatten(glyph.props.style);
    expect(style.fontFamily).toBe('feather');
    expect(style.fontSize).toBe(21);
    // El componente de @expo/vector-icons pinta el carácter del glifo (y un hijo vacío al lado).
    expect(glyph.props.children).toContain(String.fromCodePoint(Number(Feather.glyphMap.compass)));
    expect(screen.queryByTestId('icon-compass')).toBeNull();
  });

  it('sin color propio usa `muted` de la paleta, en claro y en oscuro', async () => {
    await renderWithTheme(<Icon name="search" />);
    const light = StyleSheet.flatten(screen.getByTestId('icon-search', { includeHiddenElements: true }).props.style);
    expect(light.color).toBe(lightTheme.palette.muted);

    await renderWithTheme(<Icon name="search" />, { mode: 'dark' });
    const dark = StyleSheet.flatten(screen.getByTestId('icon-search', { includeHiddenElements: true }).props.style);
    expect(dark.color).toBe(darkTheme.palette.muted);
  });

  it('los nombres en snake_case son solo los que se usan, en MaterialIcons', () => {
    expect(iconNames.filter((name) => name.includes('_'))).toEqual(['explore_off_rounded', 'luggage_rounded']);
    expect(glyphOf('explore_off_rounded')).toEqual(['MI', 'explore-off']);
    expect(glyphOf('luggage_rounded')).toEqual(['MI', 'luggage']);
  });
});
