import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { Linking, StyleSheet } from 'react-native';

import {
  Agency,
  bogotaInstant,
  Booking,
  BookingStatus,
  CancellationSource,
  ExperienceCategory,
  localDate,
  Payment,
  PaymentMethodOption,
  PaymentStatus,
  Plan,
  PlanStatus,
  Refund,
  RefundStatus,
  SHORT_DAY_NAMES,
  SHORT_MONTH_NAMES,
  todayInBogota,
  VerificationStatus,
  type BookingRepository,
  type Public,
} from '@/core';
import { bookingAccessibilityLabel } from '@/features/bookings/model/booking-format';
import { BookingsView } from '@/features/bookings/views/BookingsView';
import { lightPalette } from '@/ui/theme';
import { hideSnackbar, showSnackbar } from '@/features/shared/components/snackbar';
import { forgetPreloadedBooking } from '@/features/bookings/navigation/between-screens';

import { testDependencies, stub } from '../../../support/test-dependencies';
import { resetFakeRouter, fakeRouter } from '../../../support/fake-expo-router';
import { setWindowSize, renderScreen, restoreWindowSize } from '../../../support/render-screen';
import { advanceTime, animatedTransform } from '../../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { icons } from '../../../ui/support/render-with-theme';
import { settleScreen } from '../support';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * «Mis reservas» (`FinalReservas`) con salidas reales (relativas a hoy): «Cancelar» solo antes de
 * salir, «Reseñar» solo después, los viajes que ya salieron viven en «Historial» y la lista nunca pasa
 * por encima del título ni del segmentado. Sin red ni Supabase, con
 * el diseño Niebla de la tarjeta.
 */

afterEach(() => {
  hideSnackbar();
  forgetPreloadedBooking();
});

const DAY_MS = 24 * 60 * 60 * 1000;

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

interface BookingOptions {
  status?: BookingStatus;
  plan?: Plan | null;
  hasReview?: boolean;
  /** Con un pago aprobado (una cancelada pagada sin reembolso dice «Sin reembolso»). */
  paid?: boolean;
}

function bookingAt(code: string, departureAt: Date, { status = BookingStatus.confirmed, plan = null, hasReview = false, paid = false }: BookingOptions = {}) {
  return new Booking({
    id: code,
    code,
    planDateId: 'pd',
    travelerId: 'v',
    pax: 2,
    totalAmount: 190000,
    status,
    createdAt: new Date(Date.now() - 40 * DAY_MS),
    departureAt,
    plan,
    hasReview,
    payments: paid
      ? [
          new Payment({
            id: `pay-${code}`,
            bookingId: code,
            method: PaymentMethodOption.nequi,
            status: PaymentStatus.approved,
            amount: 190000,
            reference: 'SIM-1',
            provider: 'wompi',
            simulated: true,
          }),
        ]
      : [],
  });
}

function bookingIn(code: string, days: number, options: BookingOptions = {}) {
  return bookingAt(code, new Date(Date.now() + days * DAY_MS), options);
}

function plan({ photos = [], withAgency = true }: { photos?: string[]; withAgency?: boolean } = {}) {
  return new Plan({
    id: 'plan-1',
    agencyId: 'ag',
    title: 'Comuna 13 y memoria',
    destination: 'Medellín',
    category: ExperienceCategory.culture,
    priceCop: 95000,
    status: PlanStatus.published,
    photos,
    agency: withAgency
      ? new Agency({
          id: 'ag',
          name: 'EcoAndes Viajes',
          rntNumber: '12345',
          commercialRegistration: '999',
          verificationStatus: VerificationStatus.verified,
        })
      : null,
  });
}

async function renderBookings(bookings: Booking[]) {
  await setWindowSize(800, 1400);
  const repo = stub<Public<BookingRepository>>('BookingRepository', { myBookings: async () => bookings });
  await renderScreen(<BookingsView />, { dependencies: testDependencies({ bookings: repo }) });
  await settleScreen();
}

const tap = async (text: string) => {
  await fireEvent.press(screen.getByText(text));
  await settleScreen();
};

beforeEach(resetFakeRouter);
afterEach(restoreWindowSize);

