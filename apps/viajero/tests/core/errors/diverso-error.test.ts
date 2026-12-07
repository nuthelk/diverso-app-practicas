import { diversoConfig } from '@/core/config/diverso-config';
import { DiversoError, userMessageFor } from '@/core/errors/diverso-error';
import { FunctionError } from '@/core/errors/function-error';

import { postgrestError } from '../../support/errors';

/**
 * `create_booking` rechaza una segunda reserva pendiente del mismo viajero para la misma fecha
 * con `raise exception 'RESERVA_PENDIENTE_EXISTENTE' using detail = <id de la existente>`.
 */
describe('DiversoError.fromPostgrest', () => {
  test('RESERVA_PENDIENTE_EXISTENTE lleva el id de la reserva existente y un mensaje claro', () => {
    const e = DiversoError.fromPostgrest(
      postgrestError('RESERVA_PENDIENTE_EXISTENTE', {
        code: 'P0001',
        details: 'b0e1f2a3-0000-4000-8000-000000000001',
      }),
    );
    expect(e.code).toBe('RESERVA_PENDIENTE_EXISTENTE');
    expect(e.details?.['booking_id']).toBe('b0e1f2a3-0000-4000-8000-000000000001');
    expect(e.userMessage).toContain('reserva pendiente');
    expect(e.userMessage).toContain('esta fecha');
  });

  test('RESERVA_YA_SALIO (pagar o cancelar tras la salida) se reconoce y se explica', () => {
    const e = DiversoError.fromPostgrest(postgrestError('RESERVA_YA_SALIO', { code: 'P0001' }));
    expect(e.code).toBe('RESERVA_YA_SALIO');
    expect(e.userMessage).toBe(
      'Este viaje ya salió, así que la reserva ya no se puede pagar ni cancelar.',
    );
    // También cuando llega desde la Edge Function con {error, mensaje}.
    expect(new DiversoError('RESERVA_YA_SALIO').userMessage).toContain('ya salió');
  });

  test('FECHA_CANCELADA (create_booking sobre una salida que la agencia canceló, 0021) se reconoce y se explica', () => {
    const e = DiversoError.fromPostgrest(postgrestError('FECHA_CANCELADA', { code: 'P0001' }));
    expect(e.code).toBe('FECHA_CANCELADA');
    expect(e.userMessage).toBe('La agencia canceló esta salida. Elige otra fecha.');
  });

  test('CUENTA_NO_EXISTE (bloqueos_eliminacion_cuenta de una cuenta ya eliminada, 0022) se reconoce', () => {
    const e = DiversoError.fromPostgrest(postgrestError('CUENTA_NO_EXISTE', { code: 'P0001' }));
    expect(e.code).toBe('CUENTA_NO_EXISTE');
  });

  test('PRESERVE: los códigos de antes se siguen reconociendo', () => {
    const e = DiversoError.fromPostgrest(postgrestError('SIN_CUPO', { code: 'P0001' }));
    expect(e.code).toBe('SIN_CUPO');
    expect(e.details).toBeNull();
    expect(e.userMessage).toContain('cupos');
    expect(DiversoError.fromPostgrest(postgrestError('algo raro')).code).toBe('ERROR_BD');
  });
});

