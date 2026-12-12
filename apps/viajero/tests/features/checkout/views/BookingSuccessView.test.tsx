import { fireEvent, screen, within } from '@testing-library/react-native';
import { Linking, StyleSheet } from 'react-native';

import { Booking, BookingStatus, formatLongDate, ItineraryStep, Payment, PaymentMethodOption, PaymentStatus, Plan, type Coordinates } from '@/core';
import { hideSnackbar, useCurrentSnackbar } from '@/features/shared/components/snackbar';
import { BookingSuccessView } from '@/features/checkout/views/BookingSuccessView';
import { AppRoutes } from '@/router';
import { darkPalette, lightPalette, type ThemeMode } from '@/ui/theme';

import { resetFakeRouter, fakeRouter } from '../../../support/fake-expo-router';
import { advanceTime, animatedTransform, getAnimatedStyle } from '../../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { renderScreen } from '../../../support/render-screen';
import { rawText } from '../../../support/raw-text';
import { icons } from '../../../ui/support/render-with-theme';
import { testPlan } from '../support/fake-catalog';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

const mockCopyText = jest.fn();
jest.mock('@/features/shared/device/clipboard', () => ({ copyText: (text: string) => mockCopyText(text) }));

/**
 * Confirmación (`FinalConfirmacion`, T12): el check que hace pop con su anillo y el tick que se
 * dibuja, el título y las tarjetas que entran escalonadas, la tarjeta `inverse` con el código y
 * «Copiar código», el detalle con «Pagado con …, ref. … (prueba)», el itinerario cortado con «+ N
 * pasos más en la app» y la barra con «Ver mis reservas» / «Seguir explorando».
 */

