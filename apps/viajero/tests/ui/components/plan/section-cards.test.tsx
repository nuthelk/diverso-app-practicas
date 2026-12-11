import { fireEvent, screen, within } from '@testing-library/react-native';

import { ExperienceCategory, Agency, VerificationStatus } from '@/core';
import { PlanCompactCard, PlanRailCard, PlanWideCard } from '@/ui/components/plan';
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
/** Lo que el lector dice de la tarjeta: su nombre accesible (tapa los textos de adentro). */
const spokenName = () => openButton().props.accessibilityLabel as string;

/**
 * `openPlan` recibe el plan entero (la ficha lo pinta de una, L28; su foto es la de la tarjeta) y el
 * ref del `View` de la foto (T10 lo mide con `measureInWindow`).
 */
function expectOpenedFromPhoto(photoTestID: string) {
  expect(mockOpenPlan).toHaveBeenCalledTimes(1);
  const [plan, photoRef] = mockOpenPlan.mock.calls[0] as [
    { id: string; mainPhoto: string | null },
    { current: { props: { testID?: string; collapsable?: boolean } } | null },
  ];
  expect(plan.id).toBe('plan-1');
  expect(plan.mainPhoto).toBe('https://fotos.test/penol.jpg');
  expect(photoRef.current?.props.testID).toBe(photoTestID);
  // Android aplana los `View` sin estilo propio: sin esto no habría nodo nativo que medir.
  expect(photoRef.current?.props.collapsable).toBe(false);
}

/**
 * Tarjetas de los carriles de `FinalExplorar` (y la del carril de `FinalAgencia`): medidas, textos
 * con datos reales del plan, apertura de la ficha y, en la ancha, el botón de comparar hermano.
 */
