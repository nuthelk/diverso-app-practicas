import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo, Dimensions, StyleSheet, Text } from 'react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { BottomSheet, SHEET_DISMISS_DISTANCE, shouldDismissSheet } from '@/ui/components/motion';
import { darkPalette, lightPalette, type ThemeMode } from '@/ui/theme';

import { advanceTime, animatedTransform, getAnimatedStyle } from '../../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { renderWithTheme } from '../../support/render-with-theme';

/**
 * Hojas inferiores (D-c; `FinalReservaDetalle`, `FinalPerfil`, `FinalPlan`, `FinalFiltros`): velo
 * `scrim` que se funde en 240 ms, hoja `surface` con asa y título 22/800 que sube desde
 * `translateY(100%)` en 520 ms con `cubic-bezier(.3,1.2,.5,1)` («Elige la fecha»: 460 ms y
 * `(.3,1.12,.5,1)`). Se cierra con el velo, con el back de Android (`onRequestClose`) y arrastrando
 * hacia abajo pasado el umbral; es un diálogo modal y el foco va al título.
 */
type TreeNode = { type: unknown; props: Record<string, unknown>; parent: TreeNode | null };

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

function ancestors(el: TreeNode) {
  const list: TreeNode[] = [];
  for (let p = el.parent; p; p = p.parent) list.push(p);
  return list;
}

const sheet = () => screen.getByTestId('sheet');
const translateY = () => animatedTransform(sheet(), 'translateY') ?? 0;
/**
 * El velo es hermano de un diálogo `aria-modal`: para un lector de pantalla en iOS no existe (se cierra
 * con el gesto de escape o con el back de Android), así que las pruebas lo buscan con los ocultos.
 */
const scrim = () => screen.getByTestId('sheet-scrim', { includeHiddenElements: true });
const scrimOpacity = () => (getAnimatedStyle(screen.getByTestId('sheet-scrim-fade', { includeHiddenElements: true })).opacity as number | undefined) ?? 1;
const contentStyle = () => StyleSheet.flatten(screen.getByTestId('sheet-content').props.contentContainerStyle as never) as Record<string, unknown>;
const modalOf = () => ancestors(sheet() as unknown as TreeNode).find((n) => n.type === 'Modal')!;

function Harness({
  initiallyOpen = true,
  onClose,
  onClosed,
  ...props
}: Partial<Parameters<typeof BottomSheet>[0]> & { initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <>
      <Text onPress={() => setOpen(true)}>Abrir</Text>
      <BottomSheet
        testID="sheet"
        title="¿Cancelar reserva?"
        dismissLabel="Mantener la reserva"
        {...props}
        visible={open}
        onClose={() => {
          onClose?.();
          setOpen(false);
        }}
        onClosed={onClosed}
      >
        <Text>La reserva DIV-FUT01 se cancelará.</Text>
      </BottomSheet>
    </>
  );
}

async function renderSheet(props: Parameters<typeof Harness>[0] = {}, mode: ThemeMode = 'light') {
  return renderWithTheme(<Harness {...props} />, { mode });
}

/**
 * Mide la hoja (en Jest no hay layout): 400 de alto. Y deja pasar un cuadro: un shared value escrito
 * desde JS llega al estilo animado en el cuadro siguiente.
 */
async function layoutSheet(height = 400) {
  await fireEvent(sheet(), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height } } });
  await advanceTime(16);
}

/**
 * Arrastra la cabecera y suelta. `scheduleOnRN` usa `queueMicrotask`, que los temporizadores falsos de
 * Jest también controlan: se vacía con `advanceTimersByTime(0)`.
 */
