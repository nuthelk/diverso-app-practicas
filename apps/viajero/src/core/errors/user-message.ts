import { diversoConfig } from '../config/diverso-config';
import type { DiversoError } from './diverso-error';
import { RefundStatus, refundStatusFromServer } from '../models/refund';

/** Texto en español que se le muestra al viajero para cada código de [DiversoError]. */
export function userMessageFor(e: DiversoError): string {
  switch (e.code) {
    case 'SIN_CUPO':
      return 'Se acabaron los cupos para esa fecha. Prueba otra fecha u otro plan.';
    case 'ESTADO_INVALIDO':
      return 'La reserva ya no admite esta operación.';
    case 'NO_ES_DUENO':
      return 'Esta reserva no te pertenece.';
    case 'AGENCIA_NO_VERIFICADA':
      return 'La agencia debe estar verificada para publicar planes.';
    case 'AGENCIA_NO_HABILITADA':
    case 'RNT_VENCIDO':
      return (
        'Esta agencia no está habilitada para vender en este momento ' +
        '(verificación o RNT pendiente). Elige otro plan.'
      );
    case 'FECHA_PASADA':
      return 'Esa fecha ya pasó. Elige una salida próxima.';
    case 'FECHA_YA_SALIO':
      return 'Esta salida ya partió. Elige otra fecha.';
    case 'FECHA_CANCELADA':
      return 'La agencia canceló esta salida. Elige otra fecha.';
    case 'PLAN_NO_PUBLICADO':
      return 'Este plan ya no está disponible.';
    case 'RESERVA_PENDIENTE_EXISTENTE':
      return 'Ya tienes una reserva pendiente de pago para esta fecha. Complétala o cancélala para empezar de nuevo.';
    case 'RESERVA_YA_SALIO':
      return 'Este viaje ya salió, así que la reserva ya no se puede pagar ni cancelar.';
    case 'RESERVA_NO_EXISTE':
      return 'No encontramos esa reserva.';
    case 'RESERVA_NO_EDITABLE':
      return 'Esta reserva ya no se puede modificar: venció o ya está pagada.';
    case 'ACOMPANANTES_CANTIDAD':
      return 'El número de acompañantes no coincide con las personas de la reserva. Revisa los formularios.';
    case 'ACOMPANANTE_INVALIDO':
      return 'Revisa los datos de tus acompañantes: alguno no cumple las reglas (nombre completo, fecha, documento o celulares).';
    case 'AUTORIZACION_REQUERIDA':
      return 'Marca la declaración sobre la autorización de tus acompañantes para continuar.';
    case 'PERFIL_INCOMPLETO':
      return 'Completa tus datos de viajero, incluido el celular de contacto de emergencia, antes de pagar.';
    case 'ACOMPANANTES_INCOMPLETOS':
      return 'Faltan los datos de tus acompañantes o su declaración. Complétalos antes de pagar.';
    case 'NO_AUTENTICADO':
      return 'Tu sesión expiró. Inicia sesión de nuevo.';
    case 'RESERVA_VENCIDA': {
      if (e.approvedLate) {
        const status = refundStatusFromServer(e.details?.['reembolso']);
        // El estado del reembolso se muestra tal cual: aprobado / pendiente / rechazado.
        const text = status === RefundStatus.notApplicable ? 'en proceso' : status;
        return (
          'Tu pago llegó cuando la reserva ya había vencido, así que no se confirmó. ' +
          `Te lo devolvemos automáticamente (reembolso de prueba ${text}).`
        );
      }
      return 'Tu reserva venció (los cupos se retienen 30 minutos). Vuelve a reservar.';
    }
    case 'REDIRECT_NO_PERMITIDO':
      return 'Esta dirección de la app no está autorizada para pagos de prueba.';
    case 'MONTO_NO_COINCIDE':
      // A Perfil › Ayuda solo si la sección existe: sin el número de WhatsApp (OK-2) no se dibuja.
      return (
        'El monto de la transacción no coincide con el de tu reserva, así que no la confirmamos. ' +
        (diversoConfig.supportWhatsApp !== null
          ? 'Escríbenos por WhatsApp (Perfil › Ayuda) con tu referencia.'
          : 'Contacta a soporte con tu referencia.')
      );
    case 'TRANSACCION_NO_EXISTE':
    case 'REFERENCIA_DESCONOCIDA':
      return 'No encontramos ese pago. Si ya pagaste, toca «Ya pagué, verificar» en Mis reservas.';
    case 'WOMPI_NO_DISPONIBLE':
      return 'Wompi no está disponible en este momento. Intenta de nuevo en unos minutos.';
    case 'WOMPI_NO_AUTORIZADO':
      return 'La pasarela de prueba rechazó las credenciales configuradas. Avisa al equipo de Diverso.';
    case 'SOLO_MODO_PRUEBA':
      return 'La pasarela de prueba no está configurada.';
    case 'SIN_CONEXION':
      return 'Sin conexión con el servidor. Revisa tu internet e intenta de nuevo.';
    case 'ERROR_SERVIDOR':
    case 'ERROR_INTERNO':
    case 'CONFIG_SUPABASE':
    case 'SERVICIO_NO_DISPONIBLE':
      return 'El servidor tuvo un problema. Intenta de nuevo en un momento.';
    case 'ERROR_BD':
      return 'Error de conexión. Revisa tu internet e intenta de nuevo.';
    // Eliminar la cuenta (`cuenta-eliminar`, T8). La hoja tiene sus propios textos; estos son el respaldo.
    case 'CUENTA_CON_PENDIENTES':
      return 'Aún no puedes eliminar tu cuenta: tienes reservas activas o reembolsos en curso.';
    case 'CUENTA_NO_ELIMINABLE':
      return 'Esta cuenta no se puede eliminar desde la app.';
    case 'CUENTA_NO_EXISTE':
      return 'Esta cuenta ya no existe.';
    default:
      return `Algo salió mal (${e.code}). Intenta de nuevo.`;
  }
}