test('una confirmada que ya salió está en «Historial», sin «Cancelar» y con «Reseñar»', async () => {
  await renderBookings([bookingIn('PASADA', -5), bookingIn('FUTURA', 5)]);

  expect(screen.getByText('Próximas (1)')).toBeOnTheScreen();
  expect(screen.getByText('Historial (1)')).toBeOnTheScreen();

  // Próximas: solo la futura, con «Cancelar» y sin «Reseñar».
  expect(screen.getByText('FUTURA')).toBeOnTheScreen();
  expect(screen.queryByText('PASADA')).toBeNull();
  expect(screen.getByText('Cancelar')).toBeOnTheScreen();
  expect(screen.queryByText('Reseñar')).toBeNull();

  await tap('Historial (1)');

  expect(screen.getByText('PASADA')).toBeOnTheScreen();
  expect(screen.queryByText('FUTURA')).toBeNull();
  expect(screen.queryByText('Cancelar')).toBeNull();
  expect(screen.getByText('Reseñar')).toBeOnTheScreen();
});

test('las pestañas se anuncian como pestañas, con la seleccionada marcada', async () => {
  await renderBookings([bookingIn('FUTURA', 5)]);

  const [upcomingTab, historyTab] = screen.getAllByRole('tab');
  expect(upcomingTab).toBeSelected();
  expect(historyTab).not.toBeSelected();
});

test('el viaje de mañana no se puede reseñar todavía', async () => {
  await renderBookings([bookingIn('MANANA', 1)]);

  expect(screen.queryByText('Reseñar')).toBeNull();
  expect(screen.getByText('Cancelar')).toBeOnTheScreen();
});

test('la lista queda debajo del título y las pestañas (no se desplazan con ella)', async () => {
  await renderBookings(Array.from({ length: 9 }, (_, i) => bookingIn(`FUT${i}`, 3 + i)));

  // El título y las pestañas están FUERA del
  // área desplazable (la lista ocupa el resto de la pantalla, debajo).
  const list = screen.getByTestId('bookings-list');
  expect(within(list).getByText('FUT0')).toBeOnTheScreen();
  expect(within(list).queryByText('Mis reservas')).toBeNull();
  expect(within(list).queryByText('Próximas (9)')).toBeNull();
  expect(screen.getByText('Mis reservas')).toBeOnTheScreen();
});

describe('tarjeta con la foto del plan', () => {
  test('con foto: imagen de cabecera con la fecha y el estado encima, título y agencia', async () => {
    await renderBookings([bookingIn('FUT', 5, { plan: plan({ photos: ['https://fotos.test/a.jpg', 'https://fotos.test/b.jpg'] }) })]);

    expect(screen.getByTestId('booking-photo')).toBeOnTheScreen();
    expect(screen.queryByTestId('booking-no-photo')).toBeNull();
    expect(screen.getByText('Comuna 13 y memoria')).toBeOnTheScreen();
    expect(screen.getByText('EcoAndes Viajes')).toBeOnTheScreen();
    // El código es una etiqueta; personas y total son un pie propio.
    expect(screen.getByText('FUT')).toBeOnTheScreen();
    expect(screen.getByText('2 personas')).toBeOnTheScreen();
    expect(screen.getByText('$ 190.000')).toBeOnTheScreen();

    // La insignia de fecha y la píldora de estado van DENTRO de la cabecera (sobre la foto); el
    // título, debajo (fuera de ella).
    const header = screen.getByTestId('booking-header');
    expect(within(header).getByTestId('date-badge')).toBeOnTheScreen();
    expect(within(header).getByText('Confirmada')).toBeOnTheScreen();
    expect(within(header).queryByText('Comuna 13 y memoria')).toBeNull();
  });

  test('sin foto: respaldo en su lugar, sin pedir imagen, con fecha, estado y acciones', async () => {
    await renderBookings([bookingIn('FUT', 5, { plan: plan({ withAgency: false }) })]);

    expect(screen.queryByTestId('booking-photo')).toBeNull();
    expect(screen.getByTestId('booking-no-photo')).toBeOnTheScreen();
    expect(screen.getByText('🏘️')).toBeOnTheScreen();
    expect(screen.getByTestId('date-badge')).toBeOnTheScreen();
    expect(screen.getByText('Confirmada')).toBeOnTheScreen();
    expect(screen.getByText('Comuna 13 y memoria')).toBeOnTheScreen();
    expect(screen.queryByText('EcoAndes Viajes')).toBeNull(); // sin agencia no hay línea de agencia
    expect(screen.getByText('Cancelar')).toBeOnTheScreen();
  });

  test('reserva sin plan cargado: título de respaldo y respaldo de foto', async () => {
    await renderBookings([bookingIn('FUT', 5)]);

    expect(screen.getByText('Plan')).toBeOnTheScreen();
    expect(screen.getByTestId('booking-no-photo')).toBeOnTheScreen();
  });

  test('en el historial se apaga la foto y no la tarjeta: los textos conservan su contraste', async () => {
    await renderBookings([
      bookingIn('PASADA', -5, { plan: plan({ photos: ['https://fotos.test/a.jpg'] }) }),
      bookingIn('FUTURA', 5, { plan: plan({ photos: ['https://fotos.test/a.jpg'] }) }),
    ]);
    expect(styleOf(screen.getByTestId('booking-photo-frame')).opacity).toBe(1);

    await tap('Historial (1)');

    expect(styleOf(screen.getByTestId('booking-card-PASADA')).opacity ?? 1).toBe(1);
    expect(styleOf(screen.getByTestId('booking-photo-frame')).opacity).toBe(0.7);
  });
});