async function drag(translationY: number, velocityY = 0) {
  await act(async () => {
    fireGestureHandler(getByGestureTestId('sheet-drag'), [
      { translationY: translationY / 2, velocityY },
      { translationY, velocityY },
    ]);
    jest.advanceTimersByTime(0);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(AccessibilityInfo.sendAccessibilityEvent).mockClear();
});
afterEach(() => jest.useRealTimers());

describe('shouldDismissSheet', () => {
  it('cierra pasado el umbral (un cuarto de la hoja, como mucho 120) o con un tirón hacia abajo', () => {
    expect(SHEET_DISMISS_DISTANCE).toBe(120);
    expect(shouldDismissSheet({ translationY: 101, velocityY: 0, height: 400 })).toBe(true);
    expect(shouldDismissSheet({ translationY: 99, velocityY: 0, height: 400 })).toBe(false);
    expect(shouldDismissSheet({ translationY: 121, velocityY: 0, height: 800 })).toBe(true);
    expect(shouldDismissSheet({ translationY: 119, velocityY: 0, height: 800 })).toBe(false);
    expect(shouldDismissSheet({ translationY: 30, velocityY: 1200, height: 400 })).toBe(true);
    // Un tirón hacia arriba (o sin moverse) no cierra.
    expect(shouldDismissSheet({ translationY: 0, velocityY: 1500, height: 400 })).toBe(false);
    expect(shouldDismissSheet({ translationY: 30, velocityY: -1200, height: 400 })).toBe(false);
  });
});

describe('BottomSheet', () => {
  it('es un diálogo modal con asa, título 22/800 (encabezado) y el contenido', async () => {
    await renderSheet();
    expect(sheet().props).toMatchObject({ role: 'dialog', 'aria-modal': true });
    const title = screen.getByRole('header', { name: '¿Cancelar reserva?' });
    expect(styleOf(title)).toMatchObject({ fontSize: 22, fontFamily: 'Manrope_800ExtraBold' });
    expect(screen.getByText('La reserva DIV-FUT01 se cancelará.')).toBeOnTheScreen();
    expect(styleOf(screen.getByTestId('sheet-handle', { includeHiddenElements: true }))).toMatchObject({
      width: 40,
      height: 5,
      borderRadius: 3,
    });
  });

  it('el Modal es transparente, sin animación propia y de borde a borde (edge-to-edge)', async () => {
    await renderSheet();
    expect(modalOf().props).toMatchObject({
      transparent: true,
      animationType: 'none',
      statusBarTranslucent: true,
      navigationBarTranslucent: true,
    });
  });

  it('sube desde abajo en 520 ms con el resorte de las hojas y el velo se funde en 240 ms', async () => {
    await renderSheet();
    await layoutSheet(400);
    // Primer cuadro: arranca abajo, fuera de la pantalla (la curva sube rápido al principio).
    expect(translateY()).toBeGreaterThan(300);
    expect(scrimOpacity()).toBeLessThan(0.1);

    await advanceTime(120);
    expect(translateY()).toBeGreaterThan(0);
    expect(translateY()).toBeLessThan(400);
    await advanceTime(140);
    expect(scrimOpacity()).toBeCloseTo(1, 5);

    await advanceTime(300);
    expect(translateY()).toBeCloseTo(0, 3);
  });

  it('el resorte se pasa un poco del final y vuelve (rebase del cubic-bezier)', async () => {
    await renderSheet();
    await layoutSheet(400);
    let lowest = Infinity;
    for (let t = 0; t < 540; t += 16) {
      await advanceTime(16);
      lowest = Math.min(lowest, translateY());
    }
    expect(lowest).toBeLessThan(-1);
    expect(translateY()).toBeCloseTo(0, 3);
  });

  it('«Elige la fecha» usa su curva: 460 ms', async () => {
    await renderSheet({ motion: 'dateSheet' });
    await layoutSheet(400);
    await advanceTime(470);
    expect(translateY()).toBeCloseTo(0, 3);
  });

  it('al terminar de subir, el foco del lector de pantalla va al título', async () => {
    await renderSheet();
    expect(AccessibilityInfo.sendAccessibilityEvent).not.toHaveBeenCalled();
    await advanceTime(560);
    expect(AccessibilityInfo.sendAccessibilityEvent).toHaveBeenCalledTimes(1);
    expect(AccessibilityInfo.sendAccessibilityEvent).toHaveBeenCalledWith(expect.anything(), 'focus');
  });

  it('tocar el velo cierra: baja, y al terminar se desmonta y avisa `onClosed`', async () => {
    const onClose = jest.fn();
    const onClosed = jest.fn();
    await renderSheet({ onClose, onClosed });
    await layoutSheet(400);
    await advanceTime(560);

    expect(scrim().props).toMatchObject({ accessibilityRole: 'button', accessibilityLabel: 'Mantener la reserva' });
    await fireEvent.press(scrim());
    expect(onClose).toHaveBeenCalledTimes(1);
    await advanceTime(200);
    expect(translateY()).toBeGreaterThan(0);
    expect(onClosed).not.toHaveBeenCalled();

    await advanceTime(400);
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('sheet')).toBeNull();
  });

  it('el gesto de escape de VoiceOver cierra la hoja', async () => {
    const onClose = jest.fn();
    await renderSheet({ onClose });
    await fireEvent(sheet(), 'accessibilityEscape');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('el back de Android (`onRequestClose`) cierra la hoja, no la pantalla', async () => {
    const onClose = jest.fn();
    await renderSheet({ onClose });
    await advanceTime(560);
    await fireEvent(modalOf() as never, 'requestClose');
    expect(onClose).toHaveBeenCalledTimes(1);
    await advanceTime(600);
    expect(screen.queryByTestId('sheet')).toBeNull();
  });

  it('arrastrar hacia abajo la sigue con el dedo; soltar antes del umbral la devuelve y no cierra', async () => {
    const onClose = jest.fn();
    await renderSheet({ onClose });
    await layoutSheet(400);
    await advanceTime(560);

    await drag(60);
    // Al soltar vuelve con un resorte: al principio sigue cerca de donde la soltaron.
    expect(translateY()).toBeGreaterThan(20);
    await advanceTime(800);
    expect(onClose).not.toHaveBeenCalled();
    expect(translateY()).toBeCloseTo(0, 1);
    expect(screen.getByTestId('sheet')).toBeOnTheScreen();
  });

  it('soltar pasado el umbral cierra con la velocidad del gesto y se desmonta', async () => {
    const onClose = jest.fn();
    const onClosed = jest.fn();
    await renderSheet({ onClose, onClosed });
    await layoutSheet(400);
    await advanceTime(560);

    await drag(160, 600);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(translateY()).toBeGreaterThanOrEqual(150);
    await advanceTime(1000);
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('sheet')).toBeNull();
  });

  it('un tirón rápido hacia abajo cierra aunque sea corto', async () => {
    const onClose = jest.fn();
    await renderSheet({ onClose });
    await layoutSheet(400);
    await advanceTime(560);
    await drag(40, 1500);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('arrastrar hacia arriba no la despega del borde', async () => {
    await renderSheet();
    await layoutSheet(400);
    await advanceTime(560);
    await drag(-80);
    await advanceTime(16);
    expect(translateY()).toBeCloseTo(0, 3);
  });

  it('con reduce motion aparece y se va sin traslación ni fundido', async () => {
    enableReduceMotion();
    const onClosed = jest.fn();
    await renderSheet({ initiallyOpen: false, onClosed });
    await settleReduceMotion();

    await fireEvent.press(screen.getByText('Abrir'));
    await layoutSheet(400);
    expect(translateY()).toBe(0);
    expect(scrimOpacity()).toBe(1);

    await fireEvent.press(scrim());
    await act(async () => {});
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('sheet')).toBeNull();
  });

  it('cerrada no pinta nada; al abrirla sube', async () => {
    await renderSheet({ initiallyOpen: false });
    expect(screen.queryByTestId('sheet')).toBeNull();
    await fireEvent.press(screen.getByText('Abrir'));
    expect(screen.getByTestId('sheet')).toBeOnTheScreen();
    await layoutSheet(400);
    // Primer cuadro: arranca abajo, fuera de la pantalla (la curva sube rápido al principio).
    expect(translateY()).toBeGreaterThan(300);
  });

  it.each([
    ['claro', 'light', lightPalette],
    ['oscuro', 'dark', darkPalette],
  ] as const)('colores (%s): hoja `surface`, asa `handle`, velo `scrim`, título `ink`', async (_n, mode, p) => {
    await renderSheet({}, mode);
    expect(styleOf(sheet())).toMatchObject({ backgroundColor: p.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28 });
    expect(styleOf(screen.getByTestId('sheet-handle', { includeHiddenElements: true })).backgroundColor).toBe(p.handle);
    expect(styleOf(scrim()).backgroundColor).toBe(p.scrim);
    expect(styleOf(screen.getByRole('header', { name: '¿Cancelar reserva?' })).color).toBe(p.ink);
  });

  it('sin pie: 28 abajo, o 16 + el inset inferior cuando es mayor que 12', async () => {
    await renderSheet();
    expect(contentStyle().paddingBottom).toBe(28);
  });

  it('con inset inferior (barra de gestos) el contenido lo respeta', async () => {
    await renderWithTheme(
      <SafeAreaInsetsContext.Provider value={{ top: 24, left: 0, right: 0, bottom: 34 }}>
        <Harness />
      </SafeAreaInsetsContext.Provider>,
    );
    expect(contentStyle().paddingBottom).toBe(50);
  });

  it('con pie fijo («Limpiar / Aplicar»), el pie va fuera del scroll y el contenido no repite el inset', async () => {
    await renderSheet({ footer: <Text testID="footer">Aplicar filtros</Text> });
    const footer = screen.getByTestId('footer') as unknown as TreeNode;
    expect(ancestors(footer).some((n) => n.type === 'RCTScrollView')).toBe(false);
    expect(contentStyle().paddingBottom).toBe(16);
  });

  it('alto máximo: por defecto la ventana menos el inset superior y 24 de aire; o el que se pida', async () => {
    const { unmount } = await renderSheet();
    expect(styleOf(sheet()).maxHeight).toBe(Dimensions.get('window').height - 24 - 24);
    await unmount();
    await renderSheet({ maxHeight: 640 });
    expect(styleOf(sheet()).maxHeight).toBe(640);
  });

  it('con teclado, sube con `behavior="padding"` (también en Android)', async () => {
    await renderSheet();
    expect(styleOf(screen.getByTestId('sheet-keyboard'))).toHaveProperty('paddingBottom');
  });

  it('subtítulo y acción de la cabecera (el «Cerrar» de Filtros)', async () => {
    await renderSheet({
      subtitle: 'Salidas disponibles de este plan, con sus cupos',
      headerAction: <Text accessibilityRole="button">Cerrar</Text>,
    });
    expect(screen.getByText('Salidas disponibles de este plan, con sus cupos')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeOnTheScreen();
  });
});
