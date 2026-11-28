import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { BookingStatus, type BookingRepository, type Public } from '@/core';
import { BookingConfirmationView } from '@/features/checkout/views/BookingConfirmationView';
import { AppRoutes } from '@/router';
import { lightPalette } from '@/ui/theme';

import { createGate } from '../../../support/gate';
import { testDependencies, stub } from '../../../support/test-dependencies';
import { resetFakeRouter, fakeRouter } from '../../../support/fake-expo-router';
import { renderScreen } from '../../../support/render-screen';
import { FakeBookings, testBooking } from '../support/fake-bookings';
import { testPlan } from '../support/fake-catalog';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * `/reserva/:bookingId` con las primitivas Niebla (T12): mientras carga, el progreso de la marca; si
 * falla o la reserva está cancelada, `StatusMessage` con «Ver mis reservas»; confirmada, la
 * confirmación de `FinalConfirmacion` (su entrada es el pop del check: ya no hay zoom de pantalla).
 */

const styleOf = (el: { props: Record<string, unknown> }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

beforeEach(resetFakeRouter);

async function open(bookings: FakeBookings) {
  await renderScreen(<BookingConfirmationView bookingId="res-1" />, {
    dependencies: testDependencies({ bookings: stub<Public<BookingRepository>>('BookingRepository', bookings) }),
  });
}

test('cargando: el progreso de la marca y «Volver»', async () => {
  const bookings = new FakeBookings([testBooking({ plan: testPlan() })]);
  bookings.gate = createGate();
  await open(bookings);
  expect(screen.getByTestId('confirmation-loading').props.color).toBe(lightPalette.brand);
  await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
  expect(fakeRouter.replace).toHaveBeenCalledWith(AppRoutes.bookings);
});

test('error: «No pudimos cargar la reserva» con «Ver mis reservas» tonal', async () => {
  await open(new FakeBookings());
  expect(await screen.findByRole('header', { name: 'No pudimos cargar la reserva' })).toBeOnTheScreen();
  const button = screen.getByRole('button', { name: 'Ver mis reservas' });
  expect(styleOf(button)).toMatchObject({ backgroundColor: lightPalette.mint });
  await fireEvent.press(button);
  expect(fakeRouter.replace).toHaveBeenCalledWith(AppRoutes.bookings);
});

test('cancelada: «Reserva cancelada» con su código', async () => {
  await open(new FakeBookings([testBooking({ status: BookingStatus.cancelled, code: 'DIV-ABC123', plan: testPlan() })]));
  expect(await screen.findByRole('header', { name: 'Reserva cancelada' })).toBeOnTheScreen();
  expect(screen.getByText(/La reserva DIV-ABC123 está cancelada\./)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Ver mis reservas' })).toBeOnTheScreen();
});

test('confirmada: la confirmación, sin el zoom de pantalla viejo', async () => {
  await open(new FakeBookings([testBooking({ plan: testPlan() })]));
  expect(await screen.findByTestId('booking-success')).toBeOnTheScreen();
  expect(styleOf(screen.getByTestId('screen-BookingConfirmationView')).transform).toBeUndefined();
  expect(screen.getByTestId('screen-BookingConfirmationView').props.style).not.toHaveProperty('opacity');
});