const styleOf = (el: { props: Record<string, unknown> }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

beforeEach(() => {
  resetFakeRouter();
  mockCopyText.mockClear();
});
afterEach(() => hideSnackbar());

function confirmedBooking({
  steps = 0,
  pax = 1,
  withPayment = true,
  itinerary,
  coordinates = null,
}: { steps?: number; pax?: number; withPayment?: boolean; itinerary?: ItineraryStep[]; coordinates?: Coordinates | null } = {}) {
  const base = testPlan({
    meetingPoint: 'Parque Berrío',
    itinerary: itinerary ?? Array.from({ length: steps }, (_, i) => new ItineraryStep({ time: `0${i}:00`, activity: `Paso ${i + 1}` })),
  });
  const plan = new Plan({ ...base, meetingPointCoordinates: coordinates });
  return new Booking({
    id: 'res-1',
    code: 'DIV-ABC123',
    planDateId: 'fecha-1',
    travelerId: 'v',
    pax,
    totalAmount: 150000 * pax,
    status: BookingStatus.confirmed,
    createdAt: new Date(),
    plan,
    planDate: plan.dates[0],
    payments: withPayment
      ? [
          new Payment({
            id: 'p-1',
            bookingId: 'res-1',
            method: PaymentMethodOption.nequi,
            status: PaymentStatus.approved,
            amount: 150000 * pax,
            reference: 'SIM-DIV-ABC123',
            provider: 'wompi',
            simulated: false,
          }),
        ]
      : [],
  });
}

async function open(booking = confirmedBooking(), mode: ThemeMode = 'light') {
  await renderScreen(<BookingSuccessView booking={booking} />, { mode });
}

describe('contenido', () => {
  test('título 28/800 como encabezado y el subtítulo', async () => {
    await open();
    expect(styleOf(screen.getByRole('header', { name: '¡Listo, nos vemos ahí!' }))).toMatchObject({
      fontSize: 28,
      lineHeight: 34,
      fontFamily: 'Manrope_800ExtraBold',
      letterSpacing: -0.56,
      color: lightPalette.ink,
    });
    expect(styleOf(screen.getByText('Tu reserva está confirmada y el cupo es tuyo.'))).toMatchObject({
      fontSize: 15,
      lineHeight: 22,
      color: lightPalette.body,
    });
  });

  test.each([
    ['claro', 'light', lightPalette],
    ['oscuro', 'dark', darkPalette],
  ] as const)('la cabecera es la sección teñida (%s): menta de borde a borde, también detrás de la barra de estado', async (_name, mode, p) => {
    await open(confirmedBooking(), mode);
    const header = styleOf(screen.getByTestId('confirmation-header'));
    expect(header).toMatchObject({ backgroundColor: p.mint, marginHorizontal: -16, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 });
    // Sube lo mismo que baja su contenido: el check queda donde estaba.
    expect(header.marginTop).toBe(-(header.paddingTop as number));
  });

  test('tarjeta `inverse` con «Código de reserva» y el código 24/800 seleccionable', async () => {
    await open();
    const card = screen.getByTestId('booking-code');
    expect(styleOf(card)).toMatchObject({ backgroundColor: lightPalette.inverse, borderRadius: 22, paddingVertical: 16, paddingHorizontal: 18 });
    expect(styleOf(within(card).getByText('Código de reserva'))).toMatchObject({ fontSize: 12, color: lightPalette.onInverseMuted });
    const code = within(card).getByText('DIV-ABC123');
    expect(code.props.selectable).toBe(true);
    expect(styleOf(code)).toMatchObject({ fontSize: 24, fontFamily: 'Manrope_800ExtraBold', letterSpacing: 0.96, color: lightPalette.onInverse });
  });

  test('«Copiar código» copia el código y lo avisa', async () => {
    let snackbar: ReturnType<typeof useCurrentSnackbar> = null;
    function Probe() {
      snackbar = useCurrentSnackbar();
      return null;
    }
    await renderScreen(
      <>
        <BookingSuccessView booking={confirmedBooking()} />
        <Probe />
      </>,
    );
    const copy = screen.getByRole('button', { name: 'Copiar código' });
    expect(styleOf(copy)).toMatchObject({ width: 44, height: 44 });
    await fireEvent.press(copy);
    expect(mockCopyText).toHaveBeenCalledWith('DIV-ABC123');
    expect(snackbar).toMatchObject({ text: 'Código copiado.' });
    expect(screen.getByText('Código copiado.')).toBeOnTheScreen();
  });

  test('detalle: título 17/800, fecha, personas y punto de encuentro con íconos en `ink`, total pagado y el pago', async () => {
    const booking = confirmedBooking({ pax: 2 });
    await open(booking);
    const detail = screen.getByTestId('trip-detail');
    expect(styleOf(detail)).toMatchObject({ borderRadius: 22, padding: 16, backgroundColor: lightPalette.surface });
    expect(styleOf(within(detail).getByText('Guatapé en un día'))).toMatchObject({ fontSize: 17, lineHeight: 22, fontFamily: 'Manrope_800ExtraBold' });
    expect(styleOf(within(detail).getByText(formatLongDate(booking.planDate!.date)))).toMatchObject({
      fontSize: 14,
      fontFamily: 'Manrope_600SemiBold',
      color: lightPalette.body,
    });
    expect(within(detail).getByText('2 personas')).toBeOnTheScreen();
    expect(within(detail).getByText('Parque Berrío')).toBeOnTheScreen();
    for (const name of ['calendar', 'users', 'map-pin']) {
      expect(icons(name).map(({ size, color }) => ({ size, color }))).toEqual([{ size: 17, color: lightPalette.ink }]);
    }
    expect(styleOf(within(detail).getByText('Total pagado'))).toMatchObject({ fontSize: 15, fontFamily: 'Manrope_700Bold' });
    expect(styleOf(within(detail).getByText('$ 300.000'))).toMatchObject({ fontSize: 20, fontFamily: 'Manrope_800ExtraBold' });
    expect(styleOf(within(detail).getByText('Pagado con Nequi, ref. SIM-DIV-ABC123 (prueba)'))).toMatchObject({
      fontSize: 13,
      color: lightPalette.muted,
    });
    // T5: la garantía de la salida cancelada, además de la política.
    expect(
      styleOf(within(detail).getByText('Compra protegida: reembolso según la política de cancelación, y del 100 % si la agencia cancela la salida.')),
    ).toMatchObject({
      fontSize: 12,
      lineHeight: 18,
      fontFamily: 'Manrope_700Bold',
      color: lightPalette.inkSecondary,
    });
  });

  test('sin pago registrado no hay línea de pago; sin itinerario, sin tarjeta de itinerario', async () => {
    await open(confirmedBooking({ withPayment: false }));
    expect(screen.queryByText(/^Pagado con/)).toBeNull();
    expect(screen.queryByText('Itinerario')).toBeNull();
    expect(screen.getByText('1 persona')).toBeOnTheScreen();
  });

  test('itinerario: los primeros 5 pasos (hora 13/800 en `ink`) y «+ 1 paso más en la app»', async () => {
    await open(confirmedBooking({ steps: 6 }));
    const itinerary = screen.getByTestId('confirmed-itinerary');
    expect(within(itinerary).getByRole('header', { name: 'Itinerario' })).toBeOnTheScreen();
    expect(within(itinerary).getByText('Paso 5')).toBeOnTheScreen();
    expect(within(itinerary).queryByText('Paso 6')).toBeNull();
    expect(styleOf(within(itinerary).getByText('00:00'))).toMatchObject({ fontSize: 13, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.ink });
    expect(styleOf(within(itinerary).getByText('Paso 1'))).toMatchObject({ fontSize: 14, lineHeight: 20, fontFamily: 'Manrope_600SemiBold' });
    expect(styleOf(within(itinerary).getByText('+ 1 paso más en la app'))).toMatchObject({ fontSize: 13, color: lightPalette.muted });
  });

  test('con 7 pasos, «+ 2 pasos más en la app»', async () => {
    await open(confirmedBooking({ steps: 7, pax: 2 }));
    expect(screen.getByText('+ 2 pasos más en la app')).toBeOnTheScreen();
  });

  test('un plan de un día: sin encabezados de día', async () => {
    await open(confirmedBooking({ steps: 3 }));
    const itinerary = within(screen.getByTestId('confirmed-itinerary'));
    expect(itinerary.getAllByRole('header').map((h) => rawText(h as never))).toEqual(['Itinerario']);
    expect(itinerary.queryByText(/^Día/)).toBeNull();
  });

  test('varios días: los primeros 5 pasos por día y hora, con «Día 1» / «Día 2» (14/800) sobre cada grupo', async () => {
    const itinerary = [
      new ItineraryStep({ day: 2, time: '06:30', activity: 'Amanecer' }),
      new ItineraryStep({ day: 1, time: '18:00', activity: 'Cena' }),
      new ItineraryStep({ day: 1, time: '07:30', activity: 'Salida' }),
      new ItineraryStep({ day: 2, time: '13:00', activity: 'Regreso' }),
      new ItineraryStep({ day: 1, time: '11:00', activity: 'Peñol' }),
      new ItineraryStep({ day: 2, time: '09:00', activity: 'Desayuno' }),
    ];
    await open(confirmedBooking({ itinerary }));

    const card = within(screen.getByTestId('confirmed-itinerary'));
    expect(card.getAllByRole('header').map((h) => rawText(h as never))).toEqual(['Itinerario', 'Día 1', 'Día 2']);
    expect(card.getAllByText(/./).map((t) => rawText(t as never))).toEqual([
      'Itinerario',
      'Día 1',
      '07:30',
      'Salida',
      '11:00',
      'Peñol',
      '18:00',
      'Cena',
      'Día 2',
      '06:30',
      'Amanecer',
      '09:00',
      'Desayuno',
      '+ 1 paso más en la app',
    ]);
    expect(styleOf(card.getByText('Día 2'))).toMatchObject({ fontSize: 14, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.ink });
  });

  describe('«Cómo llegar» al punto de encuentro', () => {
    const DIRECTIONS = 'Cómo llegar al punto de encuentro';
    const coordinates = { latitude: 6.2518, longitude: -75.5636 };

    // `Linking.openURL` ya es un `jest.fn` del preset (`spyOn` devuelve ese mismo): sus llamadas
    // sobreviven a `restoreAllMocks`, así que se limpian para no contarlas en otras pruebas.
    afterEach(() => jest.spyOn(Linking, 'openURL').mockClear());
    afterEach(() => jest.restoreAllMocks());

    test('con coordenadas: botón de texto en el detalle, bajo el punto de encuentro', async () => {
      await open(confirmedBooking({ coordinates }));
      const button = within(screen.getByTestId('trip-detail')).getByRole('button', { name: DIRECTIONS });
      expect(button.props.accessibilityHint).toBe('Abre Google Maps con la ruta');
    });

    test('tocarlo abre las rutas de Google Maps', async () => {
      const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(undefined);
      await open(confirmedBooking({ coordinates }));

      await fireEvent.press(screen.getByRole('button', { name: DIRECTIONS }));

      expect(openURL).toHaveBeenCalledWith('https://www.google.com/maps/dir/?api=1&destination=6.251800%2C-75.563600');
    });

    test('si no se puede abrir, lo avisa', async () => {
      jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('No Activity found to handle Intent'));
      await open(confirmedBooking({ coordinates }));

      await fireEvent.press(screen.getByRole('button', { name: DIRECTIONS }));

      expect(await screen.findByText('No pudimos abrir Google Maps. Busca el punto de encuentro en tu app de mapas.')).toBeOnTheScreen();
    });

    test('sin coordenadas: solo el punto de encuentro', async () => {
      await open(confirmedBooking());
      expect(within(screen.getByTestId('trip-detail')).getByText('Parque Berrío')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: DIRECTIONS })).toBeNull();
    });
  });

  test('barra: «Ver mis reservas» primario de 54 y «Seguir explorando» de texto; las dos reemplazan la pila (como `go`)', async () => {
    await open(confirmedBooking({ steps: 1 }));
    const bar = screen.getByTestId('confirmation-bar');
    expect(styleOf(within(bar).getByRole('button', { name: 'Ver mis reservas' }))).toMatchObject({ minHeight: 54, backgroundColor: lightPalette.brand });
    expect(styleOf(within(bar).getByRole('button', { name: 'Seguir explorando' }))).toMatchObject({ minHeight: 46, backgroundColor: 'transparent' });
    await fireEvent.press(screen.getByText('Ver mis reservas'));
    expect(fakeRouter.replace).toHaveBeenLastCalledWith(AppRoutes.bookings);
    await fireEvent.press(screen.getByText('Seguir explorando'));
    expect(fakeRouter.replace).toHaveBeenLastCalledWith(AppRoutes.explore);
  });

  test('oscuro: la tarjeta del código sigue invertida', async () => {
    await open(confirmedBooking(), 'dark');
    expect(styleOf(screen.getByTestId('booking-code'))).toMatchObject({ backgroundColor: darkPalette.inverse });
    expect(styleOf(screen.getByText('DIV-ABC123'))).toMatchObject({ color: darkPalette.onInverse });
  });
});

