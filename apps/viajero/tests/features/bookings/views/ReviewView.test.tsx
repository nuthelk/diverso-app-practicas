import { fireEvent, screen, within } from 'expo-router/testing-library';
import { act } from '@testing-library/react-native';
import { Keyboard, Platform, StyleSheet, type KeyboardEvent } from 'react-native';

import { bogotaDay, BookingStatus, DiversoError, ExperienceCategory, formatLongDate, Plan, PlanStatus } from '@/core';
import { hideSnackbar } from '@/features/shared/snackbar';
import { forgetPreloadedBooking } from '@/features/bookings/between-screens';
import { lightPalette, lightTheme } from '@/ui/theme';

import { startApp, settle } from '../../../support/app';
import { testDependencies } from '../../../support/test-dependencies';
import { createGate } from '../../../support/gate';
import { BUCKET_CARD_PHOTO, BUCKET_PHOTO } from '../../../support/plan-photo-urls';
import { FakeReviewPublisher, FakeBookingRepository, testBooking } from '../../../support/fake-booking-repository';
import { icons } from '../../../ui/support/render-with-theme';

/**
 * Reseña (`/resena/:bookingId`): elegir estrellas, publicar y los avisos cuando el servidor la
 * rechaza (port de `review_view_test.dart`); la carga por id, la reserva no reseñable y el regreso
 * a «Mis reservas» (grupo `/resena/:bookingId` de `router/rutas_con_ids_test.dart`). Con el router
 * real. Sin red ni Supabase.
 */

afterEach(() => {
  hideSnackbar();
  forgetPreloadedBooking();
});

const DAY_MS = 24 * 60 * 60 * 1000;
/** La salida de la reserva que ya viajó (la fecha larga del resumen sale de aquí). */
const DEPARTED = new Date(Date.now() - 4 * DAY_MS);
const planP1 = new Plan({
  id: 'p1',
  agencyId: 'ag',
  title: 'Plan p1',
  destination: 'Guatapé',
  category: ExperienceCategory.adventure,
  priceCop: 150000,
  status: PlanStatus.published,
});

async function openReview({
  url = '/resena/res-1',
  publishFailure = null,
  hasDeparted = true,
  departure = hasDeparted ? DEPARTED : new Date(Date.now() + 4 * DAY_MS),
  status = BookingStatus.confirmed,
  plan = planP1,
}: { url?: string; publishFailure?: unknown; hasDeparted?: boolean; departure?: Date; status?: BookingStatus; plan?: Plan } = {}) {
  const bookings = new FakeBookingRepository([testBooking({ departure, plan, status })]);
  const reviews = new FakeReviewPublisher();
  reviews.failure = publishFailure;
  const r = await startApp(url, testDependencies({ bookings, reviews }));
  return { r, bookings, reviews };
}

async function tap(text: string) {
  await fireEvent.press(screen.getByText(text));
  await settle();
}

const publishButton = () => screen.getByRole('button', { name: 'Publicar reseña' });

const NAMES = ['Muy mala', 'Mala', 'Regular', 'Buena', '¡Excelente!'] as const;
const starLabel = (n: number) => `${n} de 5: ${NAMES[n - 1]}`;
const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

