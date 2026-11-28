import { fireEvent, screen, within } from '@testing-library/react-native';
import { Platform, StyleSheet } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { bogotaInstant, formatShortDate, localDate, todayInBogota } from '@/core';
import { FiltersSheet, type FiltersSheetModel } from '@/features/catalog/components/FiltersSheet';
import { darkPalette, lightPalette, type ThemeMode } from '@/ui/theme';

import { advanceTime } from '../../../support/reanimated';
import { renderWithTheme } from '../../../ui/support/render-with-theme';

/**
 * Hoja «Filtros» (`FinalFiltros`) sobre `BottomSheet`: «Fecha del plan», «Precio máximo por persona»
 * con su deslizador, «Destino» con buscador local (sin tildes) y lista con check, y el pie fijo
 * «Limpiar» / «Aplicar filtros». Disposición en Android edge-to-edge (SDK 58): llega al borde
 * inferior real, el pie queda fuera del scroll y la lista de destinos no es un scroll anidado. Lo
 * que pasa en Explorar al aplicar (una sola consulta, chips) está en `views/filters.test.tsx`.
 */

type TreeNode = { type: unknown; props: Record<string, unknown>; parent: TreeNode | null };

const INSETS = { top: 24, left: 0, right: 0, bottom: 47 };
const DESTINATIONS = Array.from({ length: 30 }, (_, i) => `Destino ${i + 1}`);

function model(overrides: Partial<FiltersSheetModel> = {}): FiltersSheetModel {
  return { destination: null, maxPrice: null, date: null, destinations: DESTINATIONS, applyFilters: jest.fn(async () => {}), ...overrides };
}

async function renderSheet({ vm = model(), onClose = jest.fn(), mode = 'light' }: { vm?: FiltersSheetModel; onClose?: () => void; mode?: ThemeMode } = {}) {
  jest.replaceProperty(Platform, 'OS', 'android');
  const ui = (visible: boolean) => (
    <SafeAreaInsetsContext.Provider value={INSETS}>
      <FiltersSheet visible={visible} vm={vm} onClose={onClose} />
    </SafeAreaInsetsContext.Provider>
  );
  const result = await renderWithTheme(ui(true), { mode });
  return { ...result, vm, onClose, reopen: async () => {
    await result.rerender(ui(false));
    await advanceTime(600);
    await result.rerender(ui(true));
    await advanceTime(600);
  } };
}