describe('check', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const pop = () => screen.getByTestId('confirmation-pop', { includeHiddenElements: true });
  const ring = () => screen.getByTestId('confirmation-ring', { includeHiddenElements: true });
  const tick = () => screen.getByTestId('confirmation-tick', { includeHiddenElements: true });

  test('círculo de la marca de 84 con el tick claro, oculto al lector', async () => {
    await open();
    const check = screen.getByTestId('confirmation-check', { includeHiddenElements: true });
    expect(check.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(styleOf(pop())).toMatchObject({ width: 84, height: 84, borderRadius: 42, backgroundColor: lightPalette.brand });
    expect(styleOf(ring())).toMatchObject({ backgroundColor: lightPalette.brand });
  });

  test('pop de 620 ms tras 120, anillo que se expande y se apaga, y el tick que se dibuja tras 480', async () => {
    await open();
    expect(animatedTransform(pop(), 'scale')).toBe(0);
    expect(getAnimatedStyle(ring()).opacity).toBeCloseTo(0.6, 5);
    expect(animatedTransform(ring(), 'scale')).toBeCloseTo(0.8, 5);
    expect(getAnimatedStyle(tick()).width).toBe(0);

    await advanceTime(120 + 300);
    // El resorte del pop (.3, 1.6, .5, 1) se pasa de 1 antes de volver.
    expect(animatedTransform(pop(), 'scale')!).toBeGreaterThan(1);
    expect(getAnimatedStyle(tick()).width).toBe(0);

    await advanceTime(500);
    expect(animatedTransform(pop(), 'scale')).toBeCloseTo(1, 3);
    expect(getAnimatedStyle(tick()).width).toBeCloseTo(40, 0);

    await advanceTime(400);
    expect(getAnimatedStyle(ring()).opacity).toBe(0);
    expect(animatedTransform(ring(), 'scale')).toBeCloseTo(1.6, 3);
  });

  test('con reduce motion el check no anima: ya está entero, con el tick y sin anillo', async () => {
    enableReduceMotion();
    await open();
    await settleReduceMotion();
    await advanceTime(16);
    expect(animatedTransform(pop(), 'scale')).toBe(1);
    expect(getAnimatedStyle(tick()).width).toBe(40);
    expect(getAnimatedStyle(ring()).opacity).toBe(0);
  });
});
