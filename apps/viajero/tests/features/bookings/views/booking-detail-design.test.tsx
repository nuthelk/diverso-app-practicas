import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { Linking, StyleSheet } from 'react-native';

import {
  Agency,
  Booking,
  BookingStatus,
  CancellationSource,
  ExperienceCategory,
  ItineraryStep,
  bogotaInstant,
  Payment,
  PaymentMethodOption,
  PaymentStatus,
  Plan,
  PlanStatus,
  Refund,
  RefundStatus,
  utcDate,
  VerificationStatus,
} from '@/core';
import { forgetPreloadedBooking } from '@/features/bookings/navigation/between-screens';
import { BookingDetailView } from '@/features/bookings/views/BookingDetailView';
import { hideSnackbar } from '@/features/shared/components/snackbar';
import { darkPalette, lightPalette, linkStyle, type ThemeMode } from '@/ui/theme';

import { FakeBookingRepository } from '../../../support/fake-booking-repository';
import { fakeRouter, resetFakeRouter } from '../../../support/fake-expo-router';
import { advanceTime, getAnimatedStyle } from '../../../support/reanimated';
import { renderScreen, restoreWindowSize, setWindowSize } from '../../../support/render-screen';
import { testDependencies } from '../../../support/test-dependencies';
import { icons } from '../../../ui/support/render-with-theme';
import { rawText } from '../../../support/raw-text';
import { settleScreen } from '../support';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));
// `StatusBar` de expo-status-bar no pinta nada: el doble deja ver qué estilo pide.
jest.mock('expo-status-bar', () => {
  const { createElement } = require('react');
  const { View: RNView } = require('react-native');
  return { StatusBar: ({ style }: { style?: string }) => createElement(RNView, { testID: 'status-bar', barStyle: style }) };
});

/**
 * Detalle de la reserva como `FinalReservaDetalle`: foto de 240 con el degradado y «Volver» de vidrio,
 * la hoja que la monta 28 con estado + código, título, agencia, la tarjeta de datos (salida, punto de
 * encuentro, personas y total, pago y reembolso), el itinerario, la política y la barra «Ver plan» /
 * «Cancelar». El estado cambia de color en 300 ms al cancelar y, cancelada, la barra se va. Reloj
 * fijo: jueves 26 de noviembre de 2026, 12:00 en Bogotá; la salida es el martes 8 de diciembre a las 07:00.
 */

const THURSDAY = utcDate(2026, 11, 26, 17);
/** Martes 8 de diciembre a las 07:00 en Bogotá (la suite corre en Asia/Tokio: la salida se lee en Bogotá). */
const DEPARTURE = bogotaInstant(2026, 12, 8, 7, 0);

const plan = new Plan({
  id: 'plan-1',
  agencyId: 'ag',
  title: 'Guatapé y Piedra del Peñol — día completo',
  destination: 'Guatapé',
  category: ExperienceCategory.nature,
  priceCop: 165000,
  status: PlanStatus.published,
  meetingPoint: 'Parque El Poblado, entrada principal',
  cancellationPolicy: 'Cancelación gratuita hasta 48 horas antes.',
  photos: ['https://fotos.test/penol.jpg'],
  itinerary: [
    new ItineraryStep({ time: '07:00', activity: 'Salida desde El Poblado' }),
    new ItineraryStep({ time: '09:00', activity: 'Llegada y subida a la Piedra del Peñol' }),
  ],
  agency: new Agency({ id: 'ag', name: 'EcoAndes Viajes', rntNumber: '12345', commercialRegistration: '999', verificationStatus: VerificationStatus.verified }),
});

const nequi = new Payment({
  id: 'pay',
  bookingId: 'res-1',
  method: PaymentMethodOption.nequi,
  status: PaymentStatus.approved,
  amount: 330000,
  reference: 'SIM-DIV-FUT01',
  provider: 'wompi',
  simulated: true,
});

