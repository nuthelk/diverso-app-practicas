import { DiversoError } from '@/core';
import { errorMessageFor, loggableError } from '@/features/shared/error-message';

import { postgrestError } from '../../support/errors';

/** `mensaje_de_error.dart`: texto para el viajero de CUALQUIER error que llegue a un view model. */
test('un DiversoError usa su mensaje propio', () => {
  expect(errorMessageFor(new DiversoError('SIN_CUPO'))).toBe(
    'Se acabaron los cupos para esa fecha. Prueba otra fecha u otro plan.',
  );
});

test('un error de PostgREST se traduce por su código', () => {
  expect(errorMessageFor(postgrestError('RESERVA_NO_EXISTE'))).toBe('No encontramos esa reserva.');
  expect(errorMessageFor(postgrestError('otra cosa'))).toBe('Error de conexión. Revisa tu internet e intenta de nuevo.');
});

test('cualquier otra cosa es un error inesperado', () => {
  expect(errorMessageFor(new Error('boom'))).toBe('Algo salió mal (ERROR_INESPERADO). Intenta de nuevo.');
  expect(errorMessageFor('texto')).toBe('Algo salió mal (ERROR_INESPERADO). Intenta de nuevo.');
});

describe('loggableError (registrar un fallo sin datos personales)', () => {
  test('solo el tipo y el código: ni el mensaje ni el detalle, que pueden traer la fila con el documento', () => {
    const e = postgrestError('new row violates check constraint 1020304050', {
      code: '23514',
      details: 'Failing row contains (u, 1998-04-17, cc, 1020304050).',
    });
    expect(loggableError(e)).toBe('PostgrestError (23514)');
    expect(loggableError(new DiversoError('SIN_CUPO'))).toBe('DiversoError (SIN_CUPO)');
    expect(loggableError(new TypeError('1020304050'))).toBe('TypeError');
    expect(loggableError('1020304050')).toBe('string');
    expect(loggableError(null)).toBe('null');
  });
});
