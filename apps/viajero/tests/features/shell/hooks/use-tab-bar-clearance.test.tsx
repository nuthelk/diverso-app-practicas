import { renderHook } from '@testing-library/react-native';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import type { ReactNode } from 'react';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import {
  TAB_BAR_BREATHING_ROOM,
  TAB_BAR_HEIGHT,
  TAB_BAR_INSET,
  tabBarBottomOffset,
  tabBarClearance,
  useTabBarClearance,
} from '@/features/shell/hooks/use-tab-bar-clearance';

/**
 * Holgura de la barra de pestañas flotante (D-b): las escenas ocupan toda la pantalla y la barra
 * pasa por encima, así que cada lista deja abajo el alto que informa la barra + su separación del
 * borde + 32 de aire (112 en el mockup: `padding-bottom: 112px` de Explorar, Agencias, Reservas y
 * Perfil).
 */

function inTabs(barHeight: number, bottomInset: number) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <SafeAreaInsetsContext.Provider value={{ top: 0, left: 0, right: 0, bottom: bottomInset }}>
        <BottomTabBarHeightContext.Provider value={barHeight}>{children}</BottomTabBarHeightContext.Provider>
      </SafeAreaInsetsContext.Provider>
    );
  };
}

describe('medidas de la barra (S3)', () => {
  it('píldora de 64, a 16 de los lados y de abajo, 32 de aire', () => {
    expect(TAB_BAR_HEIGHT).toBe(64);
    expect(TAB_BAR_INSET).toBe(16);
    expect(TAB_BAR_BREATHING_ROOM).toBe(32);
  });

  it('la separación inferior es 16 o la zona segura si es mayor', () => {
    expect(tabBarBottomOffset(0)).toBe(16);
    expect(tabBarBottomOffset(12)).toBe(16);
    expect(tabBarBottomOffset(34)).toBe(34);
  });

  it('holgura = alto + separación + aire (112 del mockup sin zona segura)', () => {
    expect(tabBarClearance(64, 0)).toBe(112);
    expect(tabBarClearance(64, 34)).toBe(64 + 34 + 32);
    expect(tabBarClearance(64, 0, 0)).toBe(80);
  });
});

describe('useTabBarClearance', () => {
  it('usa el alto que informó la barra y la zona segura de abajo', async () => {
    const { result } = await renderHook(() => useTabBarClearance(), { wrapper: inTabs(64, 0) });
    expect(result.current).toBe(112);
  });

  it('en un iPhone con barra de inicio (34) la barra sube y la holgura también', async () => {
    const { result } = await renderHook(() => useTabBarClearance(), { wrapper: inTabs(64, 34) });
    expect(result.current).toBe(130);
  });

  it('sigue al alto medido (texto grande, otra densidad)', async () => {
    const { result } = await renderHook(() => useTabBarClearance(), { wrapper: inTabs(70, 0) });
    expect(result.current).toBe(70 + 16 + 32);
  });

  it('con aire 0 da lo que la barra tapa (para lo que se apoya justo sobre ella)', async () => {
    const { result } = await renderHook(() => useTabBarClearance(0), { wrapper: inTabs(64, 0) });
    expect(result.current).toBe(80);
  });

  it('fuera de las pestañas lanza (no hay barra que medir)', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(renderHook(() => useTabBarClearance())).rejects.toThrow(/bottom tab bar height/);
    jest.mocked(console.error).mockRestore();
  });
});