function bookingWith({
  status = BookingStatus.confirmed,
  departureAt = DEPARTURE,
  refunds = [],
  hasReview = false,
  payments = [nequi],
  withPlan = plan,
}: { status?: BookingStatus; departureAt?: Date; refunds?: Refund[]; hasReview?: boolean; payments?: Payment[]; withPlan?: Plan } = {}) {
  return new Booking({
    id: 'res-1',
    code: 'DIV-FUT01',
    planDateId: 'pd',
    travelerId: 'v',
    pax: 2,
    totalAmount: 330000,
    status,
    createdAt: new Date(2026, 10, 1),
    departureAt,
    plan: withPlan,
    payments,
    refunds,
    hasReview,
  });
}

const approvedRefund = new Refund({ id: 'r', bookingId: 'res-1', amount: 330000, percentage: 100, status: RefundStatus.approved, reason: '', createdAt: new Date(2026, 10, 26) });

async function renderDetail(
  booking = bookingWith(),
  { mode = 'light', supportWhatsApp = null }: { mode?: ThemeMode; supportWhatsApp?: string | null } = {},
) {
  await setWindowSize(390, 844);
  const repo = new FakeBookingRepository([booking]);
  await renderScreen(<BookingDetailView bookingId="res-1" />, { dependencies: testDependencies({ bookings: repo, supportWhatsApp }), mode });
  await settleScreen();
  await advanceTime(16);
  return repo;
}

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;
const card = () => within(screen.getByTestId('booking-detail-data'));
const bar = () => screen.queryByTestId('booking-detail-bar');
async function scrollTo(y: number) {
  await fireEvent.scroll(screen.getByTestId('booking-detail-scroll'), {
    nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 390, height: 2000 }, layoutMeasurement: { width: 390, height: 844 } },
  });
  await advanceTime(16);
}

