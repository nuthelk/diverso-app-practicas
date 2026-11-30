import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { DiversoError, diversoConfig, type BookingRepository, type CatalogRepository, type Public } from '@/core';
import { CheckoutView } from '@/features/checkout/views/CheckoutView';
import { AppRoutes } from '@/router';

import { testDependencies, stub } from '../../../support/test-dependencies';
import { resetFakeRouter, fakeRouter } from '../../../support/fake-expo-router';
import { renderScreen } from '../../../support/render-screen';
import { FakeCatalog, testPlanDate, testPlan } from '../support/fake-catalog';
import { FakePaymentGateway } from '../support/fake-payment-gateway';
import { FakeBookings } from '../support/fake-bookings';
import { FakeProfileRepository, testProfile } from '../../../support/fake-profile-repository';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/** WebView falso: guarda las props para simular lo que haría Wompi dentro del WebView. */
let webview: Record<string, any> | null = null;
jest.mock('react-native-webview', () => ({
  WebView: (props: Record<string, unknown>) => {
    webview = props;
    return null;
  },
}));

/**
 * Pantalla del checkout de punta a punta con dobles: estados de carga, personas, pago en el
 * WebView (Android/iOS) y en la misma pestaña (web), y «Ya pagué, verificar». Complementa los
 * tests portados de Flutter (que nunca abren el WebView).
 */

beforeEach(() => {
  resetFakeRouter();
  webview = null;
});

async function openCheckout({
  catalog = new FakeCatalog({ details: { 'plan-1': testPlan() } }),
  bookings = new FakeBookings(),
  gateway = new FakePaymentGateway(),
  dateId = 'fecha-1',
  profiles = new FakeProfileRepository(),
}: { catalog?: FakeCatalog; bookings?: FakeBookings; gateway?: FakePaymentGateway; dateId?: string; profiles?: FakeProfileRepository } = {}) {
  await renderScreen(<CheckoutView planId="plan-1" dateId={dateId} />, {
    dependencies: testDependencies({
      catalog: stub<Public<CatalogRepository>>('CatalogRepository', catalog),
      bookings: stub<Public<BookingRepository>>('BookingRepository', bookings),
      gateway,
      profiles,
    }),
  });
  return { catalog, bookings, gateway };
}

const pressPay = () => fireEvent.press(screen.getByRole('button', { name: 'Pagar con Wompi' }));

describe('carga del plan', () => {
  test('si falla: «No pudimos cargar el plan» y «Reintentar» vuelve a pedirlo', async () => {
    const catalog = new FakeCatalog({ details: { 'plan-1': testPlan() } });
    catalog.failure = new Error('sin red');
    await openCheckout({ catalog });
    expect(await screen.findByText('No pudimos cargar el plan')).toBeOnTheScreen();
    expect(screen.getByText('Confirmar y pagar')).toBeOnTheScreen();

    catalog.failure = null;
    await fireEvent.press(screen.getByText('Reintentar'));
    expect(await screen.findByText('¿Cuántos viajan?')).toBeOnTheScreen();
    expect(catalog.requestedPlanIds).toEqual(['plan-1', 'plan-1']);
  });

  test('fecha que ya salió: «Fecha no disponible» y «Ver fechas del plan» va a la ficha', async () => {
    const catalog = new FakeCatalog({
      details: { 'plan-1': testPlan({ dates: [testPlanDate('fecha-1', { days: -1 })] }) },
    });
    await openCheckout({ catalog });
    expect(await screen.findByText('Fecha no disponible')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Ver fechas del plan'));
    expect(fakeRouter.replace).toHaveBeenCalledWith(AppRoutes.plan('plan-1'));
  });
});

describe('la agencia canceló la salida mientras se pagaba (T5)', () => {
  test('FECHA_CANCELADA al reservar: «Fecha no disponible» con el motivo y «Ver fechas del plan» vuelve a la ficha recargada', async () => {
    const bookings = new FakeBookings();
    bookings.createFailure = new DiversoError('FECHA_CANCELADA');
    await openCheckout({ bookings });
    await screen.findByText('¿Cuántos viajan?');

    await pressPay();

    expect(await screen.findByText('Fecha no disponible')).toBeOnTheScreen();
    expect(screen.getByText('La agencia canceló esta salida. Elige otra fecha.')).toBeOnTheScreen();
    // Ya no hay nada que pagar: ni la barra ni el formulario.
    expect(screen.queryByTestId('pay-bar')).toBeNull();
    expect(screen.queryByText('¿Cuántos viajan?')).toBeNull();
    // «Volver» sigue arriba.
    expect(screen.getByText('Confirmar y pagar')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Ver fechas del plan'));
    expect(fakeRouter.replace).toHaveBeenCalledWith(AppRoutes.plan('plan-1'));
    expect(bookings.createdBookings).toEqual([]);
  });
});

describe('formulario', () => {
  test('resumen, personas con sus límites y total en la barra', async () => {
    const catalog = new FakeCatalog({ details: { 'plan-1': testPlan({ dates: [testPlanDate('fecha-1', { spots: 2 })] }) } });
    await openCheckout({ catalog });
    await screen.findByText('¿Cuántos viajan?');
    expect(screen.getByText('2 cupos disponibles para esta fecha')).toBeOnTheScreen();
    expect(screen.getByText('total por 1 persona')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Quitar una persona' })).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Agregar una persona' }));
    expect(screen.getByText('total por 2 personas')).toBeOnTheScreen();
    // Sin más cupos no se puede sumar otra persona.
    expect(screen.getByRole('button', { name: 'Agregar una persona' })).toBeDisabled();
    expect(within(screen.getByTestId('pay-bar')).getByText('$ 300.000')).toBeOnTheScreen();
  });

  test('la barra de pagar va DEBAJO del scroll, no encima del contenido', async () => {
    await openCheckout();
    await screen.findByText('¿Cuántos viajan?');
    const scroll = screen.getByTestId('checkout-scroll');
    expect(within(scroll).queryByTestId('pay-bar')).toBeNull();
    expect(screen.getByTestId('pay-bar')).toBeOnTheScreen();
  });

  test('los datos de prueba de Wompi se despliegan al tocar «Modo de prueba»', async () => {
    await openCheckout();
    await screen.findByText('¿Cuántos viajan?');
    expect(screen.queryByText(/4242 4242 4242 4242/)).toBeNull();
    await fireEvent.press(screen.getByText('Modo de prueba — no se cobra dinero real'));
    expect(screen.getByText(/• Tarjeta: 4242 4242 4242 4242 → aprobada/)).toBeOnTheScreen();
    expect(screen.getByText(/• Bancolombia: el estado final se elige/)).toBeOnTheScreen();
  });
});