describe('tarjeta como `FinalReservas`', () => {
  // Salidas a una hora de Bogotá (la suite corre en Asia/Tokio): la tarjeta las lee en Bogotá.
  const TODAY = todayInBogota();
  const dayIn = (days: number) => localDate(TODAY.getFullYear(), TODAY.getMonth() + 1, TODAY.getDate() + days);
  const inDays = (days: number, hour = 9) => bogotaInstant(TODAY.getFullYear(), TODAY.getMonth() + 1, TODAY.getDate() + days, hour, 0);

  test('tarjeta de lista: `surface`, borde 1 `border`, radio 26; foto de 118', async () => {
    await renderBookings([bookingIn('ANTES', 2, { plan: plan() }), bookingIn('FUT', 5, { plan: plan() })]);

    expect(styleOf(screen.getByTestId('booking-card-FUT'))).toMatchObject({
      backgroundColor: lightPalette.surface,
      borderWidth: 1,
      borderColor: lightPalette.border,
      borderRadius: 26,
      overflow: 'hidden',
    });
    expect(styleOf(screen.getByTestId('booking-footer-FUT')).borderTopColor).toBe(lightPalette.divider);
    for (const header of screen.getAllByTestId('booking-header')) expect(styleOf(header).height).toBe(118);
  });

  test('el próximo viaje confirmado es la sección teñida: menta con su borde; los demás no', async () => {
    await renderBookings([
      bookingIn('PEND', 1, { plan: plan(), status: BookingStatus.pendingPayment }),
      bookingIn('PROX', 3, { plan: plan() }),
      bookingIn('LUEGO', 9, { plan: plan() }),
    ]);

    expect(styleOf(screen.getByTestId('booking-card-PROX'))).toMatchObject({ backgroundColor: lightPalette.mint, borderColor: lightPalette.mintBorder });
    expect(styleOf(screen.getByTestId('booking-footer-PROX')).borderTopColor).toBe(lightPalette.mintBorder);
    // Sin pagar todavía no hay viaje que celebrar, aunque salga antes.
    for (const id of ['PEND', 'LUEGO']) expect(styleOf(screen.getByTestId(`booking-card-${id}`)).backgroundColor).toBe(lightPalette.surface);
  });

  test('sobre la foto: caja día/MES, estado y código; los tres del mockup', async () => {
    const departure = dayIn(6);
    await renderBookings([bookingAt('DIV-FUT02', inDays(6), { plan: plan() })]);

    const header = within(screen.getByTestId('booking-header'));
    const box = screen.getByTestId('date-badge');
    expect(styleOf(box)).toMatchObject({ width: 48, height: 52, borderRadius: 14, backgroundColor: lightPalette.surface });
    expect(header.getByText(String(departure.getDate()))).toBeOnTheScreen();
    expect(styleOf(header.getByText(String(departure.getDate())))).toMatchObject({ fontSize: 19, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.ink });
    const month = header.getByText(SHORT_MONTH_NAMES[departure.getMonth()].toUpperCase());
    expect(styleOf(month)).toMatchObject({ fontSize: 11, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.muted });
    expect(styleOf(screen.getByTestId('booking-status'))).toMatchObject({ height: 28, backgroundColor: lightPalette.mint });
    expect(header.getByText('Confirmada')).toBeOnTheScreen();
    expect(styleOf(screen.getByTestId('booking-code'))).toMatchObject({ height: 26, borderRadius: 13, backgroundColor: lightPalette.photoBadge });
    expect(styleOf(header.getByText('DIV-FUT02'))).toMatchObject({ fontSize: 12, fontFamily: 'Manrope_700Bold', color: '#FFFFFF' });
  });

  test('cuerpo: título 16/800, agencia, «salida en N días» con la cuenta en la tinta secundaria', async () => {
    const departure = dayIn(6);
    await renderBookings([bookingAt('FUT', inDays(6, 9), { plan: plan() })]);

    expect(styleOf(screen.getByText('Comuna 13 y memoria'))).toMatchObject({ fontSize: 16, lineHeight: 21, fontFamily: 'Manrope_800ExtraBold' });
    expect(styleOf(screen.getByText('EcoAndes Viajes'))).toMatchObject({ fontSize: 13, fontFamily: 'Manrope_600SemiBold', color: lightPalette.muted });
    expect(icons('storefront')).toHaveLength(1);
    const departureLine = screen.getByText(new RegExp(`^${SHORT_DAY_NAMES[departure.getDay()]} ${departure.getDate()} .+, 09:00$`));
    expect(styleOf(departureLine)).toMatchObject({ fontSize: 13, fontFamily: 'Manrope_700Bold', color: lightPalette.ink });
    expect(styleOf(screen.getByText('en 6 días')).color).toBe(lightPalette.inkSecondary);
    expect(icons('clock')[0]!.color).toBe(lightPalette.ink);
  });

  test('pie: personas y total a la izquierda, sobre un divisor', async () => {
    await renderBookings([bookingIn('ANTES', 2, { plan: plan() }), bookingIn('FUT', 5, { plan: plan() })]);

    const footer = screen.getByTestId('booking-footer-FUT');
    expect(styleOf(footer)).toMatchObject({ borderTopWidth: 1, borderTopColor: lightPalette.divider });
    expect(styleOf(within(footer).getByText('2 personas'))).toMatchObject({ fontSize: 12, fontFamily: 'Manrope_600SemiBold', color: lightPalette.muted });
    expect(styleOf(within(footer).getByText('$ 190.000'))).toMatchObject({ fontSize: 16, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.ink });
  });

  test('cancelada y pagada sin reembolso: «Sin reembolso» en rojo', async () => {
    await renderBookings([bookingIn('CAN', -5, { status: BookingStatus.cancelled, plan: plan(), paid: true })]);
    await tap('Historial (1)');

    expect(styleOf(screen.getByText('Sin reembolso'))).toMatchObject({ fontSize: 12, fontFamily: 'Manrope_700Bold', color: lightPalette.danger });
    expect(styleOf(screen.getByTestId('booking-status')).backgroundColor).toBe(lightPalette.dangerContainer);
  });

  test('presionar la tarjeta la achica a .985 en 160 ms (toda la tarjeta, con su pie)', async () => {
    jest.useFakeTimers();
    try {
      await renderBookings([bookingIn('FUT', 5)]);
      const open = screen.getByRole('button', { name: /reserva FUT,/ });
      await fireEvent(open, 'pressIn');
      await advanceTime(200);
      expect(animatedTransform(screen.getByTestId('booking-card-FUT'), 'scale')).toBeCloseTo(0.985, 5);
      await fireEvent(open, 'pressOut');
      await advanceTime(200);
      expect(animatedTransform(screen.getByTestId('booking-card-FUT'), 'scale')).toBeCloseTo(1, 5);
    } finally {
      jest.useRealTimers();
    }
  });

  test('el lector la nombra con su resumen: plan, agencia, código, estado, salida, personas y total (T21)', async () => {
    const booking = bookingIn('DIV-FUT02', 5, { plan: plan() });
    await renderBookings([booking]);

    const open = screen.getByRole('button', { name: /reserva DIV-FUT02,/ });
    expect(open.props.accessibilityLabel).toBe(bookingAccessibilityLabel(booking));
    expect(open.props.accessibilityLabel).toMatch(
      /^Comuna 13 y memoria, EcoAndes Viajes, reserva DIV-FUT02, confirmada, salida .+, \d\d:\d\d en 5 días, 2 personas, total \$ 190\.000$/,
    );
  });
});