beforeEach(() => {
  jest.useFakeTimers({ now: THURSDAY });
  resetFakeRouter();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(async () => {
  hideSnackbar();
  forgetPreloadedBooking();
  await restoreWindowSize();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('foto de 240 con el degradado de arriba; «Volver» de vidrio de 48 fijo, fuera del scroll', async () => {
  await renderDetail();

  const hero = screen.getByTestId('booking-detail-hero');
  expect(styleOf(hero).height).toBe(240);
  expect(within(hero).getByTestId('booking-photo')).toBeOnTheScreen();
  expect(styleOf(within(hero).getByTestId('booking-detail-hero-gradient', { includeHiddenElements: true })).backgroundImage).toBe(
    'linear-gradient(180deg, rgba(18,18,18,0.3) 0%, rgba(18,18,18,0) 40%)',
  );
  const back = screen.getByRole('button', { name: 'Volver' });
  expect(styleOf(back)).toMatchObject({ width: 48, height: 48, backgroundColor: lightPalette.glassButton, position: 'absolute', top: 29, left: 16 });
  expect(within(screen.getByTestId('booking-detail-scroll')).queryByRole('button', { name: 'Volver' })).toBeNull();
});

test('«Volver» vuelve a Mis reservas (abierta en frío no hay historial)', async () => {
  await renderDetail();
  await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
  expect(fakeRouter.replace).toHaveBeenCalledWith('/reservas');
});

test('la hoja monta la foto 28 con radio 28: estado, código, título 23/800 y agencia', async () => {
  await renderDetail();

  expect(styleOf(screen.getByTestId('booking-detail-sheet'))).toMatchObject({
    marginTop: -28,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: lightPalette.background,
    paddingTop: 22,
    paddingHorizontal: 16,
  });
  expect((getAnimatedStyle(screen.getByTestId('booking-detail-status')) as { backgroundColor?: string }).backgroundColor).toBe(lightPalette.mint);
  expect(screen.getByText('Confirmada')).toBeOnTheScreen();
  expect(styleOf(screen.getByTestId('booking-detail-code'))).toMatchObject({ height: 28, borderRadius: 14, backgroundColor: lightPalette.inverse });
  expect(styleOf(screen.getByText('DIV-FUT01'))).toMatchObject({ fontSize: 12, fontFamily: 'Manrope_700Bold', color: lightPalette.onInverse });
  const title = screen.getByRole('header', { name: plan.title });
  expect(styleOf(title)).toMatchObject({ fontSize: 23, lineHeight: 28, fontFamily: 'Manrope_800ExtraBold', letterSpacing: -0.46 });
  expect(styleOf(screen.getByText('EcoAndes Viajes'))).toMatchObject({ fontSize: 14, fontFamily: 'Manrope_600SemiBold', color: lightPalette.muted });
});

test('tarjeta de datos: salida + «en 12 días», punto de encuentro, «2 personas, $ 330.000» y el pago', async () => {
  await renderDetail();

  expect(styleOf(screen.getByTestId('booking-detail-data'))).toMatchObject({ borderRadius: 22, padding: 16, backgroundColor: lightPalette.surface });
  expect(styleOf(card().getByText('mar 8 dic, 07:00'))).toMatchObject({ fontSize: 14, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.ink });
  expect(styleOf(card().getByText('en 12 días'))).toMatchObject({ fontFamily: 'Manrope_800ExtraBold', color: lightPalette.inkSecondary });
  expect(styleOf(card().getByText('Parque El Poblado, entrada principal'))).toMatchObject({ fontSize: 14, fontFamily: 'Manrope_600SemiBold', color: lightPalette.body });
  expect(card().getByText('2 personas, $ 330.000')).toBeOnTheScreen();
  expect(styleOf(card().getByText('Nequi, ref. SIM-DIV-FUT01 (prueba)'))).toMatchObject({
    fontSize: 13,
    fontFamily: 'Manrope_600SemiBold',
    color: lightPalette.muted,
    paddingLeft: 25,
  });
  for (const name of ['clock', 'map-pin', 'user']) expect(icons(name)[0]).toMatchObject({ size: 17, color: lightPalette.ink });
});

test('el itinerario y la política van en sus tarjetas', async () => {
  await renderDetail();

  const itinerary = within(screen.getByTestId('confirmed-itinerary'));
  expect(itinerary.getByRole('header', { name: 'Itinerario' })).toBeOnTheScreen();
  expect(itinerary.getByText('07:00')).toBeOnTheScreen();
  expect(itinerary.getByText('Llegada y subida a la Piedra del Peñol')).toBeOnTheScreen();
  expect(within(screen.getByTestId('cancellation-card')).getByText('Cancelación gratuita hasta 48 horas antes.')).toBeOnTheScreen();
});

test('itinerario de varios días: «Día 1», «Día 2» sobre sus pasos, ordenados y todos (sin cortar)', async () => {
  const itinerary = [
    new ItineraryStep({ day: 2, time: '13:00', activity: 'Regreso' }),
    new ItineraryStep({ day: 1, time: '07:30', activity: 'Salida' }),
    new ItineraryStep({ day: 1, time: '11:00', activity: 'Peñol' }),
    new ItineraryStep({ day: 1, time: '15:00', activity: 'Lancha' }),
    new ItineraryStep({ day: 1, time: '18:00', activity: 'Cena' }),
    new ItineraryStep({ day: 2, time: '06:30', activity: 'Amanecer' }),
  ];
  await renderDetail(bookingWith({ withPlan: new Plan({ ...plan, itinerary }) }));

  const card = within(screen.getByTestId('confirmed-itinerary'));
  expect(card.getAllByRole('header').map((h) => rawText(h as never))).toEqual(['Itinerario', 'Día 1', 'Día 2']);
  expect(card.getAllByText(/^\d\d:\d\d$/).map((t) => rawText(t as never))).toEqual([
    '07:30',
    '11:00',
    '15:00',
    '18:00',
    '06:30',
    '13:00',
  ]);
  expect(card.queryByText(/pasos? más en la app/)).toBeNull();
});

describe('«Cómo llegar» al punto de encuentro', () => {
  const DIRECTIONS = 'Cómo llegar al punto de encuentro';
  const withCoordinates = () =>
    bookingWith({ withPlan: new Plan({ ...plan, meetingPointCoordinates: { latitude: 6.2087, longitude: -75.5676 } }) });

  // `Linking.openURL` ya es un `jest.fn` del preset (`spyOn` devuelve ese mismo): sus llamadas
  // sobreviven a `restoreAllMocks`, así que se limpian para no contarlas en otras pruebas.
  afterEach(() => jest.spyOn(Linking, 'openURL').mockClear());

  test('con coordenadas: botón de texto en la fila del punto de encuentro', async () => {
    await renderDetail(withCoordinates());

    const button = card().getByRole('button', { name: DIRECTIONS });
    expect(button.props.accessibilityHint).toBe('Abre Google Maps con la ruta');
    expect(styleOf(within(button).getByText('Cómo llegar', { includeHiddenElements: true }))).toMatchObject(linkStyle(lightPalette));
  });

  test('tocarlo abre las rutas de Google Maps hasta el punto', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(undefined);
    await renderDetail(withCoordinates());

    await fireEvent.press(card().getByRole('button', { name: DIRECTIONS }));
    await settleScreen();

    expect(openURL).toHaveBeenCalledWith('https://www.google.com/maps/dir/?api=1&destination=6.208700%2C-75.567600');
  });

  test('si no se puede abrir, lo avisa', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('No Activity found to handle Intent'));
    await renderDetail(withCoordinates());

    await fireEvent.press(card().getByRole('button', { name: DIRECTIONS }));
    await settleScreen();

    expect(screen.getByText('No pudimos abrir Google Maps. Busca el punto de encuentro en tu app de mapas.')).toBeOnTheScreen();
  });

  test('sin coordenadas: solo la dirección', async () => {
    await renderDetail();
    expect(card().getByText('Parque El Poblado, entrada principal')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: DIRECTIONS })).toBeNull();
  });
});

