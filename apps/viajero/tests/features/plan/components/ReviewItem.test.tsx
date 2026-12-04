import { fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { PublicReview, ReviewReply, utcDate } from '@/core';
import { ReviewItem, reviewDateText } from '@/features/plan/components/ReviewItem';
import { contrastRatio, darkPalette, lightPalette } from '@/ui/theme';

import { BUCKET_CARD_PHOTO, BUCKET_PHOTO } from '../../../support/plan-photo-urls';
import { renderWithTheme } from '../../../ui/support/render-with-theme';

/**
 * La respuesta de la agencia debajo de la reseña (solo lectura: el viajero no responde respuestas).
 * La suite corre en Tokio (UTC+9): la fecha se lee en el reloj de Bogotá, no en el del teléfono.
 */

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

const REPLY_TEXT = 'Gracias por venir, Ana. ¡Los esperamos en la próxima salida!';
/** 22:30 del 26 de octubre en Bogotá; en Tokio ya es el 27. */
const REPLIED_AT = utcDate(2026, 10, 27, 3, 30);

function reviewWith(reply: ReviewReply | null, comment: string | null = 'Muy bueno el guía') {
  return new PublicReview({
    id: 'r1',
    planId: 'plan-1',
    planTitle: 'Guatapé y El Peñol',
    rating: 5,
    createdAt: utcDate(2026, 10, 25, 15),
    authorName: 'Ana',
    comment,
    reply,
  });
}

const reply = (overrides: Partial<ConstructorParameters<typeof ReviewReply>[0]> = {}) =>
  new ReviewReply({ text: REPLY_TEXT, createdAt: REPLIED_AT, ...overrides });

const replyBox = () => screen.getByTestId('review-reply');

describe('respuesta de la agencia en la reseña', () => {
  test('sin respuesta no hay recuadro', async () => {
    await renderWithTheme(<ReviewItem review={reviewWith(null)} agencyName="Rutas de Antioquia" />);

    expect(screen.getByText('Muy bueno el guía')).toBeOnTheScreen();
    expect(screen.queryByTestId('review-reply')).toBeNull();
    expect(screen.queryByText(/Respuesta de/)).toBeNull();
  });

  test('con respuesta: «Respuesta de {agencia}», la fecha en Bogotá y el texto, dentro de la tarjeta de la reseña', async () => {
    await renderWithTheme(<ReviewItem review={reviewWith(reply())} agencyName="Rutas de Antioquia" />);

    const box = within(replyBox());
    expect(box.getByText('Respuesta de Rutas de Antioquia')).toBeOnTheScreen();
    expect(box.getByText('26 de octubre de 2026')).toBeOnTheScreen();
    expect(box.getByText(REPLY_TEXT)).toBeOnTheScreen();
    expect(screen.queryByText(/editada/)).toBeNull();
    expect(within(screen.getByTestId('review-item')).getByTestId('review-reply')).toBeOnTheScreen();
  });

  test('editada: la fecha lleva «· editada»', async () => {
    await renderWithTheme(
      <ReviewItem review={reviewWith(reply({ editedAt: utcDate(2026, 10, 28, 14) }))} agencyName="Rutas de Antioquia" />,
    );

    expect(within(replyBox()).getByText('26 de octubre de 2026 · editada')).toBeOnTheScreen();
  });

  test.each([
    ['sin agencia', null],
    ['sin dato', undefined],
    ['nombre en blanco', '   '],
  ])('%s: «Respuesta de la agencia»', async (_case, agencyName) => {
    await renderWithTheme(<ReviewItem review={reviewWith(reply())} agencyName={agencyName} />);

    expect(within(replyBox()).getByText('Respuesta de la agencia')).toBeOnTheScreen();
  });

  test('también va cuando la reseña no tiene comentario', async () => {
    await renderWithTheme(<ReviewItem review={reviewWith(reply(), null)} agencyName="Rutas de Antioquia" />);

    expect(within(replyBox()).getByText(REPLY_TEXT)).toBeOnTheScreen();
  });

  test('una respuesta larga (1000 caracteres) se muestra entera, como el comentario (sin «Ver más»)', async () => {
    const long = 'Gracias por elegirnos. '.repeat(44).slice(0, 1000);
    expect(long).toHaveLength(1000);
    await renderWithTheme(<ReviewItem review={reviewWith(reply({ text: long }))} agencyName="Rutas de Antioquia" />);

    const text = within(replyBox()).getByText(long);
    expect(text.props.numberOfLines).toBeUndefined();
    expect(screen.queryByText('Ver más')).toBeNull();
  });

  describe('accesibilidad', () => {
    test('el lector la lee como un solo grupo: quién responde, cuándo, si se editó y el texto', async () => {
      await renderWithTheme(
        <ReviewItem review={reviewWith(reply({ editedAt: utcDate(2026, 10, 28, 14) }))} agencyName="Rutas de Antioquia" />,
      );

      expect(replyBox().props.accessible).toBe(true);
      expect(replyBox().props.accessibilityLabel).toBe(
        `Respuesta de Rutas de Antioquia, 26 de octubre de 2026, editada: ${REPLY_TEXT}`,
      );
      expect(screen.getByLabelText(`Respuesta de Rutas de Antioquia, 26 de octubre de 2026, editada: ${REPLY_TEXT}`)).toBeOnTheScreen();
    });

    test('sin editar, el grupo no dice «editada»', async () => {
      await renderWithTheme(<ReviewItem review={reviewWith(reply())} agencyName={null} />);

      expect(replyBox().props.accessibilityLabel).toBe(`Respuesta de la agencia, 26 de octubre de 2026: ${REPLY_TEXT}`);
    });

    test('con letra grande nada se recorta: los textos no tienen tope de líneas ni alto fijo y escalan', async () => {
      await renderWithTheme(<ReviewItem review={reviewWith(reply({ editedAt: REPLIED_AT }))} agencyName="Rutas de Antioquia" />);

      const box = within(replyBox());
      for (const text of ['Respuesta de Rutas de Antioquia', '26 de octubre de 2026 · editada', REPLY_TEXT]) {
        const el = box.getByText(text);
        expect(el.props.numberOfLines).toBeUndefined();
        expect(el.props.allowFontScaling).not.toBe(false);
        expect(el.props.maxFontSizeMultiplier).toBeUndefined();
        expect(styleOf(el)).not.toHaveProperty('height');
        expect(styleOf(el)).not.toHaveProperty('maxHeight');
      }
      expect(styleOf(replyBox())).not.toHaveProperty('height');
      expect(styleOf(replyBox())).not.toHaveProperty('maxHeight');
    });
  });

  test.each([
    ['claro', 'light', lightPalette],
    ['oscuro', 'dark', darkPalette],
  ] as const)('colores (%s): recuadro `background` dentro de la tarjeta `surface`, sangrado y con contraste AA', async (_n, mode, p) => {
    await renderWithTheme(<ReviewItem review={reviewWith(reply({ editedAt: REPLIED_AT }))} agencyName="Rutas de Antioquia" />, { mode });

    const box = styleOf(replyBox());
    expect(styleOf(screen.getByTestId('review-item')).backgroundColor).toBe(p.surface);
    expect(box.backgroundColor).toBe(p.background);
    // Subordinada a la reseña: corrida bajo el nombre del autor (avatar 30 + 9 de separación).
    expect(box).toMatchObject({ marginLeft: 39 });

    const heading = styleOf(within(replyBox()).getByText('Respuesta de Rutas de Antioquia'));
    const date = styleOf(within(replyBox()).getByText('26 de octubre de 2026 · editada'));
    const text = styleOf(within(replyBox()).getByText(REPLY_TEXT));
    expect(heading.color).toBe(p.ink);
    expect(date.color).toBe(p.muted);
    expect(text.color).toBe(p.body);
    for (const color of [heading.color, date.color, text.color] as string[]) {
      expect(contrastRatio(color, p.background)).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('el ícono de la agencia es decorativo (el grupo ya dice de quién es)', async () => {
    await renderWithTheme(<ReviewItem review={reviewWith(reply())} agencyName="Rutas de Antioquia" />);

    expect(within(replyBox()).queryByTestId('icon-storefront')).toBeNull();
    expect(within(replyBox()).getByTestId('icon-storefront', { includeHiddenElements: true })).toBeTruthy();
  });
});

/** 3 de diciembre de 2026 al mediodía en Bogotá (el reloj de la suite). */
const NOW = utcDate(2026, 12, 3, 17);

const review = (overrides: Partial<ConstructorParameters<typeof PublicReview>[0]> = {}) =>
  new PublicReview({
    id: 'r1',
    planId: 'plan-7',
    planTitle: 'Guatapé y El Peñol en un día, con almuerzo típico y paseo en lancha',
    planPhotoUrl: 'https://fotos.test/penol.jpg',
    rating: 4,
    createdAt: utcDate(2026, 11, 27, 15),
    authorName: 'Laura V.',
    comment: 'El guía fue lo mejor.',
    ...overrides,
  });

describe('fecha de la reseña', () => {
  beforeEach(() => jest.useFakeTimers({ now: NOW }));
  afterEach(() => jest.useRealTimers());

  test('del año en curso: «27 nov», bajo el nombre del autor, en `muted`', async () => {
    await renderWithTheme(<ReviewItem review={review()} />);

    const date = screen.getByTestId('review-date');
    expect(date).toHaveTextContent('27 nov');
    expect(styleOf(date)).toMatchObject({ fontSize: 12, color: lightPalette.muted });
    expect(screen.getByText('Laura V.')).toBeOnTheScreen();
  });

  test('de otro año, con el año: «27 nov 2025»', async () => {
    await renderWithTheme(<ReviewItem review={review({ createdAt: utcDate(2025, 11, 27, 15) })} />);

    expect(screen.getByTestId('review-date')).toHaveTextContent('27 nov 2025');
  });

  test('el día es el de Bogotá, no el del teléfono (22:00 del 27 en Bogotá es el 28 en Tokio)', async () => {
    await renderWithTheme(<ReviewItem review={review({ createdAt: utcDate(2026, 11, 28, 3) })} />);

    expect(screen.getByTestId('review-date')).toHaveTextContent('27 nov');
  });

  test('reviewDateText: el año se decide con el día de hoy en Bogotá', () => {
    // 31 dic 2026 a las 22:00 en Bogotá: en UTC ya es 2027, pero en Bogotá sigue siendo 2026.
    const lateOnNewYearsEve = utcDate(2027, 1, 1, 3);
    expect(reviewDateText(utcDate(2026, 3, 9, 15), lateOnNewYearsEve)).toBe('9 mar');
    expect(reviewDateText(utcDate(2026, 3, 9, 15), utcDate(2027, 1, 1, 6))).toBe('9 mar 2026');
  });
});

describe('enlace al plan de la reseña', () => {
  beforeEach(() => jest.useFakeTimers({ now: NOW }));
  afterEach(() => jest.useRealTimers());

  test('sin `onOpenPlan` (la ficha del plan) no hay enlace: ya se está en ese plan', async () => {
    await renderWithTheme(<ReviewItem review={review()} />);

    expect(screen.queryByTestId('review-plan-link')).toBeNull();
    expect(screen.queryByText('Reseña del plan')).toBeNull();
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });

  test('con `onOpenPlan`: «Reseña del plan» y el título en una línea, como enlace «Ver el plan {título}»', async () => {
    await renderWithTheme(<ReviewItem review={review()} onOpenPlan={() => {}} />);

    const link = screen.getByRole('link', { name: 'Ver el plan Guatapé y El Peñol en un día, con almuerzo típico y paseo en lancha' });
    expect(link).toBe(screen.getByTestId('review-plan-link'));
    expect(within(link).getByText('Reseña del plan', { includeHiddenElements: true })).toBeTruthy();
    const title = within(link).getByText('Guatapé y El Peñol en un día, con almuerzo típico y paseo en lancha', { includeHiddenElements: true });
    expect(title.props.numberOfLines).toBe(1);
    expect(title.props.ellipsizeMode ?? 'tail').toBe('tail');
    expect(within(link).getByTestId('icon-chevron-right', { includeHiddenElements: true })).toBeTruthy();
    // Va dentro de la tarjeta de la reseña.
    expect(within(screen.getByTestId('review-item')).getByTestId('review-plan-link')).toBeOnTheScreen();
  });

  test('tocarlo abre ese plan', async () => {
    const onOpenPlan = jest.fn();
    await renderWithTheme(<ReviewItem review={review()} onOpenPlan={onOpenPlan} />);

    await fireEvent.press(screen.getByRole('link', { name: /^Ver el plan / }));
    expect(onOpenPlan).toHaveBeenCalledWith('plan-7');
  });

  test('la miniatura de 40 × 40 redondeada con la foto del plan', async () => {
    await renderWithTheme(<ReviewItem review={review()} onOpenPlan={() => {}} />);

    const thumb = screen.getByTestId('review-plan-thumbnail', { includeHiddenElements: true });
    expect(styleOf(thumb)).toMatchObject({ width: 40, height: 40, borderRadius: 10, overflow: 'hidden' });
    expect(within(thumb).getByTestId('review-plan-photo', { includeHiddenElements: true }).props.source).toEqual([
      { uri: 'https://fotos.test/penol.jpg' },
    ]);
  });

  test('sin foto del plan: el reemplazo menta con un ícono (no un hueco)', async () => {
    await renderWithTheme(<ReviewItem review={review({ planPhotoUrl: null })} onOpenPlan={() => {}} />);

    const thumb = screen.getByTestId('review-plan-thumbnail', { includeHiddenElements: true });
    expect(within(thumb).queryByTestId('review-plan-photo', { includeHiddenElements: true })).toBeNull();
    const fallback = within(thumb).getByTestId('review-plan-photo-fallback', { includeHiddenElements: true });
    expect(styleOf(fallback).backgroundColor).toBe(lightPalette.mint);
  });

  test('si la foto no carga, también el reemplazo', async () => {
    await renderWithTheme(<ReviewItem review={review()} onOpenPlan={() => {}} />);

    await fireEvent(screen.getByTestId('review-plan-photo', { includeHiddenElements: true }), 'error', { nativeEvent: { error: 'HTTP 404' } });
    expect(screen.getByTestId('review-plan-photo-fallback', { includeHiddenElements: true })).toBeTruthy();
  });

  test('una foto del bucket: la miniatura baja la copia liviana; si no carga, la principal y después el reemplazo', async () => {
    await renderWithTheme(<ReviewItem review={review({ planPhotoUrl: BUCKET_PHOTO })} onOpenPlan={() => {}} />);
    const photo = () => screen.getByTestId('review-plan-photo', { includeHiddenElements: true });
    const fail = () => fireEvent(photo(), 'error', { nativeEvent: { error: 'HTTP 404' } });

    expect(photo().props.source).toEqual([{ uri: BUCKET_CARD_PHOTO }]);

    await fail();
    expect(photo().props.source).toEqual([{ uri: BUCKET_PHOTO }]);
    expect(screen.queryByTestId('review-plan-photo-fallback', { includeHiddenElements: true })).toBeNull();

    await fail();
    expect(screen.getByTestId('review-plan-photo-fallback', { includeHiddenElements: true })).toBeTruthy();
  });

  test('con respuesta de la agencia, el enlace va antes que la respuesta', async () => {
    const reply = new ReviewReply({ text: 'Gracias, Laura.', createdAt: utcDate(2026, 11, 28, 15) });
    await renderWithTheme(<ReviewItem review={review({ reply })} agencyName="Rutas" onOpenPlan={() => {}} />);

    const ids = screen
      .getAllByTestId(/^review-(plan-link|reply)$/)
      .map((el) => el.props.testID as string);
    expect(ids).toEqual(['review-plan-link', 'review-reply']);
  });
});
