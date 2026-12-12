import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { AgencySummary } from '@/core/models/agency-summary';
import { AgencyAvatar } from '@/ui/components';
import { darkPalette, lightPalette } from '@/ui/theme';

import { renderWithTheme } from '../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

describe('AgencyAvatar', () => {
  const agency = { id: 'ag-rutas', initials: 'RA', logoUrl: null };

  it.each([
    ['claro', 'light', lightPalette],
    ['oscuro', 'dark', darkPalette],
  ] as const)('sin logo (%s): iniciales w800 `onInverse` sobre `inverse`, igual para todas las agencias', async (_name, mode, p) => {
    await renderWithTheme(<AgencyAvatar agency={agency} />, { mode });
    const initials = screen.getByText('RA');
    const s = styleOf(initials);
    expect(s.color).toBe(p.onInverse);
    expect(s.fontFamily).toBe('Manrope_800ExtraBold');
    expect(s.fontSize).toBeCloseTo(46 * 0.38, 5);
    expect(s.letterSpacing).toBe(0.5);
    const circle = styleOf(screen.getByTestId('agency-avatar'));
    expect(circle.width).toBe(46);
    expect(circle.height).toBe(46);
    expect(circle.borderRadius).toBe(23);
    expect(styleOf(screen.getByTestId('agency-avatar-initials')).backgroundColor).toBe(p.inverse);
  });

  it('logo vacío cuenta como sin logo', async () => {
    await renderWithTheme(<AgencyAvatar agency={{ ...agency, logoUrl: '' }} size={60} />);
    expect(screen.getByText('RA')).toBeOnTheScreen();
    expect(screen.queryByTestId('agency-avatar-logo')).toBeNull();
  });

  it('con logo muestra la imagen y, si falla, las iniciales', async () => {
    await renderWithTheme(
      <AgencyAvatar agency={{ ...agency, logoUrl: 'https://x.test/logo.png' }} />,
    );
    const logo = screen.getByTestId('agency-avatar-logo');
    expect(screen.queryByText('RA')).toBeNull();

    await fireEvent(logo, 'error', { nativeEvent: { error: 'HTTP 404' } });
    expect(screen.getByText('RA')).toBeOnTheScreen();
    expect(screen.queryByTestId('agency-avatar-logo')).toBeNull();
  });
});

describe('AgencyAvatar con el modelo de core', () => {
  it('acepta AgencySummary (iniciales del modelo)', async () => {
    const agency = new AgencySummary({
      id: 'ag-rutas',
      name: 'Rutas de Antioquia Cultural',
      city: 'Medellín',
      planCount: 6,
      rating: 4.5,
      reviewsTotal: 2,
    });
    await renderWithTheme(<AgencyAvatar agency={agency} />);
    expect(screen.getByText(agency.initials)).toBeOnTheScreen();
  });
});