test('barra: «Ver plan» contorneado y «Cancelar» con contorno rojo, de 52, mitad y mitad', async () => {
  await renderDetail();

  const actions = within(bar()!);
  expect(styleOf(actions.getByRole('button', { name: 'Ver plan' }))).toMatchObject({ minHeight: 52, flex: 1, borderColor: lightPalette.outline });
  expect(styleOf(actions.getByRole('button', { name: 'Cancelar' }))).toMatchObject({ minHeight: 52, flex: 1, borderColor: lightPalette.dangerBorder });
});

test('«Ver plan» abre la ficha sin origen (no hay tarjeta desde la que crecer)', async () => {
  await renderDetail();
  await fireEvent.press(screen.getByRole('button', { name: 'Ver plan' }));
  expect(fakeRouter.push).toHaveBeenCalledWith('/plan/plan-1');
});

test('cancelada: sin barra y con la línea de reembolso en la tinta secundaria', async () => {
  await renderDetail(bookingWith({ status: BookingStatus.cancelled, refunds: [approvedRefund] }));

  expect(bar()).toBeNull();
  expect(screen.queryByRole('button', { name: 'Ver plan' })).toBeNull();
  expect(screen.getByText('Cancelada')).toBeOnTheScreen();
  expect(styleOf(card().getByText('Reembolso de prueba aprobado, 100 %, $ 330.000'))).toMatchObject({
    fontSize: 13,
    fontFamily: 'Manrope_700Bold',
    color: lightPalette.inkSecondary,
    paddingLeft: 25,
  });
});

