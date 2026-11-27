import { screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import { Appear, appearEntering, appearTiming, Stagger } from '@/ui/components/motion';

import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { renderWithTheme } from '../../support/render-with-theme';

/**
 * Entradas escalonadas (S2/S4): opacidad + desplazamiento con la curva enfática, 60 ms por ítem
 * (50 en listas densas) con tope en el quinto. Son `entering` de Reanimated: en Jest las animaciones
 * de layout no corren (R3 del plan), así que se prueba el plan de la entrada (función pura), la
 * animación que arma y el estado final.
 */
describe('appearTiming', () => {
  it('demora por índice con tope en el quinto (60 ms), y la duración/distancia de la entrada', () => {
    const delays = [0, 1, 2, 5, 6, 12].map((index) => appearTiming({ index }, false)?.delay);
    expect(delays).toEqual([0, 60, 120, 300, 300, 300]);
    expect(appearTiming({ index: 0 }, false)).toEqual({ delay: 0, duration: 640, distance: 18 });
    expect(appearTiming({ index: 1, entrance: 'list' }, false)).toEqual({ delay: 60, duration: 420, distance: 12 });
  });

  it('paso propio (50 en agencias) y demora base (la confirmación arranca a los 380 ms)', () => {
    expect(appearTiming({ index: 3, entrance: 'agencies', step: 50 }, false)?.delay).toBe(150);
    expect(appearTiming({ index: 2, entrance: 'confirmation', delay: 380 }, false)).toEqual({
      delay: 500,
      duration: 620,
      distance: 16,
    });
  });

  it('con reduce motion no hay entrada: ni demora ni movimiento', () => {
    expect(appearTiming({ index: 4 }, true)).toBeNull();
    expect(appearTiming({ index: 0, delay: 380 }, true)).toBeNull();
  });
});

describe('appearEntering', () => {
  const values = { targetOriginX: 0, targetOriginY: 0, targetWidth: 100, targetHeight: 40 } as never;

  it('arranca transparente y 18 px abajo, y anima opacidad y desplazamiento', () => {
    const animation = appearEntering({ delay: 60, duration: 640, distance: 18 }, 'below')(values);
    expect(animation.initialValues).toEqual({ opacity: 0, transform: [{ translateY: 18 }] });
    expect(Object.keys(animation.animations).sort()).toEqual(['opacity', 'transform']);
  });

  it('de costado: desde la derecha (+x) o desde la izquierda (−x)', () => {
    const timing = { delay: 0, duration: 420, distance: 18 };
    expect(appearEntering(timing, 'right')(values).initialValues).toEqual({ opacity: 0, transform: [{ translateX: 18 }] });
    expect(appearEntering(timing, 'left')(values).initialValues).toEqual({ opacity: 0, transform: [{ translateX: -18 }] });
  });
});

describe('Appear y Stagger', () => {
  it('Appear pinta a sus hijos (estado final visible)', async () => {
    await renderWithTheme(
      <Appear index={2} testID="block">
        <Text>Salen el domingo</Text>
      </Appear>,
    );
    expect(screen.getByText('Salen el domingo')).toBeVisible();
    expect(StyleSheet.flatten(screen.getByTestId('block').props.style)?.opacity ?? 1).toBe(1);
  });

  it('Stagger envuelve a cada hijo en orden', async () => {
    await renderWithTheme(
      <Stagger entrance="list">
        <Text>Primero</Text>
        <Text>Segundo</Text>
        {null}
        <Text>Tercero</Text>
      </Stagger>,
    );
    expect(screen.getAllByText(/Primero|Segundo|Tercero/).map((el) => el.props.children)).toEqual([
      'Primero',
      'Segundo',
      'Tercero',
    ]);
  });

  it('con reduce motion Stagger pinta todo de una (sin entrada)', async () => {
    enableReduceMotion();
    await renderWithTheme(
      <Stagger>
        <Text>Uno</Text>
        <Text>Dos</Text>
      </Stagger>,
    );
    await settleReduceMotion();
    expect(screen.getByText('Uno')).toBeVisible();
    expect(screen.getByText('Dos')).toBeVisible();
  });
});
