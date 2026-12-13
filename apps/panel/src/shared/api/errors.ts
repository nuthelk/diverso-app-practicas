/** Traduce los errores de Supabase (códigos de funciones, triggers y checks SQL) a texto para la agencia. */

/** Mensaje del error `notas` de la política y de NOTAS_CON_POLITICA cuando unas notas dicen una regla de reembolso. */
export const NOTES_WITH_POLICY_MESSAGE =
  'Las notas no pueden contener reglas de reembolso; usa los campos de horas y porcentaje.';

/** Mensaje de la segunda agencia de una misma cuenta; el registro lo reconoce para ofrecer ir al resumen. */
export const ACCOUNT_HAS_AGENCY_MESSAGE = 'Esta cuenta ya tiene una agencia registrada. Cada cuenta puede tener una sola.';

/** Mensajes legibles para los códigos que lanzan las funciones y triggers SQL. */
const ERROR_MESSAGES: Record<string, string> = {
  AGENCIA_NO_VERIFICADA: 'Tu agencia aún no está verificada; el plan queda como borrador.',
  RNT_VENCIDO: 'El RNT de tu agencia está vencido. Renuévalo para volver a publicar.',
  VIGENCIA_RNT_REQUERIDA: 'Indica hasta cuándo está vigente el RNT para verificar la agencia.',
  VIGENCIA_RNT_VENCIDA: 'La vigencia del RNT debe ser una fecha futura.',
  MOTIVO_RECHAZO_REQUERIDO: 'Escribe el motivo del rechazo; la agencia lo verá en su panel.',
  VERSION_DESACTUALIZADA: 'Los documentos legales cambiaron. Recarga la página y acéptalos de nuevo.',
  agencies_rnt_formato: 'El número de RNT debe tener entre 4 y 8 dígitos, sin letras.',
  agencies_matricula_formato: 'La matrícula mercantil debe ser numérica (se admiten guiones).',
  agencies_numero_rnt_key: 'Ya existe una agencia registrada con ese número de RNT.',
  // Una agencia por cuenta (índice único de 0032) y solo el rol `agencia` inscribe agencias (RLS de 0032).
  agencies_owner_user_id_key: ACCOUNT_HAS_AGENCY_MESSAGE,
  // Solo la política de `agencies`: un 42501 genérico también llega de otras tablas, con otra causa.
  'row-level security policy for table "agencies"':
    'Esta cuenta no puede registrar agencias: solo las cuentas de agencia pueden hacerlo.',
  LOGO_URL_INVALIDO: 'No pudimos guardar el logo: la imagen no es válida. Súbela de nuevo.',
  'exceeded the maximum allowed size': 'La imagen supera el máximo de 2 MB.',
  'mime type': 'Solo se admiten imágenes PNG, JPG o WebP.',
  NO_AUTORIZADO: 'No tienes permiso para esta acción.',
  SEMANA_NO_TERMINADA: 'Esa semana aún no termina: solo se liquidan semanas completas (lunes a domingo).',
  LIQUIDACION_NO_EXISTE: 'La liquidación ya no existe. Recarga la lista.',
  LIQUIDACION_NO_PENDIENTE: 'Esa liquidación ya fue ejecutada o anulada.',
  CUENTA_NO_REGISTRADA: 'La agencia aún no registró su cuenta para dispersiones.',
  MONTO_NO_POSITIVO: 'El monto a pagar es cero o negativo: no hay nada que dispersar.',
  FECHA_CON_RESERVAS:
    'Esa fecha tiene reservas activas (pendientes de pago o confirmadas): no se puede mover ni eliminar.',
  agency_payout_accounts_numero_cuenta_check: 'El número de cuenta debe tener de 6 a 20 dígitos.',
  agency_payout_accounts_numero_documento_check: 'El documento debe tener de 4 a 20 caracteres, sin puntos ni espacios.',
  agency_payout_accounts_titular_check: 'Escribe el nombre del titular (mínimo 3 caracteres).',
  agency_payout_accounts_banco_check: 'Indica el banco (entre 2 y 80 caracteres).',
  NOTAS_CON_POLITICA: NOTES_WITH_POLICY_MESSAGE,
  plans_politica_parcial_coherente:
    'La ventana parcial debe ser menor que la de cancelación gratuita y llevar su porcentaje.',
  // Los tres checks del pin (0027): completas, rango de latitud y de longitud. Cualquiera que llegue, el mismo mensaje.
  plans_punto_encuentro_: 'La ubicación del punto de encuentro no es válida. Vuelve a marcarla en el mapa.',
  // Salida cancelada (0021 y la Edge Function salidas-cancelar).
  FECHA_CANCELADA: 'Esta salida está cancelada: ya no se puede modificar.',
  FECHA_YA_SALIO: 'Esta salida ya partió: no se puede cancelar.',
  FECHA_NO_EXISTE: 'Esa fecha ya no existe. Recarga la lista.',
  MOTIVO_INVALIDO: 'El motivo debe tener entre 10 y 300 caracteres.',
  bookings_plan_date_id_fkey: 'Esta fecha tiene reservas en su historial: no se puede eliminar.',
  // unique (plan_id, fecha) de 0001: una salida cancelada no se reactiva ni se vuelve a crear ese día (R12).
  plan_dates_plan_id_fecha_key: 'Este plan ya tiene una fecha ese día (aunque esté cancelada): elige otro día.',
  // `datos_comprador` (0028) y `viajeros_reserva` (0030): el mismo error para otra agencia, reserva inexistente, sin pagar o cancelada.
  DATOS_NO_DISPONIBLES:
    'Los datos de este viajero no están disponibles: solo se comparten los de reservas pagadas de tus salidas.',
  // `registrar_asistencia` (0031) y `registrar_asistencia_persona` (0033): el check-in en la página de la salida.
  CHECKIN_NO_PERMITIDO: 'Solo se puede registrar la llegada de reservas pagadas (confirmadas o completadas).',
  LLEGADAS_INVALIDAS: 'Las llegadas deben ser entre 0 y las personas de la reserva.',
  CHECKIN_FUERA_DE_FECHA: 'El check-in solo se puede registrar desde el día de la salida hasta 2 días después.',
  RESERVA_NO_EXISTE: 'Esa reserva ya no existe o no es de una salida de tu agencia. Recarga la página.',
  // Respuestas de las Edge Functions (`{ error, mensaje }`); el 401 del gateway llega como NO_AUTENTICADO.
  NO_AUTENTICADO: 'Tu sesión expiró. Vuelve a iniciar sesión e inténtalo de nuevo.',
  SOLICITUD_INVALIDA: 'No pudimos procesar la solicitud. Recarga la página e inténtalo de nuevo.',
  ERROR_INTERNO: 'Algo falló en el servidor. Inténtalo de nuevo en un momento: es seguro, nada se duplica.',
  SOLO_MODO_PRUEBA:
    'Los reembolsos no están disponibles: el servidor de pagos no está en modo de prueba. Avísale al equipo Diverso.',
  'Failed to fetch': 'No hay conexión con el servidor. Verifica que el backend esté encendido.',
  // Un `functions.invoke` que no llegó al servidor (FunctionsFetchError).
  'Failed to send a request': 'No hay conexión con el servidor. Verifica que el backend esté encendido.',
};

export function errorMessage(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  for (const [code, text] of Object.entries(ERROR_MESSAGES)) {
    if (m.includes(code)) return text;
  }
  return m;
}