test('cancelar desde el detalle: la hoja, y luego el estado pasa a «Cancelada» fundiendo su color en 300 ms y la barra se va', async () => {
  const repo = await renderDetail();
  repo.list = [bookingWith({ status: BookingStatus.cancelled, refunds: [approvedRefund] })];
  const background = () => (getAnimatedStyle(screen.getByTestId('booking-detail-status')) as { backgroundColor?: string }).backgroundColor;

  await fireEvent.press(within(bar()!).getByRole('button', { name: 'Cancelar' }));
  await settleScreen();
  await advanceTime(600);
  expect(screen.getByTestId('cancel-booking-sheet')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Sí, cancelar' }));
  await settleScreen();
  await advanceTime(16);

  expect(repo.cancelledIds).toEqual(['res-1']);
  expect(screen.getByText('Cancelada')).toBeOnTheScreen();
  await advanceTime(150);
  expect(background()).not.toBe(lightPalette.mint);
  expect(background()).not.toBe(lightPalette.dangerContainer);
  await advanceTime(200);
  expect(background()).toBe(lightPalette.dangerContainer);
  expect(bar()).toBeNull();
  expect(screen.getByText('Reembolso de prueba aprobado, 100 %, $ 330.000')).toBeOnTheScreen();
  await act(async () => {
    jest.advanceTimersByTime(600);
  });
});

test('ya viajó y sin reseña: «Ver plan» y «Reseñar» menta; ya reseñada: «Ya dejaste tu reseña»', async () => {
  await renderDetail(bookingWith({ departureAt: bogotaInstant(2026, 11, 20, 7) }));
  expect(screen.getByText('Realizada')).toBeOnTheScreen();
  expect(styleOf(within(bar()!).getByRole('button', { name: 'Reseñar' }))).toMatchObject({ minHeight: 52, backgroundColor: lightPalette.tonal });
  expect(within(bar()!).queryByRole('button', { name: 'Cancelar' })).toBeNull();
});

test('ya reseñada: «Ver plan» y el texto «Ya dejaste tu reseña»', async () => {
  await renderDetail(bookingWith({ departureAt: bogotaInstant(2026, 11, 20, 7), hasReview: true }));
  expect(within(bar()!).getByRole('button', { name: 'Ver plan' })).toBeOnTheScreen();
  expect(styleOf(within(bar()!).getByText('Ya dejaste tu reseña'))).toMatchObject({ fontSize: 13, fontFamily: 'Manrope_700Bold', color: lightPalette.muted });
});

test('pendiente de pago: «Completar pago» y «Ya pagué, verificar» en el contenido; la barra sigue con «Cancelar»', async () => {
  await renderDetail(bookingWith({ status: BookingStatus.pendingPayment, payments: [] }));

  const pending = within(screen.getByTestId('booking-detail-payment'));
  expect(styleOf(pending.getByRole('button', { name: 'Completar pago' })).backgroundColor).toBe(lightPalette.brand);
  expect(pending.getByRole('button', { name: 'Ya pagué, verificar' })).toBeOnTheScreen();
  expect(within(bar()!).getByRole('button', { name: 'Cancelar' })).toBeOnTheScreen();
});

test('con la foto bajo la barra de estado los íconos son claros; al subir la hoja aparece la barra de arriba', async () => {
  await renderDetail();
  const statusBar = () => screen.queryByTestId('status-bar', { includeHiddenElements: true });
  const topBar = () => screen.getByTestId('booking-top-bar', { includeHiddenElements: true });
  const opacity = () => (getAnimatedStyle(topBar()) as { opacity?: number }).opacity;

  expect(statusBar()?.props.barStyle).toBe('light');
  expect(opacity()).toBe(0);
  // Zona segura 24: botones a 29, barra de 82; la hoja (y = 212 − scroll) llega a la fila en 240 − 28 − 82 − 16 = 114.
  await scrollTo(160);
  expect(statusBar()).toBeNull();
  expect(opacity()).toBe(1);
  expect(within(topBar()).getByText(plan.title, { includeHiddenElements: true })).toBeTruthy();
  await scrollTo(20);
  expect(statusBar()?.props.barStyle).toBe('light');
});

test('en oscuro: la hoja, el código y la tarjeta con la paleta oscura', async () => {
  await renderDetail(bookingWith(), { mode: 'dark' });

  expect(styleOf(screen.getByTestId('booking-detail-sheet')).backgroundColor).toBe(darkPalette.background);
  expect(styleOf(screen.getByTestId('booking-detail-code')).backgroundColor).toBe(darkPalette.inverse);
  expect(styleOf(screen.getByText('DIV-FUT01')).color).toBe(darkPalette.onInverse);
  expect(styleOf(screen.getByTestId('booking-detail-data')).backgroundColor).toBe(darkPalette.surface);
});

test('cargando: «Volver» y el marcador con la foto y la hoja', async () => {
  await setWindowSize(390, 844);
  const repo = new FakeBookingRepository([bookingWith()]);
  repo.gate = { promise: new Promise(() => {}), resolve: () => {}, reject: () => {} };
  await renderScreen(<BookingDetailView bookingId="res-1" />, { dependencies: testDependencies({ bookings: repo }) });
  await settleScreen();

  expect(screen.getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
  // Decorativo: oculto al lector (se busca con los ocultos).
  expect(screen.getAllByTestId('skeleton', { includeHiddenElements: true }).length).toBeGreaterThan(0);
  expect(screen.queryAllByTestId('skeleton')).toHaveLength(0);
});

describe('ayuda por WhatsApp (T4)', () => {
  /** Número de prueba; el de verdad es `SUPPORT_WHATSAPP` (OK-2). */
  const NUMBER = '573001234567';
  const HELP = '¿Necesitas ayuda con esta reserva? Escríbenos por WhatsApp';
  const MESSAGE = 'Hola, Diverso. Necesito ayuda con mi reserva DIV-FUT01 (Guatapé y Piedra del Peñol — día completo, mar 8 dic).';
  const textOf = (url: string) => decodeURIComponent(url.slice(url.indexOf('?text=') + '?text='.length));

  test('con número: botón de texto al final de la tarjeta de datos, con lo que hace para el lector', async () => {
    await renderDetail(bookingWith(), { supportWhatsApp: NUMBER });

    const help = card().getByRole('button', { name: HELP });
    expect(help.props.accessibilityHint).toBe('Abre WhatsApp con tu código de reserva');
    expect(within(help).getByText('¿Necesitas ayuda con esta reserva?', { includeHiddenElements: true })).toBeTruthy();
    expect(styleOf(help)).toMatchObject({ minHeight: 46, backgroundColor: 'transparent', alignSelf: 'flex-start' });
    expect(styleOf(within(help).getByText('¿Necesitas ayuda con esta reserva?', { includeHiddenElements: true }))).toMatchObject({
      fontSize: 15,
      fontFamily: 'Manrope_700Bold',
      ...linkStyle(lightPalette),
    });
    expect(icons('message-circle').map((i) => [i.size, i.color])).toEqual([[18, lightPalette.ink]]);
  });

  test('sin número (OK-2 pendiente) no hay botón', async () => {
    await renderDetail(bookingWith(), { supportWhatsApp: null });
    expect(screen.queryByRole('button', { name: HELP })).toBeNull();
    expect(screen.queryByText('¿Necesitas ayuda con esta reserva?')).toBeNull();
  });

  test('tocarlo abre wa.me con el código, el plan y el día de la reserva escritos', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderDetail(bookingWith(), { supportWhatsApp: NUMBER });

    await fireEvent.press(screen.getByRole('button', { name: HELP }));
    await settleScreen();

    expect(openURL).toHaveBeenCalledTimes(1);
    const url = openURL.mock.calls[0]![0];
    expect(url.startsWith('https://wa.me/573001234567?text=')).toBe(true);
    expect(textOf(url)).toBe(MESSAGE);
  });

  test('también en una reserva cancelada (sin barra de abajo)', async () => {
    await renderDetail(bookingWith({ status: BookingStatus.cancelled, refunds: [approvedRefund] }), { supportWhatsApp: NUMBER });
    expect(bar()).toBeNull();
    expect(card().getByRole('button', { name: HELP })).toBeOnTheScreen();
  });

  test('si WhatsApp no abre, el aviso da el número', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No Activity found to handle Intent'));
    await renderDetail(bookingWith(), { supportWhatsApp: NUMBER });

    await fireEvent.press(screen.getByRole('button', { name: HELP }));
    await settleScreen();

    expect(screen.getByText('No pudimos abrir WhatsApp. Escríbenos al +57 300 123 4567.')).toBeOnTheScreen();
  });

  test('en oscuro, el texto y el ícono en la marca oscura', async () => {
    await renderDetail(bookingWith(), { mode: 'dark', supportWhatsApp: NUMBER });
    const help = card().getByRole('button', { name: HELP });
    expect(styleOf(within(help).getByText('¿Necesitas ayuda con esta reserva?', { includeHiddenElements: true })).color).toBe(darkPalette.ink);
    expect(icons('message-circle').map((i) => [i.size, i.color])).toEqual([[18, darkPalette.ink]]);
  });
});

