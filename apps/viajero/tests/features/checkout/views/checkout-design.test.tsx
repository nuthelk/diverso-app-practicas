import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { DiversoError, formatLongDate, type BookingRepository, type CatalogRepository, type Public } from '@/core';
import { availableSpotsLabel } from '@/features/checkout/components/TravelersPicker';
import { CheckoutView } from '@/features/checkout/views/CheckoutView';
import { darkPalette, lightPalette, type ThemeMode } from '@/ui/theme';

import { BUCKET_CARD_PHOTO, BUCKET_PHOTO } from '../../../support/plan-photo-urls';
import { testDependencies, stub } from '../../../support/test-dependencies';
import { resetFakeRouter } from '../../../support/fake-expo-router';
import { renderScreen } from '../../../support/render-screen';
import { icon, icons } from '../../../ui/support/render-with-theme';
import { FakeCatalog, testPlanDate, testPlan } from '../support/fake-catalog';
import { FakePaymentGateway } from '../support/fake-payment-gateway';
import { ADULT_INPUT, acceptDeclaration, fillCompanionForm } from '../support/companions';
import { FakeBookings, testPendingBooking } from '../support/fake-bookings';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/** WebView falso (el módulo nativo no existe en Jest): guarda las props para simular la carga. */
let webview: Record<string, any> | null = null;
jest.mock('react-native-webview', () => ({
  WebView: (props: Record<string, unknown>) => {
    webview = props;
    return null;
  },
}));

/**
 * Diseño del checkout (`FinalCheckout`, T12): resumen con foto de 84, «Personas» con el `Stepper`,
 * la tarjeta «Pagar con Wompi» con los medios y el desplegable «Modo de prueba…», el aviso de los
 * 30 minutos, «Resumen» con el total y la barra con el total y «Pagar con Wompi». El flujo (crear
 * la reserva una vez, la pendiente, el WebView, los errores) lo cubren `CheckoutView.test` y
 * `checkout-pending.test`, que no cambian.
 */