describe('PlanRailCard («Para este fin de semana», 220 × 260)', () => {
  it('muestra la foto, los cupos de la próxima salida reservable, título, lugar, precio y puntaje', async () => {
    await renderWithTheme(<PlanRailCard plan={cardPlan()} />);
    // La de 2020 ya salió y la del 22 está agotada: la próxima es la del domingo 29.
    expect(screen.getByText('22 cupos')).toBeTruthy();
    expect(screen.getByText(TITLE)).toBeTruthy();
    expect(screen.getByText('Guatapé, 2 días / 1 noche')).toBeTruthy();
    expect(screen.getByText(`$${NBSP}475.000`)).toBeTruthy();
    expect(screen.getByText('4.5 (6)')).toBeTruthy();
    expect(screen.getByTestId('plan-photo-image').props.source).toEqual([{ uri: 'https://fotos.test/penol.jpg' }]);
  });

  it('los cupos pueden ser los de otra salida (la del fin de semana de la sección)', async () => {
    await renderWithTheme(<PlanRailCard plan={cardPlan()} departure={wednesday} />);
    expect(screen.getByText('23 cupos')).toBeTruthy();
    expect(screen.queryByText('22 cupos')).toBeNull();
  });

  it('sin salidas reservables no hay insignia de cupos', async () => {
    await renderWithTheme(<PlanRailCard plan={cardPlan({ dates: [] })} />);
    expect(screen.queryByTestId('spots-badge')).toBeNull();
  });

  it('sin reseñas dice «Nueva» y no un 0.0', async () => {
    await renderWithTheme(<PlanRailCard plan={cardPlan({ reviewsCount: 0, averageRating: 0 })} />);
    expect(screen.getByText('Nueva')).toBeTruthy();
    expect(screen.queryByText(/0\.0/)).toBeNull();
  });

  it('medidas del mockup: 220 de ancho, foto 220 × 260 con radio 22; título 16/800/21', async () => {
    await renderWithTheme(<PlanRailCard plan={cardPlan()} />);
    expect(styleOf(openButton())).toMatchObject({ width: 220, gap: 10 });
    expect(styleOf(screen.getByTestId('plan-rail-card-plan-1-photo'))).toMatchObject({
      width: 220,
      height: 260,
      borderRadius: 22,
      overflow: 'hidden',
    });
    expect(styleOf(screen.getByText(TITLE))).toMatchObject({ fontSize: 16, lineHeight: 21, fontFamily: 'Manrope_800ExtraBold' });
    expect(styleOf(screen.getByText(`$${NBSP}475.000`))).toMatchObject({ fontSize: 16, fontFamily: 'Manrope_800ExtraBold' });
  });

  it('el título reserva dos líneas: en un carril los precios quedan alineados aunque un título sea corto', async () => {
    await renderWithTheme(<PlanRailCard plan={cardPlan()} />);
    expect(styleOf(screen.getByText(TITLE))).toMatchObject({ lineHeight: 21, height: 42 });
  });

  it('en la página de la agencia: foto de 240, sin cupos y solo la duración', async () => {
    await renderWithTheme(<PlanRailCard plan={cardPlan()} variant="agency" />);
    expect(styleOf(screen.getByTestId('plan-rail-card-plan-1-photo'))).toMatchObject({ width: 220, height: 240 });
    expect(screen.queryByTestId('spots-badge')).toBeNull();
    expect(screen.getByText('2 días / 1 noche')).toBeTruthy();
    expect(screen.queryByText(/Guatapé,/)).toBeNull();
  });

  it.each([
    ['claro', 'light', lightPalette],
    ['oscuro', 'dark', darkPalette],
  ] as const)('colores (%s): título y precio `ink`, lugar `muted`', async (_n, mode, p) => {
    await renderWithTheme(<PlanRailCard plan={cardPlan()} />, { mode });
    expect(styleOf(screen.getByText(TITLE)).color).toBe(p.ink);
    expect(styleOf(screen.getByText(`$${NBSP}475.000`)).color).toBe(p.ink);
    expect(styleOf(screen.getByText('Guatapé, 2 días / 1 noche'))).toMatchObject({ color: p.muted, fontSize: 13, fontFamily: 'Manrope_600SemiBold' });
  });

  it('tocarla abre la ficha desde la foto', async () => {
    await renderWithTheme(<PlanRailCard plan={cardPlan()} />);
    await fireEvent.press(openButton());
    expectOpenedFromPhoto('plan-rail-card-plan-1-photo');
  });

  it('el lector la nombra con lo que muestra: título, lugar y duración, puntaje, precio y cupos (T21)', async () => {
    await renderWithTheme(<PlanRailCard plan={cardPlan()} />);
    expect(spokenName()).toBe(
      `${TITLE}, Guatapé, 2 días / 1 noche, puntaje 4.5 con 6 reseñas, $ 475.000 por persona, 22 cupos`,
    );
  });

  it('en la página de la agencia, sin cupos (no hay insignia)', async () => {
    await renderWithTheme(<PlanRailCard plan={cardPlan()} variant="agency" />);
    expect(spokenName()).toBe(`${TITLE}, Guatapé, 2 días / 1 noche, puntaje 4.5 con 6 reseñas, $ 475.000 por persona`);
  });

  it('en un carril se achica a .97 al presionar', async () => {
    jest.useFakeTimers();
    try {
      await renderWithTheme(<PlanRailCard plan={cardPlan()} />);
      await fireEvent(openButton(), 'pressIn');
      await advanceTime(300);
      expect(animatedTransform(openButton(), 'scale')).toBeCloseTo(0.97, 5);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('PlanWideCard («Lo más reservado» y «Mejor calificados», 296)', () => {
  it('con «Verificada RNT»: insignia sobre la foto, lugar y puntaje juntos, precio 17/800', async () => {
    await renderWithTheme(<PlanWideCard plan={cardPlan()} badge="verified" />);
    expect(screen.getByText('Verificada RNT')).toBeTruthy();
    expect(screen.queryByTestId('rating-badge')).toBeNull();
    expect(screen.getByText('Guatapé')).toBeTruthy();
    expect(screen.getByText('4.5 (6)')).toBeTruthy();
    expect(styleOf(screen.getByText(`$${NBSP}475.000`))).toMatchObject({ fontSize: 17, fontFamily: 'Manrope_800ExtraBold' });
  });

  it('la insignia RNT solo sale si la agencia está verificada y con el RNT vigente', async () => {
    const expired = new Agency({
      id: 'ag-2',
      name: 'Otra',
      rntNumber: '1',
      commercialRegistration: '1',
      verificationStatus: VerificationStatus.verified,
      rntValidUntil: new Date(2020, 0, 1),
    });
    await renderWithTheme(<PlanWideCard plan={cardPlan({ agency: expired })} badge="verified" />);
    expect(screen.queryByText('Verificada RNT')).toBeNull();
  });

  it('con el puntaje: insignia «4.5 (6)» sobre la foto y «{lugar}, {duración}» abajo', async () => {
    await renderWithTheme(<PlanWideCard plan={cardPlan()} badge="rating" />);
    expect(within(screen.getByTestId('rating-badge')).getByText('4.5 (6)')).toBeTruthy();
    expect(screen.getByText('Guatapé, 2 días / 1 noche')).toBeTruthy();
    expect(screen.queryByText('Verificada RNT')).toBeNull();
  });

  it.each([
    ['claro', 'light', lightPalette],
    ['oscuro', 'dark', darkPalette],
  ] as const)('medidas y colores (%s): 296, relleno 8, radio 28, borde `border`; foto 278 × 156 radio 20', async (_n, mode, p) => {
    await renderWithTheme(<PlanWideCard plan={cardPlan()} badge="verified" />, { mode });
    expect(styleOf(screen.getByTestId('plan-wide-card-plan-1'))).toMatchObject({
      width: 296,
      padding: 8,
      gap: 10,
      borderRadius: 28,
      borderWidth: 1,
      borderColor: p.border,
      backgroundColor: p.surface,
    });
    expect(styleOf(screen.getByTestId('plan-wide-card-plan-1-photo'))).toMatchObject({
      width: 278,
      height: 156,
      borderRadius: 20,
      overflow: 'hidden',
    });
    const title = screen.getByText(TITLE);
    expect(styleOf(title)).toMatchObject({ fontSize: 16, lineHeight: 21, height: 42, color: p.ink });
    expect(title.props.numberOfLines).toBe(2);
  });

  it('tocarla abre la ficha desde la foto', async () => {
    await renderWithTheme(<PlanWideCard plan={cardPlan()} badge="rating" />);
    await fireEvent.press(openButton());
    expectOpenedFromPhoto('plan-wide-card-plan-1-photo');
  });

  it('el lector dice «verificada RNT» solo cuando la tarjeta muestra la insignia (T21)', async () => {
    const summary = 'Guatapé, 2 días / 1 noche, puntaje 4.5 con 6 reseñas, $ 475.000 por persona';
    let view = await renderWithTheme(<PlanWideCard plan={cardPlan()} badge="verified" />);
    expect(spokenName()).toBe(`${TITLE}, verificada RNT, ${summary}`);

    await view.unmount();
    view = await renderWithTheme(<PlanWideCard plan={cardPlan()} badge="rating" />);
    expect(spokenName()).toBe(`${TITLE}, ${summary}`);

    const expired = new Agency({
      id: 'ag-2',
      name: 'Otra',
      rntNumber: '1',
      commercialRegistration: '1',
      verificationStatus: VerificationStatus.verified,
      rntValidUntil: new Date(2020, 0, 1),
    });
    await view.unmount();
    await renderWithTheme(<PlanWideCard plan={cardPlan({ agency: expired })} badge="verified" />);
    expect(spokenName()).toBe(`${TITLE}, ${summary}`);
  });

  describe('comparar', () => {
    it('el botón es HERMANO de la tarjeta (en web sería <button> en <button>) y no la abre', async () => {
      const toggle = jest.fn();
      const plan = cardPlan();
      await renderWithTheme(<PlanWideCard plan={plan} badge="verified" onToggleCompare={toggle} />);
      expect(within(openButton()).queryByRole('button', { name: `Agregar a comparar: ${TITLE}` })).toBeNull();

      await fireEvent.press(screen.getByRole('button', { name: `Agregar a comparar: ${TITLE}` }));
      expect(toggle).toHaveBeenCalledWith(plan);
      expect(mockOpenPlan).not.toHaveBeenCalled();
    });

    it('va arriba a la derecha de la foto (16 del borde de la tarjeta)', async () => {
      await renderWithTheme(<PlanWideCard plan={cardPlan()} badge="verified" onToggleCompare={() => {}} />);
      expect(styleOf(screen.getByRole('button', { name: `Agregar a comparar: ${TITLE}` }))).toMatchObject({
        position: 'absolute',
        top: 16,
        right: 16,
      });
    });

    it('elegido: «Quitar de comparar» y `selected`', async () => {
      await renderWithTheme(<PlanWideCard plan={cardPlan()} badge="verified" isCompared onToggleCompare={() => {}} />);
      expect(screen.getByRole('button', { name: `Quitar de comparar: ${TITLE}` })).toBeSelected();
    });

    it('sin `onToggleCompare` no hay botón', async () => {
      await renderWithTheme(<PlanWideCard plan={cardPlan()} badge="verified" />);
      expect(screen.queryByRole('button', { name: `Agregar a comparar: ${TITLE}` })).toBeNull();
    });
  });
});

describe('PlanCompactCard («En pocas horas», 296 × 104)', () => {
  const shortPlan = () =>
    cardPlan({
      title: 'El Peñol y malecón — medio día',
      durationText: 'Medio día',
      durationHours: 6,
      priceCop: 119000,
      category: ExperienceCategory.relax,
    });

  it('foto 88, título, «{duración}, {lugar}» y precio; sin puntaje', async () => {
    await renderWithTheme(<PlanCompactCard plan={shortPlan()} />);
    expect(screen.getByText('El Peñol y malecón — medio día')).toBeTruthy();
    expect(screen.getByText('Medio día, Guatapé')).toBeTruthy();
    expect(screen.getByText(`$${NBSP}119.000`)).toBeTruthy();
    expect(screen.queryByText('4.5 (6)')).toBeNull();
  });

  it.each([
    ['claro', 'light', lightPalette],
    ['oscuro', 'dark', darkPalette],
  ] as const)('medidas y colores (%s): 296 × 104, relleno 8, radio 24; foto 88 × 88 radio 18', async (_n, mode, p) => {
    await renderWithTheme(<PlanCompactCard plan={shortPlan()} />, { mode });
    expect(styleOf(screen.getByTestId('plan-compact-card-plan-1'))).toMatchObject({
      width: 296,
      height: 104,
      padding: 8,
      gap: 12,
      borderRadius: 24,
      backgroundColor: p.surface,
      borderColor: p.border,
    });
    expect(styleOf(screen.getByTestId('plan-compact-card-plan-1-photo'))).toMatchObject({ width: 88, height: 88, borderRadius: 18 });
    expect(styleOf(screen.getByText('El Peñol y malecón — medio día'))).toMatchObject({ fontSize: 15, lineHeight: 19, color: p.ink });
    expect(styleOf(screen.getByText('Medio día, Guatapé'))).toMatchObject({ fontSize: 12, color: p.muted });
    expect(styleOf(screen.getByText(`$${NBSP}119.000`))).toMatchObject({ fontSize: 15, fontFamily: 'Manrope_800ExtraBold' });
  });

  it('tocarla abre la ficha desde la foto; el lector la nombra con su resumen (T21)', async () => {
    await renderWithTheme(<PlanCompactCard plan={shortPlan()} />);
    const card = screen.getByRole('button', {
      name: 'El Peñol y malecón — medio día, Guatapé, medio día, puntaje 4.5 con 6 reseñas, $ 119.000 por persona',
    });
    await fireEvent.press(card);
    expectOpenedFromPhoto('plan-compact-card-plan-1-photo');
  });
});

/**
 * Qué copia de la foto baja cada tarjeta: la liviana (640 px) donde la foto mide hasta ~240 de ancho
 * (carril de 220 y miniatura de 88) y la principal en la ancha (278).
 */
describe('copia de la foto en las tarjetas de carril', () => {
  const photoPlan = () => cardPlan({ photos: [BUCKET_PHOTO] });
  const sourceOf = () => screen.getByTestId('plan-photo-image').props.source as unknown;

  it('carril (220 de ancho, en Explorar y en la agencia): la copia de 640', async () => {
    const { rerender } = await renderWithTheme(<PlanRailCard plan={photoPlan()} />);
    expect(sourceOf()).toEqual([{ uri: BUCKET_CARD_PHOTO }]);
    await rerender(<PlanRailCard plan={photoPlan()} variant="agency" />);
    expect(sourceOf()).toEqual([{ uri: BUCKET_CARD_PHOTO }]);
  });

  it('compacta (miniatura de 88): la copia de 640', async () => {
    await renderWithTheme(<PlanCompactCard plan={photoPlan()} />);
    expect(sourceOf()).toEqual([{ uri: BUCKET_CARD_PHOTO }]);
  });

  it('ancha (foto de 278): la principal', async () => {
    await renderWithTheme(<PlanWideCard plan={photoPlan()} badge="rating" />);
    expect(sourceOf()).toEqual([{ uri: BUCKET_PHOTO }]);
  });
});
