import { act } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

/**
 * «Reducir movimiento» del sistema en una prueba. `AccessibilityInfo.isReduceMotionEnabled` del
 * preset de RN ya es un `jest.fn`: `jest.spyOn` devuelve ESE mismo mock y `jest.restoreAllMocks()` no
 * deshace un `mockResolvedValue(true)`, así que el valor se filtraba a las pruebas siguientes del
 * archivo. Aquí se vuelve a `false` después de cada prueba de quien importe este módulo.
 */
export function enableReduceMotion() {
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true);
}

/** Deja resolver la consulta a `AccessibilityInfo` de `useReduceMotion()` después de montar. */
export async function settleReduceMotion() {
  await act(async () => {});
}

afterEach(() => {
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(false);
});
