import { fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { ExperienceCategory, localDate, Plan, PlanDate, PlanStatus, utcDate } from '@/core';
import { DateSheet } from '@/features/plan/components/DateSheet';
import { dateGroups } from '@/features/plan/model/date-options';
import { darkPalette, lightPalette, type ThemeMode } from '@/ui/theme';

import { advanceTime } from '../../../support/reanimated';
import { renderWithTheme } from '../../../ui/support/render-with-theme';

/**
 * Hoja «Elige la fecha» (`FinalPlan`) sobre `BottomSheet` (`dateSheet`): un grupo por mes
 * (`radiogroup` con el nombre del mes), cada salida como `radio` con su caja día de la semana /
 * número, la fecha larga y la píldora de cupos; las agotadas a opacidad .5 y deshabilitadas; el
 * botón fijo con «Mantener esta fecha» / «Elegir …». Lo que pasa en la ficha al confirmar está en
 * `views/PlanDetailView.test.tsx`.
 */

const THURSDAY = utcDate(2026, 11, 26, 17);
const INSETS = { top: 24, left: 0, right: 0, bottom: 34 };

const departure = (id: string, month: number, day: number, spots: number) =>
  new PlanDate({ id, planId: 'p', date: localDate(2026, month, day), totalSpots: 30, availableSpots: spots });

const PLAN = new Plan({
  id: 'p',
  agencyId: 'ag',
  title: 'Fin de semana en Guatapé — 2 días',
  destination: 'Guatapé',
  category: ExperienceCategory.relax,
  priceCop: 475000,
  status: PlanStatus.published,
  departureMinutes: 7 * 60,
  dates: [departure('nov-29', 11, 29, 22), departure('dec-02', 12, 2, 23), departure('dec-08', 12, 8, 8), departure('dec-12', 12, 12, 0)],
});
const GROUPS = dateGroups(PLAN, THURSDAY);

async function renderSheet({
  pendingId = 'nov-29',
  confirmLabel = 'Mantener esta fecha',
  mode = 'light',
}: { pendingId?: string; confirmLabel?: string; mode?: ThemeMode } = {}) {
  const handlers = { onPick: jest.fn(), onConfirm: jest.fn(), onClose: jest.fn() };
  await renderWithTheme(
    <SafeAreaInsetsContext.Provider value={INSETS}>
      <DateSheet visible groups={GROUPS} pendingId={pendingId} confirmLabel={confirmLabel} {...handlers} />
    </SafeAreaInsetsContext.Provider>,
    { mode },
  );
  await advanceTime(600);
  return handlers;
}

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;
const option = (id: string) => screen.getByTestId(`date-option-${id}`);

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('título y subtítulo del mockup; el velo se llama «Cerrar sin cambiar la fecha»', async () => {
  const { onClose } = await renderSheet();

  expect(screen.getByRole('header', { name: 'Elige la fecha' })).toBeOnTheScreen();
  expect(screen.getByText('Salidas disponibles de este plan, con sus cupos')).toBeOnTheScreen();

  await fireEvent.press(screen.getByTestId('date-sheet-scrim', { includeHiddenElements: true }));
  expect(onClose).toHaveBeenCalled();
  expect(screen.getByTestId('date-sheet-scrim', { includeHiddenElements: true }).props.accessibilityLabel).toBe(
    'Cerrar sin cambiar la fecha',
  );
});

test('un grupo por mes, con su nombre como etiqueta del radiogroup', async () => {
  await renderSheet();

  const november = screen.getByTestId('date-group-2026-11');
  const december = screen.getByTestId('date-group-2026-12');
  expect(november.props.accessibilityRole).toBe('radiogroup');
  expect(november.props.accessibilityLabel).toBe('Noviembre 2026');
  expect(within(november).getByText('Noviembre 2026')).toBeOnTheScreen();
  expect(within(december).getAllByRole('radio')).toHaveLength(3);
});

test('cada salida: caja con el día de la semana y el número, fecha larga y cupos', async () => {
  await renderSheet();

  const sunday = within(option('nov-29'));
  expect(sunday.getByText('DOM')).toBeOnTheScreen();
  expect(sunday.getByText('29')).toBeOnTheScreen();
  expect(sunday.getByText('Domingo 29 de noviembre')).toBeOnTheScreen();
  expect(sunday.getByText('22 cupos')).toBeOnTheScreen();
  expect(within(option('dec-08')).getByText('Últimos 8 cupos')).toBeOnTheScreen();
  expect(within(option('dec-12')).getByText('Agotado')).toBeOnTheScreen();
  expect(option('nov-29').props.accessibilityLabel).toBe('Domingo 29 de noviembre, 22 cupos');
});

test('la pendiente va marcada (checked) con el borde y el tinte de la marca', async () => {
  await renderSheet({ pendingId: 'dec-02' });

  expect(option('dec-02').props.accessibilityState).toMatchObject({ checked: true });
  expect(option('nov-29').props.accessibilityState).toMatchObject({ checked: false });
  expect(styleOf(option('dec-02'))).toMatchObject({ borderWidth: 2, borderColor: lightPalette.brand, backgroundColor: lightPalette.selectedTint });
  expect(styleOf(option('nov-29'))).toMatchObject({ borderWidth: 1.5, borderColor: lightPalette.border, backgroundColor: lightPalette.surface });
  expect(styleOf(within(option('dec-02')).getByTestId('date-box'))).toMatchObject({ backgroundColor: lightPalette.brand });
  expect(within(option('dec-02')).getByTestId('date-radio-check', { includeHiddenElements: true })).toBeTruthy();
  expect(within(option('nov-29')).queryByTestId('date-radio-check', { includeHiddenElements: true })).toBeNull();
});

test('elegir una con cupos avisa; una agotada está deshabilitada a .5 y no avisa', async () => {
  const { onPick } = await renderSheet();

  await fireEvent.press(option('dec-08'));
  expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ id: 'dec-08' }));

  onPick.mockClear();
  const soldOut = option('dec-12');
  expect(soldOut.props.accessibilityState).toMatchObject({ disabled: true, checked: false });
  expect(styleOf(soldOut).opacity).toBe(0.5);
  await fireEvent.press(soldOut);
  expect(onPick).not.toHaveBeenCalled();
});

test('el botón fijo lleva la etiqueta que le dan y confirma', async () => {
  const { onConfirm } = await renderSheet({ pendingId: 'dec-02', confirmLabel: 'Elegir miércoles 2 de diciembre' });

  const confirm = screen.getByRole('button', { name: 'Elegir miércoles 2 de diciembre' });
  // Fuera del scroll de las salidas: siempre a la vista.
  expect(within(screen.getByTestId('date-sheet-content')).queryByRole('button', { name: 'Elegir miércoles 2 de diciembre' })).toBeNull();
  await fireEvent.press(confirm);
  expect(onConfirm).toHaveBeenCalled();
});

test('en oscuro usa la paleta oscura', async () => {
  await renderSheet({ pendingId: 'dec-02', mode: 'dark' });

  expect(styleOf(option('dec-02'))).toMatchObject({ borderColor: darkPalette.brand, backgroundColor: darkPalette.selectedTint });
  expect(styleOf(option('nov-29'))).toMatchObject({ backgroundColor: darkPalette.surface });
});
