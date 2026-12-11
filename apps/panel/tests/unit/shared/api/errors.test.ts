import { describe, expect, it } from 'vitest';
import { errorMessage } from '@/shared/api/errors';

describe('mensajeError · el pin del punto de encuentro (0027)', () => {
  it.each(['plans_punto_encuentro_coordenadas_completas', 'plans_punto_encuentro_lat_rango', 'plans_punto_encuentro_lng_rango'])(
    'cualquiera de sus checks (%s) pide volver a marcarlo',
    (constraint) => {
      const message = `new row for relation "plans" violates check constraint "${constraint}"`;
      expect(errorMessage(new Error(message))).toBe('La ubicación del punto de encuentro no es válida. Vuelve a marcarla en el mapa.');
    },
  );
});

describe('mensajeError · inscribir la agencia (0032)', () => {
  it.each([
    [
      'duplicate key value violates unique constraint "agencies_owner_user_id_key"',
      'Esta cuenta ya tiene una agencia registrada. Cada cuenta puede tener una sola.',
    ],
    ['duplicate key value violates unique constraint "agencies_numero_rnt_key"', 'Ya existe una agencia registrada con ese número de RNT.'],
    [
      'new row violates row-level security policy for table "agencies"',
      'Esta cuenta no puede registrar agencias: solo las cuentas de agencia pueden hacerlo.',
    ],
  ])('traduce «%s»', (message, expected) => {
    expect(errorMessage(new Error(message))).toBe(expected);
  });

  it('la política de otra tabla no se confunde con la de agencias', () => {
    const message = 'new row violates row-level security policy for table "plans"';
    expect(errorMessage(new Error(message))).toBe(message);
  });
});

describe('mensajeError', () => {
  it.each([
    ['NO_AUTORIZADO', /permiso/],
    ['SEMANA_NO_TERMINADA', /aún no termina/],
    ['CUENTA_NO_REGISTRADA', /cuenta para dispersiones/],
    ['LIQUIDACION_NO_PENDIENTE', /ya fue ejecutada/],
    ['MONTO_NO_POSITIVO', /cero o negativo/],
    ['FECHA_CON_RESERVAS', /reservas activas/],
    ['NOTAS_CON_POLITICA', /^Las notas no pueden contener reglas de reembolso; usa los campos de horas y porcentaje\.$/],
  ])('traduce %s', (code, expected) => {
    expect(errorMessage(new Error(`${code}`))).toMatch(expected);
  });

  it.each([
    ['FECHA_CANCELADA', 'Esta salida está cancelada: ya no se puede modificar.'],
    ['FECHA_YA_SALIO', 'Esta salida ya partió: no se puede cancelar.'],
    ['FECHA_NO_EXISTE', 'Esa fecha ya no existe. Recarga la lista.'],
    ['MOTIVO_INVALIDO', 'El motivo debe tener entre 10 y 300 caracteres.'],
    ['NO_AUTENTICADO', 'Tu sesión expiró. Vuelve a iniciar sesión e inténtalo de nuevo.'],
    ['SOLICITUD_INVALIDA', 'No pudimos procesar la solicitud. Recarga la página e inténtalo de nuevo.'],
    ['ERROR_INTERNO', 'Algo falló en el servidor. Inténtalo de nuevo en un momento: es seguro, nada se duplica.'],
    [
      'SOLO_MODO_PRUEBA',
      'Los reembolsos no están disponibles: el servidor de pagos no está en modo de prueba. Avísale al equipo Diverso.',
    ],
    [
      'update or delete on table "plan_dates" violates foreign key constraint "bookings_plan_date_id_fkey" on table "bookings"',
      'Esta fecha tiene reservas en su historial: no se puede eliminar.',
    ],
    ['Failed to send a request to the Edge Function', 'No hay conexión con el servidor. Verifica que el backend esté encendido.'],
    // R12: una salida cancelada no se reactiva ni se vuelve a crear el mismo día (unique (plan_id, fecha)).
    [
      'duplicate key value violates unique constraint "plan_dates_plan_id_fecha_key"',
      'Este plan ya tiene una fecha ese día (aunque esté cancelada): elige otro día.',
    ],
  ])('salida cancelada: traduce «%s»', (message, expected) => {
    expect(errorMessage(new Error(message))).toBe(expected);
  });

  it('un error desconocido se muestra tal cual', () => {
    expect(errorMessage(new Error('algo raro'))).toBe('algo raro');
  });
});

describe('mensajeError · datos de un comprador (0028)', () => {
  it('DATOS_NO_DISPONIBLES dice que solo se comparten los datos de reservas pagadas de sus salidas', () => {
    expect(errorMessage(new Error('DATOS_NO_DISPONIBLES'))).toBe(
      'Los datos de este viajero no están disponibles: solo se comparten los de reservas pagadas de tus salidas.',
    );
  });
});

describe('mensajeError · check-in de la salida (0031)', () => {
  it.each([
    ['CHECKIN_NO_PERMITIDO', 'Solo se puede registrar la llegada de reservas pagadas (confirmadas o completadas).'],
    ['LLEGADAS_INVALIDAS', 'Las llegadas deben ser entre 0 y las personas de la reserva.'],
    ['CHECKIN_FUERA_DE_FECHA', 'El check-in solo se puede registrar desde el día de la salida hasta 2 días después.'],
    ['RESERVA_NO_EXISTE', 'Esa reserva ya no existe o no es de una salida de tu agencia. Recarga la página.'],
  ])('traduce %s', (code, expected) => {
    expect(errorMessage(new Error(`${code}`))).toBe(expected);
  });
});