describe('acciones por estado', () => {
  const actionsOf = (code: string) => within(screen.getByTestId(`booking-footer-${code}`));

  test('«Cancelar» dice qué reserva cancela (hay varias en la lista); el texto sigue siendo «Cancelar» (T21)', async () => {
    await renderBookings([bookingIn('DIV-FUT01', 5), bookingIn('DIV-FUT02', 9)]);

    const cancel = actionsOf('DIV-FUT02').getByRole('button', { name: 'Cancelar la reserva DIV-FUT02' });
    expect(within(cancel).getByText('Cancelar')).toBeOnTheScreen();
    expect(actionsOf('DIV-FUT01').getByRole('button', { name: 'Cancelar la reserva DIV-FUT01' })).toBeOnTheScreen();
  });

  test('confirmada próxima: solo «Cancelar», contorno rojo de 40', async () => {
    await renderBookings([bookingIn('FUT', 5)]);

    const cancel = actionsOf('FUT').getByRole('button', { name: 'Cancelar la reserva FUT' });
    expect(styleOf(cancel)).toMatchObject({ minHeight: 40, borderColor: lightPalette.dangerBorder, backgroundColor: lightPalette.surface });
    expect(actionsOf('FUT').queryByRole('button', { name: 'Reseñar' })).toBeNull();
    expect(actionsOf('FUT').queryByText('Ya dejaste tu reseña')).toBeNull();
  });

  test('ya viajó y sin reseña: «Reseñar» menta con la estrella; sin «Cancelar»', async () => {
    await renderBookings([bookingIn('PAS', -5)]);
    await tap('Historial (1)');

    const review = actionsOf('PAS').getByRole('button', { name: 'Reseñar' });
    expect(styleOf(review)).toMatchObject({ minHeight: 40, backgroundColor: lightPalette.tonal });
    expect(icons('star')[0]!.color).toBe(lightPalette.ink);
    expect(actionsOf('PAS').queryByRole('button', { name: /^Cancelar/ })).toBeNull();
  });

  test('ya reseñada: «Ya dejaste tu reseña» en texto, sin botones', async () => {
    await renderBookings([bookingIn('PAS', -5, { hasReview: true })]);
    await tap('Historial (1)');

    expect(styleOf(actionsOf('PAS').getByText('Ya dejaste tu reseña'))).toMatchObject({ fontSize: 13, fontFamily: 'Manrope_700Bold', color: lightPalette.muted });
    expect(actionsOf('PAS').queryAllByRole('button')).toHaveLength(0);
  });

  test('pendiente próxima: «Completar pago», «Ya pagué, verificar» y «Cancelar»', async () => {
    await renderBookings([bookingIn('PEN', 4, { status: BookingStatus.pendingPayment })]);

    expect(actionsOf('PEN').getByRole('button', { name: 'Completar pago' })).toBeOnTheScreen();
    expect(actionsOf('PEN').getByRole('button', { name: 'Ya pagué, verificar' })).toBeOnTheScreen();
    expect(actionsOf('PEN').getByRole('button', { name: 'Cancelar la reserva PEN' })).toBeOnTheScreen();
    expect(styleOf(actionsOf('PEN').getByRole('button', { name: 'Completar pago' })).backgroundColor).toBe(lightPalette.brand);
  });

  test('cancelada: ninguna acción', async () => {
    await renderBookings([bookingIn('CAN', -5, { status: BookingStatus.cancelled })]);
    await tap('Historial (1)');

    expect(actionsOf('CAN').queryAllByRole('button')).toHaveLength(0);
    expect(actionsOf('CAN').queryByText('Ya dejaste tu reseña')).toBeNull();
  });

  test('las acciones son hermanas del botón de la tarjeta, no van dentro (el lector las alcanza)', async () => {
    await renderBookings([bookingIn('FUT', 5)]);

    const open = screen.getByRole('button', { name: /reserva FUT,/ });
    expect(within(open).queryByRole('button', { name: /^Cancelar/ })).toBeNull();
  });
});