function ancestors(el: TreeNode) {
  const list: TreeNode[] = [];
  for (let p = el.parent; p; p = p.parent) list.push(p);
  return list;
}
const isScroll = (n: TreeNode) => n.type === 'RCTScrollView';
const styleOf = (n: { props: Record<string, unknown> }) => StyleSheet.flatten(n.props.style as never) ?? {};
const sheet = () => within(screen.getByTestId('filters-sheet'));
const priceValue = () => sheet().getByTestId('price-value');
const destination = (name: string) => sheet().getByTestId(name === 'all' ? 'destination-all' : `destination-${name}`);

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('disposición', () => {
  test('el Modal dibuja bajo la barra de estado y la de navegación (edge-to-edge)', async () => {
    await renderSheet();

    const modal = ancestors(screen.getByTestId('filters-sheet') as unknown as TreeNode).find((n) => n.type === 'Modal')!;
    expect(modal.props.statusBarTranslucent).toBe(true);
    expect(modal.props.navigationBarTranslucent).toBe(true);
  });

  test('«Limpiar» y «Aplicar filtros» son una barra fija fuera del scroll, con el inset inferior como aire', async () => {
    await renderSheet();

    const footer = screen.getByTestId('filters-footer') as unknown as TreeNode;
    expect(within(footer as never).getByText('Limpiar')).toBeOnTheScreen();
    expect(within(footer as never).getByText('Aplicar filtros')).toBeOnTheScreen();
    expect(ancestors(footer).some(isScroll)).toBe(false);
    expect(ancestors(footer)).toContain(screen.getByTestId('filters-sheet'));
    // `BottomActionBar`: 14 + máx(12, inset), esquinas de 24 arriba y sombra hacia arriba (el mockup la tiene).
    expect(styleOf(footer).paddingBottom).toBe(14 + INSETS.bottom);
    expect(styleOf(footer).borderTopLeftRadius).toBe(24);
    expect(styleOf(footer).boxShadow).toBeDefined();
    // La hoja no repite el inset: lo pone el pie, pegado al borde inferior.
    expect(styleOf(screen.getByTestId('filters-sheet')).paddingBottom ?? 0).toBe(0);
  });

  test('la lista de destinos no es un scroll anidado: el gesto mueve toda la hoja', async () => {
    await renderSheet();

    expect(ancestors(destination('Destino 30') as unknown as TreeNode).filter(isScroll)).toHaveLength(1);
  });

  test('con teclado, la hoja sube con behavior="padding" también en Android', async () => {
    await renderSheet();

    // KeyboardAvoidingView con `padding` compone `paddingBottom` en su View; sin behavior, no.
    expect(styleOf(screen.getByTestId('filters-sheet-keyboard'))).toHaveProperty('paddingBottom');
  });

  test('título «Filtros», botón «Cerrar» arriba y el velo cierra con «Cerrar filtros»', async () => {
    const { onClose } = await renderSheet();

    expect(sheet().getByRole('header', { name: 'Filtros' })).toBeOnTheScreen();
    // Las secciones también son encabezados (los `h2` del mockup), para navegar por ellas.
    expect(sheet().getByRole('header', { name: 'Destino' })).toBeOnTheScreen();
    await fireEvent.press(sheet().getByRole('button', { name: 'Cerrar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar filtros', includeHiddenElements: true }));

    expect(onClose).toHaveBeenCalledTimes(2);
  });

  test('las tres secciones con los textos del mockup', async () => {
    await renderSheet();

    for (const title of ['Fecha del plan', 'Precio máximo por persona', 'Destino']) {
      expect(sheet().getByText(title)).toBeOnTheScreen();
    }
    // Los extremos del deslizador son decorativos (el valor lo anuncia el deslizador).
    expect(sheet().getByText('$ 50.000', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(sheet().getAllByText('Sin límite', { includeHiddenElements: true })).toHaveLength(2);
    expect(sheet().getAllByText('Sin límite')).toHaveLength(1);
    expect(sheet().getByPlaceholderText('Buscar destino…')).toBeOnTheScreen();
  });
});

describe('estado de la hoja', () => {
  test('arranca con los filtros activos: cambiar solo el precio no borra el destino', async () => {
    const day = localDate(2026, 11, 29);
    const { vm, onClose } = await renderSheet({ vm: model({ destination: 'Destino 3', maxPrice: 300000, date: day }) });

    expect(priceValue()).toHaveTextContent('$ 300.000');
    expect(destination('Destino 3').props.accessibilityState).toMatchObject({ selected: true });
    expect(sheet().getByRole('button', { name: formatShortDate(day) })).toBeOnTheScreen();

    await fireEvent(sheet().getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    await fireEvent.press(sheet().getByText('Aplicar filtros'));

    expect(vm.applyFilters).toHaveBeenCalledWith({ destination: 'Destino 3', maxPrice: 250000, date: day });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('«Limpiar» vacía fecha, precio, destino y la búsqueda de destinos (sin aplicar)', async () => {
    const { vm } = await renderSheet({ vm: model({ destination: 'Destino 3', maxPrice: 300000, date: localDate(2026, 11, 29) }) });
    await fireEvent.changeText(sheet().getByLabelText('Buscar destino'), 'destino 3');

    await fireEvent.press(sheet().getByText('Limpiar'));

    expect(priceValue()).toHaveTextContent('Sin límite');
    expect(sheet().getByRole('button', { name: 'Cualquier fecha' })).toBeOnTheScreen();
    expect(sheet().queryByRole('button', { name: 'Quitar fecha' })).toBeNull();
    expect(destination('all').props.accessibilityState).toMatchObject({ selected: true });
    expect(sheet().getByLabelText('Buscar destino').props.value).toBe('');
    expect(destination('Destino 30')).toBeOnTheScreen();
    expect(vm.applyFilters).not.toHaveBeenCalled();
  });

  test('«Aplicar filtros» sin cambios manda los tres en null y cierra', async () => {
    const { vm, onClose } = await renderSheet();

    await fireEvent.press(sheet().getByText('Aplicar filtros'));

    expect(vm.applyFilters).toHaveBeenCalledWith({ destination: null, maxPrice: null, date: null });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('al reabrir descarta lo que no se aplicó', async () => {
    const { reopen } = await renderSheet({ vm: model({ destination: 'Destino 2' }) });
    await fireEvent.press(destination('Destino 7'));
    expect(destination('Destino 7').props.accessibilityState).toMatchObject({ selected: true });

    await reopen();

    expect(destination('Destino 2').props.accessibilityState).toMatchObject({ selected: true });
    expect(destination('Destino 7').props.accessibilityState).toMatchObject({ selected: false });
  });
});

describe('destino', () => {
  async function renderWithPlaces() {
    return renderSheet({ vm: model({ destinations: ['Guatapé', 'Jardín', 'Jericó', 'Santa Fe de Antioquia'] }) });
  }

  test('el buscador filtra sin tildes ni mayúsculas y «Todos los destinos» siempre queda', async () => {
    await renderWithPlaces();

    await fireEvent.changeText(sheet().getByLabelText('Buscar destino'), 'JARDIN');

    expect(sheet().queryByTestId('destination-Guatapé')).toBeNull();
    expect(destination('Jardín')).toBeOnTheScreen();
    expect(sheet().getByText('Todos los destinos')).toBeOnTheScreen();

    await fireEvent.changeText(sheet().getByLabelText('Buscar destino'), 'je');
    expect(destination('Jericó')).toBeOnTheScreen();
    expect(sheet().queryByTestId('destination-Jardín')).toBeNull();
  });

  test('el elegido va en negrita con el check de la marca; los demás sin check', async () => {
    await renderWithPlaces();

    await fireEvent.press(destination('Jericó'));

    expect(within(destination('Jericó')).getByTestId('icon-check', { includeHiddenElements: true })).toBeTruthy();
    expect(within(destination('Jardín')).queryByTestId('icon-check', { includeHiddenElements: true })).toBeNull();
    expect(styleOf(within(destination('Jericó')).getByText('Jericó')).fontFamily).toBe('Manrope_800ExtraBold');
    expect(styleOf(within(destination('Jardín')).getByText('Jardín')).fontFamily).toBe('Manrope_600SemiBold');
    expect(destination('all').props.accessibilityState).toMatchObject({ selected: false });
  });
});

describe('fecha', () => {
  test('el calendario se abre en otra hoja; «Aceptar» elige el día y «Quitar fecha» lo quita', async () => {
    await renderSheet();
    await fireEvent.press(sheet().getByRole('button', { name: 'Cualquier fecha' }));
    await advanceTime(600);

    const calendar = within(screen.getByTestId('date-picker'));
    expect(calendar.getByRole('header')).toHaveTextContent('Seleccionar fecha');
    // Mañana en Bogotá (la suite corre en Asia/Tokio): el calendario arranca ahí.
    const today = todayInBogota();
    const tomorrow = localDate(today.getFullYear(), today.getMonth() + 1, today.getDate() + 1);
    await fireEvent.press(calendar.getByText('Aceptar'));
    await advanceTime(600);

    expect(screen.queryByTestId('date-picker')).toBeNull();
    expect(sheet().getByRole('button', { name: formatShortDate(tomorrow) })).toBeOnTheScreen();

    await fireEvent.press(sheet().getByRole('button', { name: 'Quitar fecha' }));
    expect(sheet().getByRole('button', { name: 'Cualquier fecha' })).toBeOnTheScreen();
  });

  test('en el calendario se elige otro día; los anteriores a hoy no se pueden tocar', async () => {
    jest.setSystemTime(bogotaInstant(2026, 11, 26, 12));
    await renderSheet();
    await fireEvent.press(sheet().getByRole('button', { name: 'Cualquier fecha' }));
    await advanceTime(600);
    const calendar = within(screen.getByTestId('date-picker'));

    expect(calendar.getByText('noviembre de 2026')).toBeOnTheScreen();
    expect(calendar.getByRole('button', { name: formatShortDate(new Date(2026, 10, 25)) })).toBeDisabled();
    await fireEvent.press(calendar.getByRole('button', { name: formatShortDate(new Date(2026, 10, 29)) }));
    expect(calendar.getByRole('button', { name: formatShortDate(new Date(2026, 10, 29)) }).props.accessibilityState).toMatchObject({ selected: true });

    await fireEvent.press(calendar.getByRole('button', { name: 'Mes siguiente' }));
    expect(calendar.getByText('diciembre de 2026')).toBeOnTheScreen();
    await fireEvent.press(calendar.getByRole('button', { name: 'Mes anterior' }));
    expect(calendar.getByRole('button', { name: 'Mes anterior' })).toBeDisabled();

    await fireEvent.press(calendar.getByText('Aceptar'));
    await advanceTime(600);
    expect(sheet().getByRole('button', { name: formatShortDate(new Date(2026, 10, 29)) })).toBeOnTheScreen();
  });

  test('«hoy» es el día de Bogotá, no el del teléfono: a las 22:00 del 25 en Bogotá (12:00 del 26 en Tokio)', async () => {
    jest.setSystemTime(new Date('2026-11-26T03:00:00Z'));
    await renderSheet();
    await fireEvent.press(sheet().getByRole('button', { name: 'Cualquier fecha' }));
    await advanceTime(600);
    const calendar = within(screen.getByTestId('date-picker'));

    // Hoy (25) se puede elegir y lleva el borde de «hoy»; el 24 ya pasó.
    const today = calendar.getByRole('button', { name: formatShortDate(localDate(2026, 11, 25)) });
    expect(today).toBeEnabled();
    expect(styleOf(within(today).getByText('25').parent as never)).toMatchObject({ borderColor: lightPalette.brand });
    expect(calendar.getByRole('button', { name: formatShortDate(localDate(2026, 11, 24)) })).toBeDisabled();
    // Arranca en mañana (26) en Bogotá.
    expect(calendar.getByRole('button', { name: formatShortDate(localDate(2026, 11, 26)) }).props.accessibilityState).toMatchObject({ selected: true });

    await fireEvent.press(calendar.getByText('Aceptar'));
    await advanceTime(600);
    expect(sheet().getByRole('button', { name: formatShortDate(localDate(2026, 11, 26)) })).toBeOnTheScreen();
  });

  test('«Cancelar» cierra el calendario sin cambiar la fecha', async () => {
    await renderSheet();
    await fireEvent.press(sheet().getByRole('button', { name: 'Cualquier fecha' }));
    await advanceTime(600);

    await fireEvent.press(within(screen.getByTestId('date-picker')).getByText('Cancelar'));
    await advanceTime(600);

    expect(screen.queryByTestId('date-picker')).toBeNull();
    expect(sheet().getByRole('button', { name: 'Cualquier fecha' })).toBeOnTheScreen();
  });
});

describe('colores de la paleta', () => {
  for (const [mode, p] of [
    ['light', lightPalette],
    ['dark', darkPalette],
  ] as const) {
    test(`${mode}: hoja surface, precio en la marca y la fecha elegida con borde de la marca`, async () => {
      await renderSheet({ vm: model({ maxPrice: 300000, date: localDate(2026, 11, 29) }), mode });

      expect(styleOf(screen.getByTestId('filters-sheet')).backgroundColor).toBe(p.surface);
      expect(styleOf(priceValue()).color).toBe(p.brand);
      const dateButton = sheet().getByRole('button', { name: formatShortDate(localDate(2026, 11, 29)) });
      expect(styleOf(dateButton).borderColor).toBe(p.brand);
      expect(styleOf(dateButton).backgroundColor).toBe(p.background);
    });
  }
});
