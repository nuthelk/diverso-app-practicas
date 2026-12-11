import type { ProfileRepository, Public } from '@/core';
import { loggableError } from '@/features/shared/model/error-message';

/**
 * ¿Hay que pedir «Completa tus datos» antes de abrir Wompi? (OK-8). Pregunta al perfil EN CADA
 * pago, así los datos guardados mientras tanto (en `/registro/datos`) cuentan al volver. Solo dice
 * que faltan si el perfil se leyó y no los tiene: un perfil que no se pudo leer (sin red, o la base
 * sin la migración 0019) NO bloquea el pago, porque un error de red no es «faltan datos». El fallo
 * se registra sin datos del viajero ([context] dice quién preguntó).
 */
export async function travelerDetailsMissing(
  profiles: Pick<Public<ProfileRepository>, 'current'>,
  context: string,
): Promise<boolean> {
  try {
    return !(await profiles.current()).hasTravelerDetails;
  } catch (e) {
    console.warn(`${context}: no se pudo leer el perfil; el pago sigue.`, loggableError(e));
    return false;
  }
}