describe('cabecera y pestañas', () => {
  test('«Mis reservas» 28/800 arriba y el segmentado con los contadores de cada pestaña', async () => {
    await renderBookings([bookingIn('A', 5), bookingIn('B', 9), bookingIn('C', -2), bookingIn('D', -9), bookingIn('E', -20)]);

    expect(styleOf(screen.getByRole('header', { name: 'Mis reservas' }))).toMatchObject({ fontSize: 28, fontFamily: 'Manrope_800ExtraBold' });
    const [upcoming, history] = screen.getAllByRole('tab');
    expect(upcoming).toHaveAccessibleName('Próximas (2)');
    expect(history).toHaveAccessibleName('Historial (3)');
    expect(styleOf(screen.getByTestId('bookings-tabs'))).toMatchObject({ height: 48, backgroundColor: lightPalette.tonal });
  });

  test('cambiar de pestaña: la lista entra desde la derecha (Próximas) o la izquierda (Historial), como el thumb', async () => {
    await renderBookings([bookingIn('FUT', 5), bookingIn('PAS', -5)]);
    const values = { targetOriginX: 0, targetOriginY: 0, targetWidth: 100, targetHeight: 40 } as never;
    const from = () => screen.getByTestId('bookings-list-entrance').props.entering(values).initialValues;

    expect(from()).toEqual({ opacity: 0, transform: [{ translateX: 18 }] });
    await tap('Historial (1)');
    expect(from()).toEqual({ opacity: 0, transform: [{ translateX: -18 }] });
    await tap('Próximas (1)');
    expect(from()).toEqual({ opacity: 0, transform: [{ translateX: 18 }] });
  });

  test('con reduce motion la lista no entra con movimiento', async () => {
    enableReduceMotion();
    await renderBookings([bookingIn('FUT', 5)]);
    await settleReduceMotion();

    expect(screen.getByTestId('bookings-list-entrance').props.entering).toBeUndefined();
  });
});

