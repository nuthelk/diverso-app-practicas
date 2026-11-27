import { screen } from '@testing-library/react-native';
import { Animated, StyleSheet } from 'react-native';

import {
  DiversoLogo,
  EmptyState,
  SectionLabel,
  Skeleton,
  Text,
  PageTitle,
} from '@/ui/components';
import { Curves, lightTheme, darkTheme, withAlpha } from '@/ui/theme';

import { icon, renderWithTheme } from '../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

describe('SectionLabel', () => {
  it('en mayúsculas 11.5 w700 ls 1.2 onSurfaceVariant con 10 abajo', async () => {
    await renderWithTheme(<SectionLabel text="Itinerario" />);
    const s = styleOf(screen.getByText('ITINERARIO'));
    expect(s.fontSize).toBe(11.5);
    expect(s.fontFamily).toBe('Manrope_700Bold');
    expect(s.letterSpacing).toBe(1.2);
    expect(s.color).toBe(lightTheme.colorScheme.onSurfaceVariant);
    expect(styleOf(screen.getByTestId('section-label')).paddingBottom).toBe(10);
  });

  it('con acción a la derecha', async () => {
    await renderWithTheme(<SectionLabel text="Reseñas" action={<Text>Ver todas</Text>} />);
    expect(screen.getByText('Ver todas')).toBeOnTheScreen();
  });
});

describe('PageTitle', () => {
  it('28 w800 ls -1 altura 1.1 onSurface, una línea, encabezado', async () => {
    await renderWithTheme(<PageTitle text="Agencias" />, { mode: 'dark' });
    const title = screen.getByRole('header', { name: 'Agencias' });
    const s = styleOf(title);
    expect(s.fontSize).toBe(28);
    expect(s.fontFamily).toBe('Manrope_800ExtraBold');
    expect(s.letterSpacing).toBe(-1);
    expect(s.lineHeight).toBeCloseTo(30.8, 5);
    // Port de cabeceras_test: en oscuro el título se lee (onSurface del tema oscuro).
    expect(s.color).toBe(darkTheme.colorScheme.onSurface);
    expect(title.props.numberOfLines).toBe(1);
    expect(title.props.ellipsizeMode).toBe('tail');
  });
});

describe('EmptyState', () => {
  it('ícono en círculo, título, mensaje, detalle monospace y acción', async () => {
    await renderWithTheme(
      <EmptyState
        icon="cloud_off_rounded"
        title="Sin conexión"
        message="No pudimos cargar los planes."
        details="SocketException: x"
        action={<Text>Reintentar</Text>}
      />,
    );
    const ic = icon('cloud_off_rounded');
    expect(ic.size).toBe(30);
    expect(ic.color).toBe(lightTheme.colorScheme.onSurfaceVariant);
    expect(styleOf(screen.getByTestId('empty-state-icon')).backgroundColor).toBe(
      lightTheme.colorScheme.surfaceContainerHigh,
    );

    const title = styleOf(screen.getByText('Sin conexión'));
    expect(title.fontSize).toBe(17);
    expect(title.fontFamily).toBe('Manrope_700Bold');
    expect(title.letterSpacing).toBe(-0.3);
    // El título no fija color: hereda el del texto por defecto, como en Flutter.
    expect(title.color).toBe(lightTheme.textColor);

    const message = styleOf(screen.getByText('No pudimos cargar los planes.'));
    expect(message.fontSize).toBe(13.5);
    expect(message.lineHeight).toBeCloseTo(13.5 * 1.45, 5);
    expect(message.textAlign).toBe('center');
    expect(message.color).toBe(lightTheme.colorScheme.onSurfaceVariant);

    const details = styleOf(screen.getByText('SocketException: x'));
    expect(details.fontSize).toBe(11);
    expect(details.lineHeight).toBeCloseTo(11 * 1.35, 5);
    expect(details.color).toBe(withAlpha(lightTheme.colorScheme.onSurfaceVariant, 0.75));
    expect(String(details.fontFamily)).toMatch(/mono|Menlo|Courier/i);

    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
  });

  it('sin detalle ni acción', async () => {
    await renderWithTheme(<EmptyState icon="search_off_rounded" title="Nada" message="Probá otro filtro." />);
    expect(screen.getByText('Nada')).toBeOnTheScreen();
    expect(screen.queryByTestId('empty-state-details')).toBeNull();
  });
});

describe('Skeleton', () => {
  afterEach(() => jest.restoreAllMocks());

  it('caja surfaceContainerHigh 16 de alto y radio 10 por defecto, arranca en .45', async () => {
    await renderWithTheme(<Skeleton />);
    const s = styleOf(screen.getByTestId('skeleton'));
    expect(s.backgroundColor).toBe(lightTheme.colorScheme.surfaceContainerHigh);
    expect(s.height).toBe(16);
    expect(s.borderRadius).toBe(10);
    expect(s.opacity).toBeCloseTo(0.45, 5);
  });

  it('pulso: .45 → 1 → .45 en tramos de 1100 ms easeInOut, en bucle', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    const loop = jest.spyOn(Animated, 'loop');
    await renderWithTheme(<Skeleton />);
    const steps = timing.mock.calls.map(([, config]) => config);
    expect(steps).toEqual([
      expect.objectContaining({ toValue: 1, duration: 1100, easing: Curves.easeInOut.fn }),
      expect.objectContaining({ toValue: 0.45, duration: 1100, easing: Curves.easeInOut.fn }),
    ]);
    expect(loop).toHaveBeenCalledTimes(1);
  });

  it('medidas propias', async () => {
    await renderWithTheme(<Skeleton width={120} height={22} radius={6} />);
    const s = styleOf(screen.getByTestId('skeleton'));
    expect([s.width, s.height, s.borderRadius]).toEqual([120, 22, 6]);
  });
});

describe('DiversoLogo', () => {
  it('máscara del colibrí teñida, 48 por defecto, sin semántica', async () => {
    await renderWithTheme(<DiversoLogo />);
    const logo = screen.getByTestId('diverso-logo', { includeHiddenElements: true });
    const s = styleOf(logo);
    expect(s.width).toBe(48);
    expect(s.height).toBe(48);
    expect(s.tintColor).toBe('#FFFFFF');
    expect(logo.props.accessible).toBe(false);
  });

  it('color y tamaño del llamador', async () => {
    await renderWithTheme(<DiversoLogo color="#1F6A4F" size={64} />);
    const s = styleOf(screen.getByTestId('diverso-logo', { includeHiddenElements: true }));
    expect([s.width, s.tintColor]).toEqual([64, '#1F6A4F']);
  });
});