const styleOf = (el: { props: Record<string, unknown> }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

const planDate = testPlanDate('fecha-1', { spots: 16 });

beforeEach(() => {
  resetFakeRouter();
  webview = null;
});

async function openCheckout({
  mode = 'light',
  bookings = new FakeBookings(),
  gateway = new FakePaymentGateway(),
  photos = ['https://example.com/penol.jpg'],
  meetingPoint = 'Parque El Poblado, entrada principal',
}: {
  mode?: ThemeMode;
  bookings?: FakeBookings;
  gateway?: FakePaymentGateway;
  photos?: string[];
  meetingPoint?: string;
} = {}) {
  const catalog = new FakeCatalog({ details: { 'plan-1': testPlan({ dates: [planDate], photos, meetingPoint }) } });
  await renderScreen(<CheckoutView planId="plan-1" dateId="fecha-1" />, {
    mode,
    dependencies: testDependencies({
      catalog: stub<Public<CatalogRepository>>('CatalogRepository', catalog),
      bookings: stub<Public<BookingRepository>>('BookingRepository', bookings),
      gateway,
    }),
  });
  await screen.findByText('¿Cuántos viajan?');
  return { bookings, gateway };
}

describe('cabecera y resumen del plan', () => {
  test('«Volver» y «Confirmar y pagar» como encabezado de la barra', async () => {
    await openCheckout();
    expect(screen.getByRole('header', { name: 'Confirmar y pagar' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
  });

  test('tarjeta de radio 24 con la foto de 84 (radio 18), título 16/800, fecha y destino, y el punto de encuentro', async () => {
    await openCheckout();
    const card = screen.getByTestId('checkout-plan-summary');
    expect(styleOf(card)).toMatchObject({ borderRadius: 24, borderWidth: 1, borderColor: lightPalette.border, padding: 10 });
    expect(styleOf(screen.getByTestId('checkout-plan-photo'))).toMatchObject({ width: 84, height: 84, borderRadius: 18, overflow: 'hidden' });
    expect(within(card).getByTestId('plan-photo-image')).toBeOnTheScreen();
    expect(styleOf(within(card).getByText('Guatapé en un día'))).toMatchObject({
      fontSize: 16,
      lineHeight: 20,
      fontFamily: 'Manrope_800ExtraBold',
      color: lightPalette.ink,
    });
    const when = within(card).getByText(`${formatLongDate(planDate.date)}, Guatapé`);
    expect(styleOf(when)).toMatchObject({ fontSize: 13, fontFamily: 'Manrope_600SemiBold', color: lightPalette.muted });
    expect(within(card).getByText('Parque El Poblado, entrada principal')).toBeOnTheScreen();
    expect(icon('map-pin')).toMatchObject({ size: 14, color: lightPalette.muted });
  });

  test('la foto de 84 baja la copia liviana (640 px) de la foto del plan', async () => {
    await openCheckout({ photos: [BUCKET_PHOTO] });
    const image = within(screen.getByTestId('checkout-plan-summary')).getByTestId('plan-photo-image');
    expect(image.props.source).toEqual([{ uri: BUCKET_CARD_PHOTO }]);
  });

  test('sin foto, el emoji de la categoría; sin punto de encuentro, sin esa línea', async () => {
    await openCheckout({ photos: [], meetingPoint: '' });
    expect(within(screen.getByTestId('checkout-plan-summary')).getByTestId('plan-photo-fallback')).toBeOnTheScreen();
    expect(icons('map-pin')).toHaveLength(0);
  });
});

describe('Personas', () => {
  test('encabezado 16/800, «¿Cuántos viajan?» 15/700 con el Stepper y los cupos 13/600', async () => {
    await openCheckout();
    expect(styleOf(screen.getByRole('header', { name: 'Personas' }))).toMatchObject({ fontSize: 16, fontFamily: 'Manrope_800ExtraBold' });
    const card = screen.getByTestId('checkout-travelers');
    expect(styleOf(card)).toMatchObject({ borderRadius: 22, paddingVertical: 14, paddingHorizontal: 16 });
    expect(styleOf(within(card).getByText('¿Cuántos viajan?'))).toMatchObject({ fontSize: 15, fontFamily: 'Manrope_700Bold' });
    expect(styleOf(within(card).getByText('16 cupos disponibles para esta fecha'))).toMatchObject({
      fontSize: 13,
      fontFamily: 'Manrope_600SemiBold',
      color: lightPalette.muted,
    });
    expect(within(card).getByRole('button', { name: 'Quitar una persona' })).toBeDisabled();
    await fireEvent.press(within(card).getByRole('button', { name: 'Agregar una persona' }));
    expect(within(card).getByText('2')).toBeOnTheScreen();
    expect(within(card).getByRole('button', { name: 'Quitar una persona' })).toBeEnabled();
  });

  test('con un solo cupo, en singular: «1 cupo disponible para esta fecha»', async () => {
    expect(availableSpotsLabel(1)).toBe('1 cupo disponible para esta fecha');
    expect(availableSpotsLabel(2)).toBe('2 cupos disponibles para esta fecha');
  });

  test('con la reserva ya creada las personas quedan fijas (los dos pasos deshabilitados)', async () => {
    const gateway = new FakePaymentGateway();
    gateway.startFailure = new DiversoError('RESERVA_VENCIDA');
    await openCheckout({ gateway });
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar una persona' }));
    await fillCompanionForm(0, ADULT_INPUT);
    await acceptDeclaration();
    await fireEvent.press(screen.getByRole('button', { name: 'Pagar con Wompi' }));
    await screen.findByText(new DiversoError('RESERVA_VENCIDA').userMessage);
    expect(screen.getByRole('button', { name: 'Quitar una persona' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Agregar una persona' })).toBeDisabled();
    expect(within(screen.getByTestId('checkout-travelers')).getByText('2')).toBeOnTheScreen();
  });
});

describe('Pago', () => {
  test('la sección teñida: menta con borde 1,5 `mintBorder`, y el candado y los cinco medios sobre `surface`', async () => {
    await openCheckout();
    const card = screen.getByTestId('wompi-card');
    expect(styleOf(card)).toMatchObject({
      backgroundColor: lightPalette.mint,
      borderWidth: 1.5,
      borderColor: lightPalette.mintBorder,
      borderRadius: 22,
      padding: 16,
    });
    expect(styleOf(within(card).getByText('Pagar con Wompi'))).toMatchObject({ fontSize: 15, fontFamily: 'Manrope_800ExtraBold' });
    expect(styleOf(screen.getByTestId('wompi-lock'))).toMatchObject({ width: 36, height: 36, backgroundColor: lightPalette.surface });
    expect(
      styleOf(within(card).getByText(/^Eliges el medio en la página segura de Wompi; nosotros nunca vemos los datos/)),
    ).toMatchObject({ fontSize: 13, lineHeight: 20, fontFamily: 'Manrope_500Medium', color: lightPalette.body });
    const pills = within(card).getAllByTestId('payment-method');
    expect(pills).toHaveLength(5);
    for (const [i, name] of ['Tarjeta', 'PSE', 'Nequi', 'Daviplata', 'Bancolombia'].entries()) {
      expect(within(pills[i]!).getByText(name)).toBeOnTheScreen();
      expect(styleOf(pills[i]!)).toMatchObject({ height: 28, borderRadius: 14, paddingHorizontal: 10, backgroundColor: lightPalette.surface });
    }
    expect(styleOf(within(card).getByText('Nequi'))).toMatchObject({ fontSize: 12, fontFamily: 'Manrope_700Bold' });
  });

  test('«Modo de prueba»: botón tonal de radio 18 que se despliega (`expanded`) y gira la flecha', async () => {
    await openCheckout();
    const toggle = screen.getByRole('button', { name: /Modo de prueba — no se cobra dinero real/ });
    expect(toggle.props.accessibilityState).toMatchObject({ expanded: false });
    expect(styleOf(screen.getByTestId('test-mode'))).toMatchObject({ backgroundColor: lightPalette.tonal, borderRadius: 18 });
    expect(styleOf(screen.getByText('Modo de prueba — no se cobra dinero real'))).toMatchObject({
      fontSize: 14,
      fontFamily: 'Manrope_800ExtraBold',
    });
    expect(styleOf(screen.getByText('Toca para ver los datos de prueba'))).toMatchObject({ fontSize: 12, color: lightPalette.muted });
    expect(icon('flask')).toMatchObject({ size: 20, color: lightPalette.ink });
    expect(styleOf(screen.getByTestId('test-mode-chevron')).transform).toEqual([{ rotate: '0deg' }]);

    await fireEvent.press(toggle);
    expect(toggle.props.accessibilityState).toMatchObject({ expanded: true });
    expect(styleOf(screen.getByTestId('test-mode-chevron')).transform).toEqual([{ rotate: '180deg' }]);
    expect(screen.getByText(/• Nequi: 3991111111 → aprobado/)).toBeOnTheScreen();
  });

  test('aviso de los 30 minutos con el reloj, 12/600/18 `muted`', async () => {
    await openCheckout();
    const notice = screen.getByText('Retenemos tus cupos 30 minutos mientras pagas. Reembolso según la política de cancelación.');
    expect(styleOf(notice)).toMatchObject({ fontSize: 12, lineHeight: 18, fontFamily: 'Manrope_600SemiBold', color: lightPalette.muted });
    expect(icon('clock')).toMatchObject({ size: 16, color: lightPalette.muted });
  });

  test('oscuro: la tarjeta es la menta oscura con su borde', async () => {
    await openCheckout({ mode: 'dark' });
    expect(styleOf(screen.getByTestId('wompi-card'))).toMatchObject({
      backgroundColor: darkPalette.mint,
      borderColor: darkPalette.mintBorder,
    });
  });
});

describe('Resumen y barra', () => {
  test('Resumen: líneas 15, total 20/800 `ink` y «Precio final, sin cargos ocultos» en la tinta secundaria', async () => {
    await openCheckout();
    const summary = screen.getByTestId('payment-summary');
    expect(styleOf(summary)).toMatchObject({ borderRadius: 22, padding: 16 });
    expect(styleOf(within(summary).getByText('Precio por persona'))).toMatchObject({
      fontSize: 15,
      fontFamily: 'Manrope_600SemiBold',
      color: lightPalette.body,
    });
    expect(styleOf(within(summary).getByText('Total a pagar'))).toMatchObject({ fontSize: 15, fontFamily: 'Manrope_800ExtraBold' });
    const [pricePerPerson, total] = within(summary).getAllByText('$ 150.000');
    expect(styleOf(pricePerPerson!)).toMatchObject({ fontSize: 15, fontFamily: 'Manrope_700Bold', color: lightPalette.ink });
    expect(styleOf(total!)).toMatchObject({ fontSize: 20, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.ink });
    expect(styleOf(within(summary).getByText('Precio final, sin cargos ocultos'))).toMatchObject({
      fontSize: 12,
      fontFamily: 'Manrope_700Bold',
      color: lightPalette.inkSecondary,
    });
  });

  test('barra: total 22/800, «total por 1 persona» y «Pagar con Wompi» primario con el candado', async () => {
    await openCheckout();
    const bar = screen.getByTestId('pay-bar');
    expect(styleOf(bar)).toMatchObject({ backgroundColor: lightPalette.surface, borderTopLeftRadius: 24 });
    expect(styleOf(within(bar).getByText('$ 150.000'))).toMatchObject({ fontSize: 22, lineHeight: 26, fontFamily: 'Manrope_800ExtraBold' });
    expect(styleOf(within(bar).getByText('total por 1 persona'))).toMatchObject({ fontSize: 12, color: lightPalette.muted });
    const pay = within(bar).getByRole('button', { name: 'Pagar con Wompi' });
    expect(styleOf(pay)).toMatchObject({ backgroundColor: lightPalette.brand, minHeight: 56 });
    expect(within(bar).getByTestId('icon-lock', { includeHiddenElements: true })).toBeTruthy();
  });

  test('procesando: el botón muestra el progreso, queda ocupado y se llama «Procesando…»', async () => {
    const gateway = new FakePaymentGateway();
    jest.spyOn(gateway, 'start').mockReturnValue(new Promise(() => {}));
    await openCheckout({ gateway });
    await fireEvent.press(screen.getByRole('button', { name: 'Pagar con Wompi' }));
    const pay = screen.getByRole('button', { name: 'Procesando…' });
    expect(pay).toBeDisabled();
    expect(pay.props.accessibilityState).toMatchObject({ busy: true });
    expect(within(screen.getByTestId('pay-bar')).getByTestId('button-spinner')).toBeOnTheScreen();
  });
});

describe('WebView de Wompi', () => {
  test('cabecera Niebla: «Cerrar» tonal con la ✕, el título 19/800 y el progreso de la marca sobre `tonal`', async () => {
    const gateway = new FakePaymentGateway();
    gateway.checkoutUrl = 'https://checkout.wompi.co/p/?reference=DIV-1';
    await openCheckout({ gateway });
    await fireEvent.press(screen.getByRole('button', { name: 'Pagar con Wompi' }));

    const title = screen.getByRole('header', { name: 'Pago de prueba con Wompi' });
    expect(styleOf(title)).toMatchObject({ fontSize: 19, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.ink });
    const close = screen.getByRole('button', { name: 'Cerrar' });
    expect(styleOf(close)).toMatchObject({ width: 44, height: 44, backgroundColor: lightPalette.tonal });
    expect(within(close).getByTestId('icon-x', { includeHiddenElements: true })).toBeTruthy();
    expect(styleOf(screen.getByTestId('payment-page'))).toMatchObject({ backgroundColor: lightPalette.background });

    const progress = screen.getByTestId('payment-progress');
    expect(styleOf(progress)).toMatchObject({ backgroundColor: lightPalette.tonal, height: 3 });
    await act(async () => webview!.onLoadProgress({ nativeEvent: { progress: 0.4 } }));
    expect(styleOf(screen.getByTestId('payment-progress-fill'))).toMatchObject({ width: '40%', backgroundColor: lightPalette.ink });
    await act(async () => webview!.onLoadProgress({ nativeEvent: { progress: 1 } }));
    expect(screen.queryByTestId('payment-progress')).toBeNull();
  });
});

describe('avisos', () => {
  test('reserva pendiente: tarjeta con el reloj en ámbar, «Completar pago» primario y las otras dos acciones', async () => {
    const bookings = new FakeBookings();
    bookings.pending = testPendingBooking();
    const gateway = new FakePaymentGateway();
    gateway.startFailure = new DiversoError('RESERVA_VENCIDA');
    await openCheckout({ bookings, gateway });
    const notice = await screen.findByTestId('pending-booking-notice');
    expect(styleOf(notice)).toMatchObject({ backgroundColor: lightPalette.surface, borderRadius: 22 });
    expect(styleOf(within(notice).getByTestId('pending-booking-icon'))).toMatchObject({ backgroundColor: lightPalette.warning });
    expect(within(notice).getByTestId('icon-clock', { includeHiddenElements: true })).toBeTruthy();
    expect(styleOf(within(notice).getByText(/Ya tienes una reserva pendiente/))).toMatchObject({
      fontSize: 14,
      lineHeight: 20,
      fontFamily: 'Manrope_600SemiBold',
      color: lightPalette.ink,
    });
    expect(styleOf(within(notice).getByRole('button', { name: 'Completar pago' }))).toMatchObject({ backgroundColor: lightPalette.brand });
    expect(within(notice).getByRole('button', { name: 'Ya pagué, verificar' })).toBeEnabled();
    expect(styleOf(within(notice).getByRole('button', { name: 'Cancelar y empezar de nuevo' }))).toMatchObject({
      borderColor: lightPalette.dangerBorder,
    });
  });

  test('error: caja `dangerContainer` con el ícono de alerta, anunciada como alerta', async () => {
    const gateway = new FakePaymentGateway();
    gateway.startFailure = new DiversoError('RESERVA_VENCIDA');
    await openCheckout({ gateway });
    await fireEvent.press(screen.getByRole('button', { name: 'Pagar con Wompi' }));
    const alert = await screen.findByRole('alert');
    expect(styleOf(alert)).toMatchObject({ backgroundColor: lightPalette.dangerContainer, borderRadius: 18 });
    expect(styleOf(within(alert).getByText(new DiversoError('RESERVA_VENCIDA').userMessage))).toMatchObject({
      fontSize: 14,
      color: lightPalette.onDangerContainer,
    });
    expect(within(alert).getByTestId('icon-alert-circle', { includeHiddenElements: true })).toBeTruthy();
    // Con la reserva creada, «Ya pagué, verificar» contorneado con su ícono.
    const verify = screen.getByRole('button', { name: 'Ya pagué, verificar' });
    expect(styleOf(verify)).toMatchObject({ borderColor: lightPalette.outline });
  });
});