describe('formulario', () => {
  test('muestra el formulario con 5 estrellas en un `radiogroup`, «¡Excelente!» elegida', async () => {
    await openReview();

    expect(screen.getByRole('header', { name: 'Tu reseña' })).toBeOnTheScreen();
    expect(screen.getByText('¡Excelente!')).toBeOnTheScreen();
    expect(screen.getByText('¿Cómo estuvo tu experiencia?')).toBeOnTheScreen();
    expect(screen.getByText('Reseña verificada: solo quien viajó puede opinar')).toBeOnTheScreen();
    expect(publishButton()).toBeOnTheScreen();
    expect(screen.getByTestId('rating-picker').props).toMatchObject({ accessibilityRole: 'radiogroup', accessibilityLabel: 'Calificación' });
    for (let i = 1; i <= 5; i++) expect(screen.getByRole('radio', { name: starLabel(i) })).toBeOnTheScreen();
    expect(screen.getByLabelText(starLabel(5))).toBeChecked();
    expect(screen.getByLabelText(starLabel(4))).not.toBeChecked();
  });

  test('elegir estrellas cambia la etiqueta, la estrella marcada y la calificación que se publica', async () => {
    const { reviews } = await openReview({ publishFailure: new DiversoError('ESTADO_INVALIDO') });

    await fireEvent.press(screen.getByLabelText(starLabel(3)));
    await settle();
    expect(screen.getByText('Regular')).toBeOnTheScreen();
    expect(screen.getByLabelText(starLabel(3))).toBeChecked();
    expect(screen.getByLabelText(starLabel(5))).not.toBeChecked();

    for (const n of [1, 2, 4, 5]) {
      await fireEvent.press(screen.getByLabelText(starLabel(n)));
      await settle();
      expect(screen.getByText(NAMES[n - 1])).toBeOnTheScreen();
    }

    await fireEvent.changeText(screen.getByLabelText('Cuenta cómo te fue (opcional)'), 'Buen paseo');
    await tap('Publicar reseña');

    expect(reviews.createdReviews).toEqual([]); // el servidor la rechazó
  });

  test('si el servidor rechaza la reseña lo explica y deja volver a intentarlo', async () => {
    const { r } = await openReview({ publishFailure: new DiversoError('ESTADO_INVALIDO') });

    await tap('Publicar reseña');

    expect(screen.getByText('La reserva ya no admite esta operación.')).toBeOnTheScreen();
    expect(publishButton()).toBeEnabled();
    expect(screen.getByText('Tu reseña')).toBeOnTheScreen(); // no sale de la pantalla
    expect(r.getPathname()).toBe('/resena/res-1');
  });

  test('publicada: agradece y se envía con la calificación elegida', async () => {
    const { reviews } = await openReview();

    await fireEvent.press(screen.getByLabelText(starLabel(4)));
    await settle();
    await fireEvent.changeText(screen.getByLabelText('Cuenta cómo te fue (opcional)'), 'Muy bueno');
    await tap('Publicar reseña');

    expect(reviews.createdReviews).toEqual([{ bookingId: 'res-1', rating: 4, comment: 'Muy bueno' }]);
    expect(screen.getByText('¡Gracias! Tu reseña ayudará a otros viajeros.')).toBeOnTheScreen();
  });

  test('el comentario admite hasta 500 caracteres con contador que sigue lo escrito', async () => {
    await openReview();

    const field = screen.getByLabelText('Cuenta cómo te fue (opcional)');
    expect(field).toHaveProp('maxLength', 500);
    expect(field).toHaveProp('multiline', true);
    expect(screen.getByText('0/500')).toBeOnTheScreen();

    await fireEvent.changeText(field, 'Buen paseo');
    expect(screen.getByText('10/500')).toBeOnTheScreen();
    expect(screen.queryByText('0/500')).toBeNull();
  });

  test('mientras publica: estrellas, comentario y botón quedan bloqueados (el botón muestra el progreso)', async () => {
    const { reviews } = await openReview();
    reviews.gate = createGate();

    await fireEvent.press(publishButton());
    await settle();

    expect(publishButton()).toBeBusy();
    expect(screen.getByTestId('button-spinner')).toBeOnTheScreen();
    expect(screen.getByLabelText(starLabel(2)).props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByLabelText('Cuenta cómo te fue (opcional)')).toHaveProp('editable', false);

    await act(async () => reviews.gate!.resolve());
    await settle();
  });
});