describe('pago en Android/iOS (WebView)', () => {
  function gatewayWithCheckout() {
    const gateway = new FakePaymentGateway();
    gateway.checkoutUrl = 'https://checkout.wompi.co/p/?public-key=pub_test_x&reference=DIV-1';
    return gateway;
  }

  test('crea la reserva, abre Wompi con la URL de retorno móvil y, al interceptarla, va al resultado sin cargarla', async () => {
    const { bookings, gateway } = await openCheckout({ gateway: gatewayWithCheckout() });
    await screen.findByText('¿Cuántos viajan?');
    await pressPay();

    expect(bookings.createdBookings).toEqual([{ planDateId: 'fecha-1', pax: 1 }]);
    expect(gateway.startedCheckouts).toEqual([{ bookingId: 'nueva-1', redirectUrl: diversoConfig.mobilePaymentReturnUrl }]);
    expect(screen.getByText('Pago de prueba con Wompi')).toBeOnTheScreen();
    expect(webview?.source).toEqual({ uri: gateway.checkoutUrl });

    let shouldLoad!: boolean;
    await act(async () => {
      shouldLoad = webview!.onShouldStartLoadWithRequest({ url: 'https://diverso.app/pago/resultado?id=tx-9' });
    });
    expect(shouldLoad).toBe(false);
    expect(fakeRouter.replace).toHaveBeenCalledWith(AppRoutes.paymentForTransaction('tx-9'));
    expect(screen.queryByText('Pago de prueba con Wompi')).toBeNull();
  });

  test('el WebView carga Wompi y bancos, pero bloquea esquemas de otras apps', async () => {
    await openCheckout({ gateway: gatewayWithCheckout() });
    await screen.findByText('¿Cuántos viajan?');
    await pressPay();
    expect(webview!.onShouldStartLoadWithRequest({ url: 'https://checkout.wompi.co/p/x' })).toBe(true);
    expect(webview!.onShouldStartLoadWithRequest({ url: 'nequi://pagar' })).toBe(false);
    expect(webview!.originWhitelist).toEqual(['*']);
  });

  test('cerrar con ✕ deja el aviso, conserva la reserva y ofrece «Ya pagué, verificar»', async () => {
    const { bookings } = await openCheckout({ gateway: gatewayWithCheckout() });
    await screen.findByText('¿Cuántos viajan?');
    await pressPay();

    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));

    expect(await screen.findByText(/Cerraste el pago antes de terminar/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Pagar con Wompi' })).toBeEnabled();
    // Las personas quedan fijas: la reserva ya existe.
    expect(screen.getByRole('button', { name: 'Agregar una persona' })).toBeDisabled();

    await fireEvent.press(screen.getByText('Ya pagué, verificar'));
    expect(fakeRouter.replace).toHaveBeenCalledWith(AppRoutes.paymentForBooking('nueva-1'));
    expect(bookings.createdBookings).toHaveLength(1);
  });

  test('si pagos-iniciar rechaza, el error se muestra en la caja de error', async () => {
    const gateway = new FakePaymentGateway();
    gateway.startFailure = new DiversoError('RESERVA_VENCIDA');
    await openCheckout({ gateway });
    await screen.findByText('¿Cuántos viajan?');
    await pressPay();
    expect(await screen.findByText(new DiversoError('RESERVA_VENCIDA').userMessage)).toBeOnTheScreen();
  });
});