describe('etiqueta de estado', () => {
  test('confirmada que ya salió dice «Realizada»; la próxima sigue «Confirmada»', async () => {
    await renderBookings([bookingIn('PASADA', -5), bookingIn('FUTURA', 5)]);

    expect(screen.getByText('Confirmada')).toBeOnTheScreen();
    expect(screen.queryByText('Realizada')).toBeNull();

    await tap('Historial (1)');

    expect(screen.getByText('Realizada')).toBeOnTheScreen();
    expect(screen.queryByText('Confirmada')).toBeNull();
    // Solo cambia la etiqueta: las reglas siguen igual.
    expect(screen.getByText('Reseñar')).toBeOnTheScreen();
    expect(screen.queryByText('Cancelar')).toBeNull();
  });

  test('PRESERVE: «Cancelada», «Pendiente» y «Completada» no cambian aunque ya salieron', async () => {
    await renderBookings([
      bookingIn('CAN', -5, { status: BookingStatus.cancelled }),
      bookingIn('PEN', -4, { status: BookingStatus.pendingPayment }),
      bookingIn('COM', -3, { status: BookingStatus.completed }),
    ]);
    await tap('Historial (3)');

    expect(screen.getByText('Cancelada')).toBeOnTheScreen();
    expect(screen.getByText('Pendiente')).toBeOnTheScreen();
    expect(screen.getByText('Completada')).toBeOnTheScreen();
    expect(screen.queryByText('Realizada')).toBeNull();
  });

  test('PRESERVE: «Pendiente» de un viaje próximo sigue igual', async () => {
    await renderBookings([bookingIn('PEN', 4, { status: BookingStatus.pendingPayment })]);
    expect(screen.getByText('Pendiente')).toBeOnTheScreen();
  });
});

test('PRESERVE: sin reservas muestra el estado vacío', async () => {
  await renderBookings([]);

  expect(screen.getByText('Aún no tienes reservas')).toBeOnTheScreen();
  expect(
    screen.getByText('Cuando reserves un plan, aquí verás tu código, la fecha y el itinerario.'),
  ).toBeOnTheScreen();
});

test('«Próximas» vacía: estado vacío (ícono, «Sin viajes próximos», «¡Hora de explorar!») con «Explorar planes»', async () => {
  await renderBookings([bookingIn('PASADA', -5)]);

  expect(icons('compass')).toHaveLength(1);
  expect(screen.queryByText('Sin viajes próximos')).toBeOnTheScreen();
  expect(screen.queryByText('¡Hora de explorar!')).toBeOnTheScreen();

  const exploreButton = screen.queryByRole('button', { name: 'Explorar planes' });
  expect(exploreButton).toBeOnTheScreen();
  await fireEvent.press(exploreButton!);
  // A la pestaña «Explorar» (que ya existe): `navigate`, no se apila otra encima.
  expect(fakeRouter.navigate).toHaveBeenCalledWith('/');
});

test('«Historial» vacía: «Todavía no hay historial.»', async () => {
  await renderBookings([bookingIn('FUTURA', 5)]);
  await tap('Historial (0)');
  expect(screen.getByText('Todavía no hay historial.')).toBeOnTheScreen();
});

test('error: «Sin conexión» con «Reintentar», que vuelve a cargar', async () => {
  await setWindowSize(800, 1400);
  let attempts = 0;
  const repo = stub<Public<BookingRepository>>('BookingRepository', {
    myBookings: async () => {
      attempts++;
      if (attempts === 1) throw new Error('sin red');
      return [bookingIn('FUTURA', 5)];
    },
  });
  await renderScreen(<BookingsView />, { dependencies: testDependencies({ bookings: repo }) });
  await settleScreen();

  expect(screen.getByText('Sin conexión')).toBeOnTheScreen();
  expect(screen.getByText('No pudimos cargar tus reservas.')).toBeOnTheScreen();

  await tap('Reintentar');

  expect(screen.getByText('FUTURA')).toBeOnTheScreen();
});

test('mientras carga muestra el esqueleto de tres tarjetas', async () => {
  await setWindowSize(800, 1400);
  const repo = stub<Public<BookingRepository>>('BookingRepository', {
    myBookings: () => new Promise<Booking[]>(() => {}),
  });
  await renderScreen(<BookingsView />, { dependencies: testDependencies({ bookings: repo }) });

  expect(screen.getAllByTestId('skeleton')).toHaveLength(3);
});