describe('DiversoError.fromPostgrest (extra del port)', () => {
  test('busca el código por «contiene», en el orden de Dart, y conserva el mensaje recortado', () => {
    const e = DiversoError.fromPostgrest(postgrestError('  error: SIN_CUPO y PAX_INVALIDO  '));
    expect(e.code).toBe('SIN_CUPO');
    expect(e.rawMessage).toBe('error: SIN_CUPO y PAX_INVALIDO');
  });

  test('RESERVA_PENDIENTE_EXISTENTE sin detail: detalle null', () => {
    expect(DiversoError.fromPostgrest(postgrestError('RESERVA_PENDIENTE_EXISTENTE')).details).toBeNull();
    expect(
      DiversoError.fromPostgrest(postgrestError('RESERVA_PENDIENTE_EXISTENTE', { details: '' })).details,
    ).toBeNull();
  });

  test('el error plano {message, code, details, hint} de supabase-js (sin throwOnError) también cuenta', () => {
    const e = DiversoError.fromPostgrest({ message: 'NO_ES_DUENO', code: 'P0001', details: null, hint: null });
    expect(e.code).toBe('NO_ES_DUENO');
  });

  test('lo que no es de PostgREST sale como ERROR_INESPERADO', () => {
    const e = DiversoError.fromPostgrest(new TypeError('Network request failed'));
    expect(e.code).toBe('ERROR_INESPERADO');
    expect(e.rawMessage).toContain('Network request failed');
    expect(e).toBeInstanceOf(DiversoError);
    expect(e).toBeInstanceOf(Error);
  });
});

describe('DiversoError.fromFunction (orden de Dart)', () => {
  test('1. cuerpo {error, mensaje} con código: gana sobre el status', () => {
    const e = DiversoError.fromFunction(new FunctionError(500, { error: 'RESERVA_VENCIDA', mensaje: 'x', y: 1 }));
    expect(e.code).toBe('RESERVA_VENCIDA');
    expect(e.rawMessage).toBe('x');
    expect(e.details).toEqual({ error: 'RESERVA_VENCIDA', mensaje: 'x', y: 1 });
  });

  test('2. status 0 (sin red) → SIN_CONEXION', () => {
    expect(DiversoError.fromFunction(new FunctionError(0, 'offline')).code).toBe('SIN_CONEXION');
  });

  test('3. status ≥ 500 sin código → ERROR_SERVIDOR; 4. el resto → ERROR_FUNCION', () => {
    expect(DiversoError.fromFunction(new FunctionError(502, 'Bad gateway')).code).toBe('ERROR_SERVIDOR');
    expect(DiversoError.fromFunction(new FunctionError(400, { otra: 'cosa' })).code).toBe('ERROR_FUNCION');
    expect(DiversoError.fromFunction(new FunctionError(200, null)).code).toBe('ERROR_FUNCION');
  });

  test('conserva el status HTTP (401 / 404 de cuenta-eliminar: la cuenta ya no existe, L8); creado a mano, null', () => {
    expect(DiversoError.fromFunction(new FunctionError(409, { error: 'CUENTA_CON_PENDIENTES' })).status).toBe(409);
    expect(DiversoError.fromFunction(new FunctionError(401, { code: 401, message: 'Invalid JWT' })).status).toBe(401);
    expect(DiversoError.fromFunction(new FunctionError(0, 'offline')).status).toBe(0);
    expect(DiversoError.fromFunction(new FunctionError(502, 'Bad gateway')).status).toBe(502);
    expect(new DiversoError('SIN_CUPO').status).toBeNull();
    expect(DiversoError.fromPostgrest(postgrestError('SIN_CUPO')).status).toBeNull();
  });

  test('approvedLate solo con estado_pago = aprobado_tarde', () => {
    expect(
      DiversoError.fromFunction(new FunctionError(409, { error: 'RESERVA_VENCIDA', estado_pago: 'aprobado_tarde' }))
        .approvedLate,
    ).toBe(true);
    expect(new DiversoError('RESERVA_VENCIDA').approvedLate).toBe(false);
  });
});

