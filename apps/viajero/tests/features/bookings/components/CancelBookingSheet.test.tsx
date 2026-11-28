import { fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { CancellationPreview } from '@/core';
import { CancelBookingSheet } from '@/features/bookings/components/CancelBookingSheet';
import { darkPalette, lightPalette, type ThemeMode } from '@/ui/theme';

import { advanceTime } from '../../../support/reanimated';
import { icons, renderWithTheme } from '../../../ui/support/render-with-theme';
import { rawText } from '../../../support/raw-text';

/**
 * Hoja «¿Cancelar reserva?» (`FinalReservaDetalle`) sobre `BottomSheet`: el reembolso que daría la
 * política AHORA, antes de confirmar, y «Mantener» / «Sí, cancelar». La usan «Mis reservas» y el
 * detalle (`useBookingActions`); los flujos con la navegación real están en `views/cancel-booking.test`.
 */

function previewOf({ applies, percentage, amount, reason = 'motivo del servidor' }: { applies: boolean; percentage: number; amount: number; reason?: string }) {
  return new CancellationPreview({ applies, percentage, amount, hoursBefore: 30, reason });
}

async function renderSheet(v: CancellationPreview, { code = 'DIV-ABC123', mode = 'light' }: { code?: string; mode?: ThemeMode } = {}) {
  const handlers = { onKeep: jest.fn(), onConfirm: jest.fn() };
  await renderWithTheme(<CancelBookingSheet visible code={code} preview={v} {...handlers} />, { mode });
  await advanceTime(600);
  return handlers;
}

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;
const refundBox = () => screen.getByTestId('cancel-booking-refund');

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('es una hoja: título «¿Cancelar reserva?» como encabezado y el código en el párrafo', async () => {
  await renderSheet(previewOf({ applies: true, percentage: 100, amount: 330000 }), { code: 'DIV-FUT01' });

  expect(screen.getByTestId('cancel-booking-sheet').props.role).toBe('dialog');
  expect(screen.getByRole('header', { name: '¿Cancelar reserva?' })).toBeOnTheScreen();
  expect(screen.getByText('La reserva DIV-FUT01 se cancelará y los cupos volverán a estar disponibles.')).toBeOnTheScreen();
});

test('100 %: muestra el reembolso en la caja menta, con el aviso de que es de prueba', async () => {
  await renderSheet(previewOf({ applies: true, percentage: 100, amount: 330000 }));

  expect(within(refundBox()).getByText(/te devolvemos el 100 % \(\$ 330\.000\)/)).toBeOnTheScreen();
  expect(within(refundBox()).getByText(/Es un reembolso de prueba: no se mueve dinero real\./)).toBeOnTheScreen();
  expect(styleOf(refundBox())).toMatchObject({ backgroundColor: lightPalette.tonal, borderRadius: 16, padding: 14 });
  expect(styleOf(within(refundBox()).getByText(/te devolvemos/)).color).toBe(lightPalette.onMint);
  expect(icons('rotate-ccw')).toHaveLength(1);
});

test('el porcentaje y el monto no se separan de su signo si la política se parte en líneas', async () => {
  await renderSheet(previewOf({ applies: true, percentage: 50, amount: 150000 }));
  expect(rawText(screen.getByText(/te devolvemos/))).toContain('el 50 % ($ 150.000)');
});

test('50 %: el porcentaje parcial, el monto y la política del plan', async () => {
  await renderSheet(previewOf({ applies: true, percentage: 50, amount: 150000 }));
  expect(screen.getByText(/te devolvemos el 50 % \(\$ 150\.000\) según la política del plan/)).toBeOnTheScreen();
  expect(screen.queryByText(/100 %/)).toBeNull();
});

test('0 %: avisa que no hay reembolso, cita el motivo del servidor y va en rojo', async () => {
  await renderSheet(
    previewOf({ applies: false, percentage: 0, amount: 0, reason: 'Cancelación con menos de 24 h de anticipación: sin reembolso' }),
  );

  expect(screen.getByText(/no recibirás reembolso/)).toBeOnTheScreen();
  expect(screen.getByText(/Cancelación con menos de 24 h de anticipación: sin reembolso/)).toBeOnTheScreen();
  expect(screen.queryByText(/te devolvemos/)).toBeNull();
  expect(styleOf(refundBox()).backgroundColor).toBe(lightPalette.dangerContainer);
  expect(styleOf(screen.getByText(/no recibirás/)).color).toBe(lightPalette.onDangerContainer);
  expect(icons('alert-circle')).toHaveLength(1);
});

test('«Mantener» contorneado y «Sí, cancelar» relleno de peligro, los dos de 54', async () => {
  await renderSheet(previewOf({ applies: true, percentage: 100, amount: 1000 }));

  const keep = styleOf(screen.getByRole('button', { name: 'Mantener' }));
  const confirm = styleOf(screen.getByRole('button', { name: 'Sí, cancelar' }));
  expect(keep).toMatchObject({ minHeight: 54, borderColor: lightPalette.outline, backgroundColor: lightPalette.surface, flex: 1 });
  expect(confirm).toMatchObject({ minHeight: 54, backgroundColor: lightPalette.danger, flex: 1 });
  expect(styleOf(screen.getByText('Sí, cancelar')).color).toBe(lightPalette.surface);
});

test('«Sí, cancelar» confirma', async () => {
  const handlers = await renderSheet(previewOf({ applies: true, percentage: 100, amount: 1000 }));
  await fireEvent.press(screen.getByText('Sí, cancelar'));
  expect(handlers.onConfirm).toHaveBeenCalledTimes(1);
  expect(handlers.onKeep).not.toHaveBeenCalled();
});

test('«Mantener» y el velo («Mantener la reserva») mantienen', async () => {
  const handlers = await renderSheet(previewOf({ applies: true, percentage: 100, amount: 1000 }));
  await fireEvent.press(screen.getByText('Mantener'));
  expect(handlers.onKeep).toHaveBeenCalledTimes(1);

  const scrim = screen.getByTestId('cancel-booking-sheet-scrim', { includeHiddenElements: true });
  expect(scrim.props.accessibilityLabel).toBe('Mantener la reserva');
  await fireEvent.press(scrim);
  expect(handlers.onKeep).toHaveBeenCalledTimes(2);
  expect(handlers.onConfirm).not.toHaveBeenCalled();
});

test('en oscuro: la caja y el botón de peligro con la paleta oscura', async () => {
  await renderSheet(previewOf({ applies: true, percentage: 100, amount: 1000 }), { mode: 'dark' });

  expect(styleOf(refundBox()).backgroundColor).toBe(darkPalette.tonal);
  expect(styleOf(screen.getByRole('button', { name: 'Sí, cancelar' })).backgroundColor).toBe(darkPalette.danger);
  expect(styleOf(screen.getByText('Sí, cancelar')).color).toBe(darkPalette.surface);
});
