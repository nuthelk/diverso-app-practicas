import { fireEvent, screen, within } from '@testing-library/react-native';

import { EMOJI_EXPERIENCE_CATEGORY, ExperienceCategory } from '@/core';
import { CategoryTile, PlanListCard } from '@/ui/components/plan';
import { darkPalette, lightPalette } from '@/ui/theme';

import { BUCKET_CARD_PHOTO, BUCKET_PHOTO } from '../../../support/plan-photo-urls';
import { advanceTime, animatedTransform } from '../../../support/reanimated';
import { renderWithTheme } from '../../support/render-with-theme';
import { cardPlan, NBSP, styleOf, wednesday } from './plan-fixtures';

const mockOpenPlan = jest.fn();
jest.mock('@/features/plan/navigation/open-plan', () => ({
  ...jest.requireActual('@/features/plan/navigation/open-plan'),
  useOpenPlan: () => mockOpenPlan,
}));

beforeEach(() => mockOpenPlan.mockClear());

const TITLE = 'Fin de semana en Guatapé — 2 días';
/** El botón de la tarjeta: su nombre empieza por el título (`planAccessibilityLabel`). */
const openButton = () => screen.getByRole('button', { name: new RegExp(`^${TITLE}, `) });

const palettes = [
  ['claro', 'light', lightPalette],
  ['oscuro', 'dark', darkPalette],
] as const;

/** Tarjeta de lista de `FinalPlanesAgencia` (también la de los resultados de Explorar, T7). */
describe('PlanListCard (ancho completo, foto 168)', () => {
  it('muestra la próxima salida reservable con sus cupos, título, lugar y duración, puntaje y precio', async () => {
    await renderWithTheme(<PlanListCard plan={cardPlan()} />);
    expect(screen.getByText('dom, 29 nov: 22 cupos')).toBeTruthy();
    expect(screen.getByText(TITLE)).toBeTruthy();
    expect(screen.getByText('Guatapé, 2 días / 1 noche')).toBeTruthy();
    expect(screen.getByText('4.5 (6)')).toBeTruthy();
    expect(styleOf(screen.getByText(`$${NBSP}475.000`))).toMatchObject({ fontSize: 17, fontFamily: 'Manrope_800ExtraBold' });
  });

  it('en los planes de una agencia solo va la duración (el lugar es el de la agencia)', async () => {
    await renderWithTheme(<PlanListCard plan={cardPlan()} variant="agency" />);
    expect(screen.getByText('2 días / 1 noche')).toBeTruthy();
    expect(screen.queryByText(/Guatapé,/)).toBeNull();
  });

  it('puede mostrar otra salida', async () => {
    await renderWithTheme(<PlanListCard plan={cardPlan()} departure={wednesday} />);
    expect(screen.getByText('mié, 2 dic: 23 cupos')).toBeTruthy();
  });

  it('sin reseñas: «Nueva»; sin salidas reservables: sin insignia', async () => {
    await renderWithTheme(<PlanListCard plan={cardPlan({ reviewsCount: 0, dates: [] })} />);
    expect(screen.getByText('Nueva')).toBeTruthy();
    expect(screen.queryByTestId('spots-badge')).toBeNull();
  });

  it.each(palettes)('medidas y colores (%s): relleno 8, radio 26, borde `border`; foto de 168 con radio 20', async (_n, mode, p) => {
    await renderWithTheme(<PlanListCard plan={cardPlan()} />, { mode });
    const card = styleOf(screen.getByTestId('plan-list-card-plan-1'));
    expect(card).toMatchObject({ padding: 8, borderRadius: 26, borderWidth: 1, borderColor: p.border, backgroundColor: p.surface });
    expect(card.width).toBeUndefined();
    expect(styleOf(screen.getByTestId('plan-list-card-plan-1-photo'))).toMatchObject({ height: 168, borderRadius: 20, overflow: 'hidden' });
    expect(styleOf(screen.getByText(TITLE))).toMatchObject({ fontSize: 16, lineHeight: 21, color: p.ink });
    expect(styleOf(screen.getByText('4.5 (6)')).fontFamily).toBe('Manrope_800ExtraBold');
  });

  it('el lector la nombra con lo que muestra, con la salida y sus cupos (T21)', async () => {
    const view = await renderWithTheme(<PlanListCard plan={cardPlan()} />);
    const summary = 'Guatapé, 2 días / 1 noche, puntaje 4.5 con 6 reseñas, $ 475.000 por persona';
    expect(openButton().props.accessibilityLabel).toBe(`${TITLE}, ${summary}, dom, 29 nov: 22 cupos`);

    await view.unmount();
    await renderWithTheme(<PlanListCard plan={cardPlan({ reviewsCount: 0, dates: [] })} variant="agency" />);
    expect(openButton().props.accessibilityLabel).toBe(
      `${TITLE}, Guatapé, 2 días / 1 noche, nueva, sin reseñas todavía, $ 475.000 por persona`,
    );
  });

  it('tocarla abre la ficha desde la foto y se achica a .985 (lista)', async () => {
    jest.useFakeTimers();
    try {
      await renderWithTheme(<PlanListCard plan={cardPlan()} />);
      await fireEvent(openButton(), 'pressIn');
      await advanceTime(300);
      expect(animatedTransform(openButton(), 'scale')).toBeCloseTo(0.985, 5);
      await fireEvent.press(openButton());
      const [plan, photoRef] = mockOpenPlan.mock.calls[0] as [{ id: string; mainPhoto: string | null }, { current: { props: { testID?: string } } | null }];
      expect(plan.id).toBe('plan-1');
      expect(photoRef.current?.props.testID).toBe('plan-list-card-plan-1-photo');
      expect(plan.mainPhoto).toBe('https://fotos.test/penol.jpg');
    } finally {
      jest.useRealTimers();
    }
  });

  it('comparar (resultados de Explorar): botón hermano que no abre la ficha', async () => {
    const toggle = jest.fn();
    const plan = cardPlan();
    await renderWithTheme(<PlanListCard plan={plan} onToggleCompare={toggle} />);
    expect(within(openButton()).queryByRole('button', { name: `Agregar a comparar: ${TITLE}` })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: `Agregar a comparar: ${TITLE}` }));
    expect(toggle).toHaveBeenCalledWith(plan);
    expect(mockOpenPlan).not.toHaveBeenCalled();
  });

  it('sin `onToggleCompare` no hay botón de comparar (como el mockup de la agencia)', async () => {
    await renderWithTheme(<PlanListCard plan={cardPlan()} variant="agency" />);
    expect(screen.queryByRole('button', { name: /comparar/ })).toBeNull();
  });
});