describe('diseño (`FinalResena`)', () => {
  test('resumen del plan: tarjeta interna con la foto de 64, el título 16/800 y la fecha larga', async () => {
    await openReview();
    const card = within(screen.getByTestId('review-plan'));

    expect(styleOf(screen.getByTestId('review-plan'))).toMatchObject({ borderRadius: 22, padding: 10, backgroundColor: lightPalette.surface });
    expect(styleOf(screen.getByTestId('review-plan-photo'))).toMatchObject({ width: 64, height: 64, borderRadius: 16, overflow: 'hidden' });
    expect(styleOf(card.getByText('Plan p1'))).toMatchObject({ fontSize: 16, lineHeight: 20, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.ink });
    expect(styleOf(card.getByText(formatLongDate(bogotaDay(DEPARTED))))).toMatchObject({ fontSize: 13, fontFamily: 'Manrope_600SemiBold', color: lightPalette.muted });
  });

  test('la foto de 64 del resumen baja la copia liviana (640 px) de la foto del plan', async () => {
    const plan = new Plan({
      id: 'p1',
      agencyId: 'ag',
      title: 'Plan p1',
      destination: 'Guatapé',
      category: ExperienceCategory.adventure,
      priceCop: 150000,
      status: PlanStatus.published,
      photos: [BUCKET_PHOTO],
    });
    await openReview({ plan });

    const photo = within(screen.getByTestId('review-plan-photo')).getByTestId('plan-photo-image');
    expect(photo.props.source).toEqual([{ uri: BUCKET_CARD_PHOTO }]);
  });

  test('la fecha del resumen es el día de la salida en Bogotá, no en la zona del teléfono', async () => {
    // 3 de noviembre 03:30 UTC = lunes 2 a las 22:30 en Bogotá (en Tokio, donde corre la suite, ya es el martes 3).
    await openReview({ departure: new Date('2026-11-03T03:30:00Z') });

    expect(within(screen.getByTestId('review-plan')).getByText('lunes 2 de noviembre de 2026')).toBeOnTheScreen();
  });

  test('la pregunta 21/800, la etiqueta en la marca, el campo de 150 con borde y «Publicar reseña» con el avión', async () => {
    await openReview();

    expect(styleOf(screen.getByText('¿Cómo estuvo tu experiencia?'))).toMatchObject({ fontSize: 21, fontFamily: 'Manrope_800ExtraBold' });
    expect(styleOf(screen.getByText('¡Excelente!'))).toMatchObject({ fontSize: 17, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.brand });
    expect(styleOf(screen.getByText('Cuenta cómo te fue (opcional)'))).toMatchObject({ fontSize: 14, fontFamily: 'Manrope_700Bold' });
    expect(styleOf(screen.getByLabelText('Cuenta cómo te fue (opcional)'))).toMatchObject({
      height: 150,
      borderRadius: 20,
      borderWidth: 1.5,
      borderColor: lightPalette.borderStrong,
      backgroundColor: lightPalette.surface,
      fontSize: 15,
      lineHeight: 22,
    });
    expect(screen.getByLabelText('Cuenta cómo te fue (opcional)')).toHaveProp('placeholder', 'Lo que más te gustó, lo que mejorarías…');
    expect(styleOf(publishButton())).toMatchObject({ minHeight: 56, backgroundColor: lightPalette.brand });
    expect(icons('send')).toHaveLength(1);
    expect(icons('shield-check')[0]!.color).toBe(lightPalette.brand);
  });

  test('el campo enfocado lleva el borde de la marca y el halo', async () => {
    await openReview();
    const field = screen.getByLabelText('Cuenta cómo te fue (opcional)');

    await fireEvent(field, 'focus');
    expect(styleOf(screen.getByLabelText('Cuenta cómo te fue (opcional)'))).toMatchObject({ borderColor: lightPalette.brand, boxShadow: lightTheme.shadows.focusRing.boxShadow });
    await fireEvent(field, 'blur');
    expect(styleOf(screen.getByLabelText('Cuenta cómo te fue (opcional)')).borderColor).toBe(lightPalette.borderStrong);
  });
});