describe('datos del viajero antes de pagar (OK-8)', () => {
  function gatewayWithCheckout() {
    const gateway = new FakePaymentGateway();
    gateway.checkoutUrl = 'https://checkout.wompi.co/p/?public-key=pub_test_x&reference=DIV-1';
    return gateway;
  }

  test('sin datos, «Pagar con Wompi» lleva a «Completa tus datos» con `desde` = este checkout, sin reservar ni abrir Wompi', async () => {
    const profiles = new FakeProfileRepository({ profile: testProfile({ withDetails: false }) });
    const { bookings, gateway } = await openCheckout({ gateway: gatewayWithCheckout(), profiles });
    await screen.findByText('¿Cuántos viajan?');
    await pressPay();
    await act(async () => {});

    expect(fakeRouter.push.mock.calls).toEqual([['/registro/datos?desde=%2Fcheckout%2Fplan-1%2Ffecha-1']]);
    expect(bookings.createdBookings).toEqual([]);
    expect(gateway.startedCheckouts).toEqual([]);
    expect(webview).toBeNull();
    expect(screen.getByRole('button', { name: 'Pagar con Wompi' })).toBeEnabled();
  });

  test('con datos sigue igual: reserva y abre Wompi', async () => {
    const { bookings, gateway } = await openCheckout({ gateway: gatewayWithCheckout() });
    await screen.findByText('¿Cuántos viajan?');
    await pressPay();
    expect(fakeRouter.push).not.toHaveBeenCalled();
    expect(bookings.createdBookings).toHaveLength(1);
    expect(gateway.startedCheckouts).toHaveLength(1);
  });

  test('con el perfil ilegible no bloquea: reserva y abre Wompi', async () => {
    const profiles = new FakeProfileRepository();
    profiles.failure = new Error('sin red');
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const { bookings, gateway } = await openCheckout({ gateway: gatewayWithCheckout(), profiles });
      await screen.findByText('¿Cuántos viajan?');
      await pressPay();
      expect(fakeRouter.push).not.toHaveBeenCalled();
      expect(bookings.createdBookings).toHaveLength(1);
      expect(gateway.startedCheckouts).toHaveLength(1);
    } finally {
      warn.mockRestore();
    }
  });
});

describe('pago en web (misma pestaña)', () => {
  const originalOS = Platform.OS;
  const originalLocation = (globalThis as { location?: unknown }).location;
  let assigned: string[];

  beforeEach(() => {
    assigned = [];
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'web' });
    Object.defineProperty(globalThis, 'location', {
      configurable: true,
      value: { origin: 'http://localhost:8081', assign: (u: string) => assigned.push(u) },
    });
  });
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => originalOS });
    Object.defineProperty(globalThis, 'location', { configurable: true, value: originalLocation });
  });

  test('pide el retorno a <origen>/pago/resultado, navega la pestaña a Wompi y bloquea un segundo pago', async () => {
    const gateway = new FakePaymentGateway();
    gateway.checkoutUrl = 'https://checkout.wompi.co/p/?reference=DIV-1';
    const { bookings } = await openCheckout({ gateway });
    await screen.findByText('¿Cuántos viajan?');
    await pressPay();

    expect(gateway.startedCheckouts).toEqual([{ bookingId: 'nueva-1', redirectUrl: 'http://localhost:8081/pago/resultado' }]);
    expect(assigned).toEqual([gateway.checkoutUrl]);
    expect(webview).toBeNull();
    expect(screen.getByRole('button', { name: 'Pagar con Wompi' })).toBeDisabled();
    expect(screen.queryByText(/Cerraste el pago/)).toBeNull();
    expect(bookings.createdBookings).toHaveLength(1);
  });
});

describe('«Volver» sin historial (recarga o enlace directo)', () => {
  test('lleva a la ficha del plan en vez de dejar la pantalla sin salida', async () => {
    await openCheckout();
    await fireEvent.press(await screen.findByRole('button', { name: 'Volver' }));
    expect(fakeRouter.replace).toHaveBeenCalledWith(AppRoutes.plan('plan-1'));
    expect(fakeRouter.back).not.toHaveBeenCalled();
  });

  test('con historial, vuelve atrás', async () => {
    fakeRouter.canGoBack.mockImplementation(() => true);
    await openCheckout();
    await fireEvent.press(await screen.findByRole('button', { name: 'Volver' }));
    expect(fakeRouter.back).toHaveBeenCalled();
  });
});