test('pendiente de pago: «Ya pagué, verificar» lleva a verificar el pago de esa reserva', async () => {
  await renderBookings([bookingIn('PEN', 4, { status: BookingStatus.pendingPayment })]);

  expect(screen.getByText('Completar pago')).toBeOnTheScreen();
  await tap('Ya pagué, verificar');

  expect(fakeRouter.replace).toHaveBeenCalledWith('/pago/resultado?reserva=PEN');
});

test('la lista: 16 a los lados, 2 arriba y abajo la holgura de la barra flotante (112): la última tarjeta no queda tapada', async () => {
  await renderBookings([bookingIn('FUTURA', 5)]);

  expect(StyleSheet.flatten(screen.getByTestId('bookings-list').props.contentContainerStyle)).toMatchObject({
    paddingLeft: 16,
    paddingTop: 2,
    paddingRight: 16,
    paddingBottom: 112,
  });
});

test('los avisos van sobre la barra flotante, a su holgura', async () => {
  await renderBookings([bookingIn('FUTURA', 5)]);
  await act(async () => showSnackbar('Reserva cancelada.'));

  expect(StyleSheet.flatten(screen.getByTestId('snackbar-layer').props.style).bottom).toBe(112);
});

test('tocar la tarjeta abre el detalle de esa reserva', async () => {
  await renderBookings([bookingIn('FUTURA', 5)]);

  await fireEvent.press(screen.getByRole('button', { name: /reserva FUTURA,/ }));

  expect(fakeRouter.push).toHaveBeenCalledWith('/reservas/FUTURA');
});

/**
 * T5 (D-f): la agencia canceló la salida. La tarjeta dice «Salida cancelada», trae el aviso (rojo
 * suave, `dangerContainer`) con el motivo y la garantía del 100 %, sigue en «Próximas» hasta la
 * salida, no ofrece «Cancelar» y, si hay WhatsApp de ayuda, deja escribirle a Diverso.
 */