describe('/resena/:bookingId', () => {
  test('tras una recarga (solo la URL, sin extra) carga la reserva y muestra el formulario', async () => {
    const { bookings } = await openReview();

    expect(bookings.bookingQueries).toEqual(['res-1']);
    expect(screen.getByText('Tu reseña')).toBeOnTheScreen();
    expect(screen.getByText('Plan p1')).toBeOnTheScreen();
    expect(publishButton()).toBeOnTheScreen();
  });

  test('publicar la reseña desde una URL abierta directo vuelve a «Mis reservas»', async () => {
    const { r, reviews } = await openReview();

    await tap('Publicar reseña');

    expect(reviews.createdReviews).toEqual([{ bookingId: 'res-1', rating: 5, comment: '' }]);
    expect(r.getPathname()).toBe('/reservas');
    // El aviso sobrevive a la navegación (el `ScaffoldMessenger` de Flutter es de toda la app).
    expect(screen.getByText('¡Gracias! Tu reseña ayudará a otros viajeros.')).toBeOnTheScreen();
  });

  test('una reserva que aún no viajó no se puede reseñar', async () => {
    await openReview({ hasDeparted: false });
    expect(screen.getByText('Esta reserva no se puede reseñar')).toBeOnTheScreen();
    expect(screen.getByText('Solo se reseñan los viajes ya realizados que aún no tienen reseña.')).toBeOnTheScreen();
    expect(screen.queryByText('Publicar reseña')).toBeNull();
  });

  test('«Ver mis reservas» desde una reserva no reseñable lleva a la lista', async () => {
    const { r } = await openReview({ status: BookingStatus.cancelled });

    await tap('Ver mis reservas');

    expect(r.getPathname()).toBe('/reservas');
  });

  test('una reserva inexistente muestra el error, no una pantalla vacía', async () => {
    await openReview({ url: '/resena/nope' });
    expect(screen.getByText('No pudimos cargar la reserva')).toBeOnTheScreen();
    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
    expect(screen.getByText('Ver mis reservas')).toBeOnTheScreen();
    expect(screen.queryByText('Publicar reseña')).toBeNull();
  });

  test('desde «Mis reservas», la reserva adelantada evita volver a pedirla', async () => {
    const { r, bookings } = await openReview({ url: '/reservas' });
    await tap('Historial (1)');

    await tap('Reseñar');

    expect(r.getPathname()).toBe('/resena/res-1');
    expect(publishButton()).toBeOnTheScreen();
    expect(bookings.bookingQueries).toEqual([]);
  });

  test('al volver de la reseña «Mis reservas» se recarga', async () => {
    const { r, bookings } = await openReview({ url: '/reservas' });
    await tap('Historial (1)');
    expect(bookings.listQueries).toBe(1);

    await tap('Reseñar');
    await tap('Publicar reseña');

    expect(r.getPathname()).toBe('/reservas');
    expect(bookings.listQueries).toBe(2);
  });

  test('la ruta vieja /resena (sin id) lleva a «Mis reservas»', async () => {
    const { r } = await openReview({ url: '/resena' });
    expect(r.getPathname()).toBe('/reservas');
  });
});

describe('teclado', () => {
  // SDK 58: Android es edge-to-edge y la ventana NO se achica con el teclado. Sin `padding` el
  // teclado tapaba el comentario y «Publicar reseña». iOS emite `keyboardWill*`; Android, SOLO
  // `keyboardDid*` (y a esos escucha el KeyboardAvoidingView en cada plataforma).
  test.each([
    ['ios', 'keyboardWillShow'],
    ['android', 'keyboardDidShow'],
  ] as const)('en %s el formulario deja lugar al teclado (padding abajo)', async (os, event) => {
    const originalOS = Platform.OS;
    const listeners = new Map<string, ((e: KeyboardEvent) => void)[]>();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, listener: (e: KeyboardEvent) => void) => {
      listeners.set(name, [...(listeners.get(name) ?? []), listener]);
      return { remove: () => {} };
    }) as never);
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
    try {
      await openReview();
      const container = screen.getByTestId('review-keyboard');
      // Ocupa toda la ventana (0..800) y el teclado empieza en y = 500: tapa 300 px.
      await fireEvent(container, 'layout', {
        persist: () => {},
        nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } },
      });
      await act(async () => {
        for (const listener of listeners.get(event) ?? []) {
          listener({ endCoordinates: { screenX: 0, screenY: 500, width: 400, height: 300 } } as KeyboardEvent);
        }
      });

      expect(StyleSheet.flatten(screen.getByTestId('review-keyboard').props.style).paddingBottom).toBe(300);
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, get: () => originalOS });
      jest.restoreAllMocks();
    }
  });
});

test('abierta en frío (sin historial), «Volver» lleva a Mis reservas en vez de dejarla sin salida', async () => {
  const { r } = await openReview();
  await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
  await settle();
  expect(r.getPathname()).toBe('/reservas');
});