describe('userMessageFor: tabla 1:1 con mensaje_usuario.dart', () => {
  test.each([
    ['SIN_CUPO', 'Se acabaron los cupos para esa fecha. Prueba otra fecha u otro plan.'],
    ['ESTADO_INVALIDO', 'La reserva ya no admite esta operación.'],
    ['NO_ES_DUENO', 'Esta reserva no te pertenece.'],
    ['AGENCIA_NO_VERIFICADA', 'La agencia debe estar verificada para publicar planes.'],
    [
      'AGENCIA_NO_HABILITADA',
      'Esta agencia no está habilitada para vender en este momento (verificación o RNT pendiente). Elige otro plan.',
    ],
    [
      'RNT_VENCIDO',
      'Esta agencia no está habilitada para vender en este momento (verificación o RNT pendiente). Elige otro plan.',
    ],
    ['FECHA_PASADA', 'Esa fecha ya pasó. Elige una salida próxima.'],
    ['FECHA_YA_SALIO', 'Esta salida ya partió. Elige otra fecha.'],
    ['FECHA_CANCELADA', 'La agencia canceló esta salida. Elige otra fecha.'],
    ['PLAN_NO_PUBLICADO', 'Este plan ya no está disponible.'],
    [
      'RESERVA_PENDIENTE_EXISTENTE',
      'Ya tienes una reserva pendiente de pago para esta fecha. Complétala o cancélala para empezar de nuevo.',
    ],
    ['RESERVA_YA_SALIO', 'Este viaje ya salió, así que la reserva ya no se puede pagar ni cancelar.'],
    ['RESERVA_NO_EXISTE', 'No encontramos esa reserva.'],
    ['NO_AUTENTICADO', 'Tu sesión expiró. Inicia sesión de nuevo.'],
    ['RESERVA_VENCIDA', 'Tu reserva venció (los cupos se retienen 30 minutos). Vuelve a reservar.'],
    ['REDIRECT_NO_PERMITIDO', 'Esta dirección de la app no está autorizada para pagos de prueba.'],
    ['TRANSACCION_NO_EXISTE', 'No encontramos ese pago. Si ya pagaste, toca «Ya pagué, verificar» en Mis reservas.'],
    ['REFERENCIA_DESCONOCIDA', 'No encontramos ese pago. Si ya pagaste, toca «Ya pagué, verificar» en Mis reservas.'],
    ['WOMPI_NO_DISPONIBLE', 'Wompi no está disponible en este momento. Intenta de nuevo en unos minutos.'],
    ['WOMPI_NO_AUTORIZADO', 'La pasarela de prueba rechazó las credenciales configuradas. Avisa al equipo de Diverso.'],
    ['SOLO_MODO_PRUEBA', 'La pasarela de prueba no está configurada.'],
    ['SIN_CONEXION', 'Sin conexión con el servidor. Revisa tu internet e intenta de nuevo.'],
    ['ERROR_SERVIDOR', 'El servidor tuvo un problema. Intenta de nuevo en un momento.'],
    ['ERROR_INTERNO', 'El servidor tuvo un problema. Intenta de nuevo en un momento.'],
    ['CONFIG_SUPABASE', 'El servidor tuvo un problema. Intenta de nuevo en un momento.'],
    ['SERVICIO_NO_DISPONIBLE', 'El servidor tuvo un problema. Intenta de nuevo en un momento.'],
    ['ERROR_BD', 'Error de conexión. Revisa tu internet e intenta de nuevo.'],
    // Eliminar la cuenta (T8, L8).
    ['CUENTA_CON_PENDIENTES', 'Aún no puedes eliminar tu cuenta: tienes reservas activas o reembolsos en curso.'],
    ['CUENTA_NO_ELIMINABLE', 'Esta cuenta no se puede eliminar desde la app.'],
    ['CUENTA_NO_EXISTE', 'Esta cuenta ya no existe.'],
    ['OTRO_CODIGO', 'Algo salió mal (OTRO_CODIGO). Intenta de nuevo.'],
  ])('%s', (code, text) => {
    expect(userMessageFor(new DiversoError(code))).toBe(text);
  });

  test('RESERVA_VENCIDA con aprobación tardía nombra el estado del reembolso (o «en proceso»)', () => {
    const late = (refund: unknown) =>
      new DiversoError('RESERVA_VENCIDA', null, { estado_pago: 'aprobado_tarde', reembolso: refund }).userMessage;
    expect(late('aprobado')).toBe(
      'Tu pago llegó cuando la reserva ya había vencido, así que no se confirmó. ' +
        'Te lo devolvemos automáticamente (reembolso de prueba aprobado).',
    );
    expect(late('pendiente')).toContain('(reembolso de prueba pendiente)');
    expect(late('rechazado')).toContain('(reembolso de prueba rechazado)');
    expect(late('no_aplica')).toContain('(reembolso de prueba en proceso)');
    expect(late(null)).toContain('(reembolso de prueba en proceso)');
  });

  describe('MONTO_NO_COINCIDE dice a dónde escribir solo si hay a dónde (T4)', () => {
    afterEach(() => jest.restoreAllMocks());

    test('con el WhatsApp de ayuda configurado, lleva a Perfil › Ayuda', () => {
      jest.replaceProperty(diversoConfig, 'supportWhatsApp', '573001234567');
      expect(userMessageFor(new DiversoError('MONTO_NO_COINCIDE'))).toBe(
        'El monto de la transacción no coincide con el de tu reserva, así que no la confirmamos. ' +
          'Escríbenos por WhatsApp (Perfil › Ayuda) con tu referencia.',
      );
    });

    test('sin número (OK-2 pendiente) no nombra una sección que no aparece', () => {
      jest.replaceProperty(diversoConfig, 'supportWhatsApp', null);
      expect(userMessageFor(new DiversoError('MONTO_NO_COINCIDE'))).toBe(
        'El monto de la transacción no coincide con el de tu reserva, así que no la confirmamos. ' +
          'Contacta a soporte con tu referencia.',
      );
    });
  });

  test('toString / message conserva el código para los logs', () => {
    const e = new DiversoError('SIN_CUPO', 'detalle');
    expect(e.message).toBe('DiversoError(SIN_CUPO): detalle');
    expect(e.name).toBe('DiversoError');
  });
});

