import { fireEvent, screen } from '@testing-library/react-native';

import { LOGIN_NOTICE_VISIBLE_MS, LoginNotice } from '@/features/auth/components/LoginNotice';
import { Timings } from '@/ui/theme';

import { advanceTime, getAnimatedStyle } from '../../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { renderWithTheme } from '../../../ui/support/render-with-theme';

/**
 * Aviso de llegada al login (T8): es temporal. Se queda [LOGIN_NOTICE_VISIBLE_MS], se recoge sin
 * dejar un hueco que salte y se desmonta.
 */

const NOTICE = 'Eliminamos tu cuenta y tus datos personales.';
/** Alto que mide la caja en pantalla (en las pruebas no hay layout: se simula). */
const NOTICE_HEIGHT = 72;
const COLLAPSE = Timings.noticeCollapse.duration;

const notice = () => screen.queryByTestId('login-notice');

async function renderNotice() {
  await renderWithTheme(<LoginNotice text={NOTICE} />);
  await fireEvent(screen.getByTestId('login-notice'), 'layout', { nativeEvent: { layout: { height: NOTICE_HEIGHT } } });
}

/**
 * Llega al momento en que el aviso empieza a irse. El temporizador se dispara dentro de
 * `advanceTimersByTime`, pero React aplica el estado al cerrar el `act`: la animación arranca ahí.
 */
async function reachLeaving() {
  await advanceTime(LOGIN_NOTICE_VISIBLE_MS);
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('se queda el tiempo de leerlo y después desaparece solo', async () => {
  await renderNotice();

  await advanceTime(LOGIN_NOTICE_VISIBLE_MS - 100);
  expect(notice()).toBeOnTheScreen();
  expect(getAnimatedStyle(notice()!).opacity).toBe(1);

  await advanceTime(100);
  await advanceTime(COLLAPSE + 50);
  expect(notice()).toBeNull();
});

test('al irse se recoge y se apaga: lo de abajo sube de a poco, sin salto', async () => {
  await renderNotice();

  await reachLeaving();
  await advanceTime(COLLAPSE / 2);
  const style = getAnimatedStyle(notice()!) as { opacity: number; height: number; marginBottom: number };
  expect(style.opacity).toBeGreaterThan(0);
  expect(style.opacity).toBeLessThan(1);
  expect(style.height).toBeGreaterThan(0);
  expect(style.height).toBeLessThan(NOTICE_HEIGHT);
  // El margen negativo se come el `gap` de la tarjeta (10): al desmontarse no queda hueco que saltar.
  expect(style.marginBottom).toBeLessThan(0);
  expect(style.marginBottom).toBeGreaterThan(-10);
});

test('con reduce motion se va de una al cumplirse el tiempo', async () => {
  enableReduceMotion();
  await renderNotice();
  await settleReduceMotion();

  await reachLeaving();
  await advanceTime(50);
  expect(notice()).toBeNull();
});