/**
 * T5 (D-f): la agencia canceló la salida. El estado dice «Salida cancelada» y, arriba de la tarjeta de
 * datos, el aviso en `dangerContainer`: «La agencia canceló esta salida», el motivo completo y la
 * garantía (o «No alcanzaste a pagar…»), con la ayuda de T4 dentro. Sin barra de acciones.
 */
describe('salida cancelada por la agencia (T5)', () => {
  const NUMBER = '573001234567';
  const HELP = '¿Necesitas ayuda con esta reserva? Escríbenos por WhatsApp';
  const REASON = 'Cierre de la vía Guatapé–El Peñol por un derrumbe; la agencia no puede garantizar el regreso.';
  const refundOf = (status: RefundStatus) =>
    new Refund({ id: `r-${status}`, bookingId: 'res-1', amount: 330000, percentage: 100, status, reason: '', createdAt: new Date(2026, 10, 30) });
  const byAgency = ({ refunds = [refundOf(RefundStatus.pending)], payments = [nequi] }: { refunds?: Refund[]; payments?: Payment[] } = {}) =>
    new Booking({
      ...bookingWith({ status: BookingStatus.cancelled, refunds, payments }),
      cancellationSource: CancellationSource.departureCancelled,
      cancellationReason: REASON,
    });
  const notice = () => within(screen.getByTestId('booking-detail-agency-cancellation'));

  test('reembolso pendiente: «Salida cancelada», el aviso arriba de la tarjeta de datos y sin barra', async () => {
    await renderDetail(byAgency());

    expect(screen.getByText('Salida cancelada')).toBeOnTheScreen();
    expect(notice().getByText('La agencia canceló esta salida')).toBeOnTheScreen();
    expect(notice().getByText(`Motivo: ${REASON}`)).toBeOnTheScreen();
    expect(notice().getByText('Te devolvemos el 100 %: $ 330.000 (reembolso de prueba pendiente)')).toBeOnTheScreen();
    // Primero el aviso, después la tarjeta de datos.
    expect(screen.getAllByTestId(/^booking-detail-(agency-cancellation|data)$/).map((el) => el.props.testID)).toEqual([
      'booking-detail-agency-cancellation',
      'booking-detail-data',
    ]);
    expect(bar()).toBeNull();
    expect(screen.queryByText('Cancelar')).toBeNull();
    // El pago sigue en la tarjeta; la línea de reembolso de siempre no (la garantía va en el aviso).
    expect(card().getByText('Nequi, ref. SIM-DIV-FUT01 (prueba)')).toBeOnTheScreen();
    expect(screen.queryByText(/Reembolso de prueba pendiente/)).toBeNull();
    // Ya no sale: sin cuenta regresiva.
    expect(screen.queryByText('en 12 días')).toBeNull();
  });

  test('el aviso: `dangerContainer`, texto `onDangerContainer`, el motivo entero y una sola parada del lector para el texto', async () => {
    await renderDetail(byAgency());

    const box = screen.getByTestId('booking-detail-agency-cancellation');
    expect(styleOf(box)).toMatchObject({ backgroundColor: lightPalette.dangerContainer, borderRadius: 18, padding: 16 });
    expect(styleOf(notice().getByText('La agencia canceló esta salida'))).toMatchObject({
      fontSize: 15,
      fontFamily: 'Manrope_800ExtraBold',
      color: lightPalette.onDangerContainer,
    });
    expect(notice().getByText(`Motivo: ${REASON}`).props.numberOfLines).toBeUndefined();
    expect(styleOf(notice().getByText(`Motivo: ${REASON}`)).color).toBe(lightPalette.onDangerContainer);
    expect(icons('alert-circle').map((i) => [i.size, i.color])).toEqual([[20, lightPalette.onDangerContainer]]);
    expect(screen.getByTestId('booking-detail-agency-cancellation-text')).toHaveProp('accessible', true);
  });

  test('reembolso aprobado: «(reembolso de prueba aprobado)»', async () => {
    await renderDetail(byAgency({ refunds: [refundOf(RefundStatus.approved)] }));
    expect(notice().getByText('Te devolvemos el 100 %: $ 330.000 (reembolso de prueba aprobado)')).toBeOnTheScreen();
  });

  test('sin pago (estaba pendiente): «No alcanzaste a pagar: no se hizo ningún cobro.» y sin línea de pago', async () => {
    await renderDetail(byAgency({ refunds: [], payments: [] }));
    expect(notice().getByText('No alcanzaste a pagar: no se hizo ningún cobro.')).toBeOnTheScreen();
    expect(screen.queryByText(/Te devolvemos/)).toBeNull();
    expect(screen.queryByText(/ref\./)).toBeNull();
    // Ya no se ofrece pagar.
    expect(screen.queryByText('Completar pago')).toBeNull();
  });

  test('con WhatsApp de ayuda: el botón de T4 va dentro del aviso (uno solo) y lleva el código', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    try {
      await renderDetail(byAgency(), { supportWhatsApp: NUMBER });

      const help = notice().getByRole('button', { name: HELP });
      expect(help.props.accessibilityHint).toBe('Abre WhatsApp con tu código de reserva');
      expect(screen.getAllByRole('button', { name: HELP })).toHaveLength(1);
      expect(card().queryByRole('button', { name: HELP })).toBeNull();

      await fireEvent.press(help);
      await settleScreen();

      const url = openURL.mock.calls[0]![0];
      expect(decodeURIComponent(url.slice(url.indexOf('?text=') + 6))).toBe(
        'Hola, Diverso. Necesito ayuda con mi reserva DIV-FUT01 (Guatapé y Piedra del Peñol — día completo, mar 8 dic).',
      );
    } finally {
      openURL.mockRestore();
    }
  });

  test('sin número (OK-2 pendiente) el aviso va sin botón', async () => {
    await renderDetail(byAgency());
    expect(notice().queryByRole('button')).toBeNull();
  });

  test('una cancelada por el viajero no lleva aviso: «Cancelada» y su línea de reembolso', async () => {
    await renderDetail(
      new Booking({
        ...bookingWith({ status: BookingStatus.cancelled, refunds: [approvedRefund] }),
        cancellationSource: CancellationSource.traveler,
      }),
    );
    expect(screen.getByText('Cancelada')).toBeOnTheScreen();
    expect(screen.queryByTestId('booking-detail-agency-cancellation')).toBeNull();
    expect(card().getByText('Reembolso de prueba aprobado, 100 %, $ 330.000')).toBeOnTheScreen();
  });

  test('en oscuro, el aviso con la paleta oscura', async () => {
    await renderDetail(byAgency(), { mode: 'dark' });
    expect(styleOf(screen.getByTestId('booking-detail-agency-cancellation')).backgroundColor).toBe(darkPalette.dangerContainer);
    expect(styleOf(notice().getByText('La agencia canceló esta salida')).color).toBe(darkPalette.onDangerContainer);
  });
});
