import { screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Review, ReviewReply, utcDate } from '@/core';
import { ReviewItem } from '@/features/plan/components/ReviewItem';
import { contrastRatio, darkPalette, lightPalette } from '@/ui/theme';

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
  return new Review({
    id: 'r1',
    bookingId: 'b-r1',
    planId: 'plan-1',
    travelerId: 'v-1',
    rating: 5,
    createdAt: utcDate(2026, 10, 25, 15),
    travelerName: 'Ana',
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