describe('salida cancelada por la agencia (T5)', () => {
  const NUMBER = '573001234567';
  const REASON = 'Cierre de la vía por derrumbe';

  function byAgency(code: string, days: number, { paid = true, refund = RefundStatus.pending }: { paid?: boolean; refund?: RefundStatus | null } = {}) {
    const b = bookingIn(code, days, { status: BookingStatus.cancelled, plan: plan(), paid });
    return new Booking({
      ...b,
      cancellationSource: CancellationSource.departureCancelled,
      cancellationReason: REASON,
      refunds:
        refund === null
          ? []
          : [new Refund({ id: `rf-${code}`, bookingId: code, amount: 190000, percentage: 100, status: refund, reason: '', createdAt: new Date() })],
    });
  }

  async function renderWith(bookings: Booking[], supportWhatsApp: string | null = null) {
    await setWindowSize(800, 1400);
    const repo = stub<Public<BookingRepository>>('BookingRepository', { myBookings: async () => bookings });
    await renderScreen(<BookingsView />, { dependencies: testDependencies({ bookings: repo, supportWhatsApp }) });
    await settleScreen();
  }

  test('pagada con el reembolso pendiente: en «Próximas», «Salida cancelada», aviso con motivo y garantía, sin «Cancelar»', async () => {
    const b = byAgency('AGE01', 5);
    await renderWith([b]);

    expect(screen.getByText('Próximas (1)')).toBeOnTheScreen();
    expect(within(screen.getByTestId('booking-header')).getByText('Salida cancelada')).toBeOnTheScreen();
    const notice = within(screen.getByTestId('agency-cancellation-AGE01'));
    expect(notice.getByText('La agencia canceló esta salida')).toBeOnTheScreen();
    expect(notice.getByText(`Motivo: ${REASON}`)).toBeOnTheScreen();
    expect(notice.getByText('Te devolvemos el 100 %: $ 190.000 (reembolso de prueba pendiente)')).toBeOnTheScreen();
    // Sin la línea de reembolso de siempre (la garantía va en el aviso) ni acciones.
    expect(screen.queryByText(/Reembolso de prueba pendiente/)).toBeNull();
    for (const action of ['Cancelar', 'Reseñar', 'Completar pago', 'Ya pagué, verificar']) expect(screen.queryByText(action)).toBeNull();
    // Ya no sale: sin cuenta regresiva.
    expect(screen.queryByText('en 5 días')).toBeNull();
  });

  test('el aviso va en el tono `dangerContainer` y el motivo se corta a 3 líneas (entero en el detalle)', async () => {
    await renderWith([byAgency('AGE01', 5)]);

    const notice = screen.getByTestId('agency-cancellation-AGE01');
    expect(styleOf(notice).backgroundColor).toBe(lightPalette.dangerContainer);
    expect(styleOf(within(notice).getByText('La agencia canceló esta salida')).color).toBe(lightPalette.onDangerContainer);
    expect(within(notice).getByText(`Motivo: ${REASON}`)).toHaveProp('numberOfLines', 3);
  });

  test('reembolso aprobado: «(reembolso de prueba aprobado)»', async () => {
    await renderWith([byAgency('AGE02', 5, { refund: RefundStatus.approved })]);
    expect(screen.getByText('Te devolvemos el 100 %: $ 190.000 (reembolso de prueba aprobado)')).toBeOnTheScreen();
  });

  test('sin pago (estaba pendiente): «No alcanzaste a pagar: no se hizo ningún cobro.»', async () => {
    await renderWith([byAgency('AGE03', 5, { paid: false, refund: null })]);
    expect(screen.getByText('No alcanzaste a pagar: no se hizo ningún cobro.')).toBeOnTheScreen();
    expect(screen.queryByText(/Te devolvemos/)).toBeNull();
  });

  test('después de la salida pasa a «Historial» con el mismo aviso', async () => {
    await renderWith([byAgency('AGE04', -2), bookingIn('FUTURA', 5)]);

    expect(screen.queryByTestId('agency-cancellation-AGE04')).toBeNull();
    await tap('Historial (1)');
    expect(screen.getByTestId('agency-cancellation-AGE04')).toBeOnTheScreen();
  });

  test('una cancelada por el viajero sigue igual: «Cancelada», su línea de reembolso y sin aviso', async () => {
    const own = new Booking({
      ...bookingIn('PROPIA', 5, { status: BookingStatus.cancelled, paid: true }),
      cancellationSource: CancellationSource.traveler,
      refunds: [new Refund({ id: 'rf', bookingId: 'PROPIA', amount: 95000, percentage: 50, status: RefundStatus.approved, reason: '', createdAt: new Date() })],
    });
    await renderWith([own]);
    await tap('Historial (1)');

    expect(screen.getByText('Cancelada')).toBeOnTheScreen();
    expect(screen.getByText('Reembolso de prueba aprobado, 50 %, $ 95.000')).toBeOnTheScreen();
    expect(screen.queryByText('La agencia canceló esta salida')).toBeNull();
  });

  test('el lector de pantalla oye la cancelación de la agencia en el nombre de la tarjeta', async () => {
    const b = byAgency('AGE01', 5);
    await renderWith([b]);

    const card = screen.getByRole('button', { name: /reserva AGE01,/ });
    expect(card.props.accessibilityLabel).toBe(bookingAccessibilityLabel(b));
    expect(card.props.accessibilityLabel).toContain('salida cancelada');
    expect(card.props.accessibilityLabel).toContain(`La agencia canceló esta salida, Motivo: ${REASON}, Te devolvemos el 100`);
  });

  describe('ayuda por WhatsApp (T4) en la tarjeta', () => {
    const help = (code: string) => `¿Necesitas ayuda con esta reserva? Escríbenos por WhatsApp sobre la reserva ${code}`;

    test('con número: el botón en el pie, fuera del botón de la tarjeta, y abre WhatsApp con el código', async () => {
      const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
      try {
        await renderWith([byAgency('AGE01', 5)], NUMBER);

        const button = within(screen.getByTestId('booking-footer-AGE01')).getByRole('button', { name: help('AGE01') });
        expect(button.props.accessibilityHint).toBe('Abre WhatsApp con tu código de reserva');
        expect(within(button).getByText('¿Necesitas ayuda con esta reserva?', { includeHiddenElements: true })).toBeTruthy();

        await fireEvent.press(button);
        await settleScreen();

        expect(openURL).toHaveBeenCalledTimes(1);
        const url = openURL.mock.calls[0]![0];
        expect(url.startsWith(`https://wa.me/${NUMBER}?text=`)).toBe(true);
        expect(decodeURIComponent(url.slice(url.indexOf('?text=') + 6))).toContain('Necesito ayuda con mi reserva AGE01 (Comuna 13 y memoria');
        // No abre el detalle.
        expect(fakeRouter.push).not.toHaveBeenCalled();
      } finally {
        openURL.mockRestore();
      }
    });

    test('sin número (OK-2 pendiente) no hay botón', async () => {
      await renderWith([byAgency('AGE01', 5)]);
      expect(screen.queryByText('¿Necesitas ayuda con esta reserva?')).toBeNull();
    });

    test('una reserva que no canceló la agencia no lo tiene en la tarjeta (sí en su detalle)', async () => {
      await renderWith([bookingIn('FUTURA', 5)], NUMBER);
      expect(screen.queryByText('¿Necesitas ayuda con esta reserva?')).toBeNull();
    });
  });
});