/**
 * Códigos de `guardar_acompanantes` y de `crear_intento_pago` (0030) para los acompañantes: llegan
 * como `raise exception` por PostgREST o, los dos últimos, ya traducidos por `pagos-iniciar`.
 */
describe('acompañantes: códigos de la base y de pagos-iniciar', () => {
  const MESSAGES: Record<string, string> = {
    RESERVA_NO_EXISTE: 'No encontramos esa reserva.',
    RESERVA_NO_EDITABLE: 'Esta reserva ya no se puede modificar: venció o ya está pagada.',
    ACOMPANANTES_CANTIDAD: 'El número de acompañantes no coincide con las personas de la reserva. Revisa los formularios.',
    ACOMPANANTE_INVALIDO:
      'Revisa los datos de tus acompañantes: alguno no cumple las reglas (nombre completo, fecha, documento o celulares).',
    AUTORIZACION_REQUERIDA: 'Marca la declaración sobre la autorización de tus acompañantes para continuar.',
    PERFIL_INCOMPLETO: 'Completa tus datos de viajero, incluido el celular de contacto de emergencia, antes de pagar.',
    ACOMPANANTES_INCOMPLETOS: 'Faltan los datos de tus acompañantes o su declaración. Complétalos antes de pagar.',
  };

  test.each(Object.entries(MESSAGES))('%s: se reconoce en el mensaje de PostgREST y se explica en español', (code, message) => {
    const e = DiversoError.fromPostgrest(postgrestError(code, { code: 'P0001' }));
    expect(e.code).toBe(code);
    expect(e.userMessage).toBe(message);
  });

  test.each(['PERFIL_INCOMPLETO', 'ACOMPANANTES_INCOMPLETOS'])('%s traducido por pagos-iniciar conserva su código y su mensaje', (code) => {
    const e = DiversoError.fromFunction(new FunctionError(409, { error: code, mensaje: 'texto del servidor' }));
    expect(e.code).toBe(code);
    expect(e.userMessage).toBe(MESSAGES[code]);
  });

  test('un código de acompañantes dentro de un mensaje más largo se sigue reconociendo', () => {
    const e = DiversoError.fromPostgrest(postgrestError('ACOMPANANTE_INVALIDO: orden 2', { code: 'P0001' }));
    expect(e.code).toBe('ACOMPANANTE_INVALIDO');
  });
});