/** Mosaico de «Explora por categoría» (`FinalExplorar`): 140 × 100, degradado y etiqueta. */
describe('CategoryTile', () => {
  it('botón con el nombre de la categoría: tocarlo la elige', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<CategoryTile category={ExperienceCategory.adventure} photo="https://fotos.test/parapente.jpg" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Aventura' }));
    expect(onPress).toHaveBeenCalledWith(ExperienceCategory.adventure);
    expect(screen.getByTestId('plan-photo-image').props.source).toEqual([{ uri: 'https://fotos.test/parapente.jpg' }]);
  });

  it.each(palettes)('medidas (%s): 140 × 100, radio 20, degradado hacia `photoBadge` y etiqueta blanca 15/800', async (_n, mode, p) => {
    await renderWithTheme(<CategoryTile category={ExperienceCategory.gastronomy} photo={null} onPress={() => {}} />, { mode });
    expect(styleOf(screen.getByRole('button', { name: 'Gastronomía' }))).toMatchObject({
      width: 140,
      height: 100,
      borderRadius: 20,
      overflow: 'hidden',
    });
    expect(String(styleOf(screen.getByTestId('category-tile-scrim')).backgroundImage)).toBe(
      `linear-gradient(180deg, rgba(16, 38, 29, 0) 30%, ${p.photoBadge} 100%)`,
    );
    expect(styleOf(screen.getByText('Gastronomía'))).toMatchObject({
      fontSize: 15,
      fontFamily: 'Manrope_800ExtraBold',
      color: '#FFFFFF',
      position: 'absolute',
      left: 12,
      bottom: 10,
    });
  });

  it('sin foto: el emoji de la categoría', async () => {
    await renderWithTheme(<CategoryTile category={ExperienceCategory.urban} photo={null} onPress={() => {}} />);
    expect(screen.getByText(EMOJI_EXPERIENCE_CATEGORY.urbano, { includeHiddenElements: true })).toBeTruthy();
  });

  it('en un carril se achica a .97 al presionar', async () => {
    jest.useFakeTimers();
    try {
      await renderWithTheme(<CategoryTile category={ExperienceCategory.relax} photo={null} onPress={() => {}} />);
      const tile = screen.getByRole('button', { name: 'Relax' });
      await fireEvent(tile, 'pressIn');
      await advanceTime(300);
      expect(animatedTransform(tile, 'scale')).toBeCloseTo(0.97, 5);
    } finally {
      jest.useRealTimers();
    }
  });
});

/** Qué copia de la foto baja cada una: la de lista va a todo el ancho; el mosaico mide 140 × 100. */
describe('copia de la foto en la tarjeta de lista y el mosaico', () => {
  const sourceOf = () => screen.getByTestId('plan-photo-image').props.source as unknown;

  it('tarjeta de lista (ancho completo): la principal', async () => {
    await renderWithTheme(<PlanListCard plan={cardPlan({ photos: [BUCKET_PHOTO] })} />);
    expect(sourceOf()).toEqual([{ uri: BUCKET_PHOTO }]);
  });

  it('mosaico de categoría (140 × 100): la copia de 640', async () => {
    await renderWithTheme(<CategoryTile category={ExperienceCategory.nature} photo={BUCKET_PHOTO} onPress={() => {}} />);
    expect(sourceOf()).toEqual([{ uri: BUCKET_CARD_PHOTO }]);
  });
});
