import { describe, expect, it } from 'vitest';
import {
  advanceNotice,
  cancellationSummary,
  reasonCounter,
  refundCounts,
  refundStatusText,
  rejectedRefundsNotice,
  resultToast,
  validateReason,
  REASON_MAX_LENGTH,
  REASON_MIN_LENGTH,
} from '@/features/plans/model/departure-cancellation';
import { cop } from '@/shared/lib/format';
import { affectedTraveler, cancellationPreview, cancellationResult } from '@tests/fixtures';

describe('validateReason · el motivo que verán los viajeros (10–300, recortado)', () => {
  it('los límites son los del servidor', () => {
    expect([REASON_MIN_LENGTH, REASON_MAX_LENGTH]).toEqual([10, 300]);
  });

  it('vacío o solo espacios: pide escribirlo', () => {
    expect(validateReason('')).toBe('Escribe el motivo: lo verán los viajeros.');
    expect(validateReason('    ')).toBe('Escribe el motivo: lo verán los viajeros.');
  });

  it('con menos de 10 caracteres recortados no vale, aunque los espacios lo alarguen', () => {
    expect(validateReason('123456789')).toBe('El motivo debe tener al menos 10 caracteres.');
    expect(validateReason('   123456789   ')).toBe('El motivo debe tener al menos 10 caracteres.');
  });

  it('de 10 a 300 caracteres recortados vale', () => {
    expect(validateReason('1234567890')).toBeUndefined();
    expect(validateReason(`  ${'a'.repeat(300)}  `)).toBeUndefined();
  });

  it('con más de 300 caracteres no vale', () => {
    expect(validateReason('a'.repeat(301))).toBe('El motivo puede tener hasta 300 caracteres.');
  });

  it('el contador cuenta lo que se guardará (recortado) sobre 300', () => {
    expect(reasonCounter('')).toBe('0/300');
    expect(reasonCounter('  El río está crecido  ')).toBe('19/300');
  });
});

describe('cancellationSummary · qué se cancela y cuánto se devuelve', () => {
  it('reservas, personas y el total pagado que se devuelve al 100 %', () => {
    expect(cancellationSummary(cancellationPreview())).toBe(
      `Se cancelan 2 reservas (3 personas) y se devuelve el 100 % de lo pagado: ${cop(400000)}.`,
    );
    const many = cancellationPreview({
      travelers: [affectedTraveler(), affectedTraveler(), affectedTraveler()],
      people: 7,
      refundTotal: 1380000,
    });
    expect(cancellationSummary(many)).toBe(
      `Se cancelan 3 reservas (7 personas) y se devuelve el 100 % de lo pagado: ${cop(1380000)}.`,
    );
  });

  it('en singular con una reserva de una persona', () => {
    const one = cancellationPreview({ travelers: [affectedTraveler({ pax: 1, amountPaid: 150000 })], people: 1, refundTotal: 150000 });
    expect(cancellationSummary(one)).toBe(`Se cancela 1 reserva (1 persona) y se devuelve el 100 % de lo pagado: ${cop(150000)}.`);
  });

  it('si nadie pagó todavía, no hay nada que devolver', () => {
    const unpaid = cancellationPreview({
      travelers: [affectedTraveler({ status: 'pendiente_pago', amountPaid: 0 }), affectedTraveler({ status: 'pendiente_pago', amountPaid: 0, pax: 1 })],
      refundTotal: 0,
    });
    expect(cancellationSummary(unpaid)).toBe('Se cancelan 2 reservas (3 personas). Ninguna estaba pagada: no hay nada que devolver.');
  });

  it('sin reservas vivas lo dice', () => {
    expect(cancellationSummary(cancellationPreview({ travelers: [], people: 0, refundTotal: 0 }))).toBe(
      'Esta salida ya no tiene reservas activas: no hay nada que devolver.',
    );
  });
});

describe('advanceNotice · el anticipo ya entregado (OK-4 A)', () => {
  it('sin anticipo no hay aviso', () => {
    expect(advanceNotice(cancellationPreview())).toBeNull();
  });

  it('con anticipo dice cuánto y que se descuenta de la próxima liquidación semanal', () => {
    expect(advanceNotice(cancellationPreview({ advanceDelivered: 290000 }))).toBe(
      `Ya recibiste un anticipo de ${cop(290000)} por esta salida: se descontará de tu próxima liquidación semanal.`,
    );
  });
});

describe('reembolsos de una salida cancelada', () => {
  const travelers = [
    affectedTraveler({ code: 'DV-A', refundStatus: 'aprobado' }),
    affectedTraveler({ code: 'DV-B', refundStatus: 'aprobado' }),
    affectedTraveler({ code: 'DV-C', refundStatus: 'pendiente' }),
    affectedTraveler({ code: 'DV-D', refundStatus: 'rechazado' }),
    affectedTraveler({ code: 'DV-E', status: 'cancelada', amountPaid: 0, refundStatus: null }),
  ];

  it('refundCounts cuenta aprobados, pendientes y rechazados (quien no pagó no cuenta)', () => {
    expect(refundCounts(travelers)).toEqual({ approved: 2, pending: 1, rejected: 1 });
    expect(refundCounts([])).toEqual({ approved: 0, pending: 0, rejected: 0 });
  });

  it('refundStatusText: solo los estados que hay, en singular o plural', () => {
    expect(refundStatusText({ approved: 2, pending: 1, rejected: 0 })).toBe('Reembolsos de prueba: 2 aprobados · 1 pendiente');
    expect(refundStatusText({ approved: 1, pending: 0, rejected: 1 })).toBe('Reembolsos de prueba: 1 aprobado · 1 rechazado');
    expect(refundStatusText({ approved: 0, pending: 2, rejected: 2 })).toBe('Reembolsos de prueba: 2 pendientes · 2 rechazados');
  });

  it('refundStatusText: si nadie había pagado, no hubo reembolsos', () => {
    expect(refundStatusText({ approved: 0, pending: 0, rejected: 0 })).toBe('Nadie había pagado: no hubo reembolsos.');
  });

  it('rejectedRefundsNotice: nombra las reservas rechazadas y dice qué hacer (reintentar no sirve)', () => {
    expect(rejectedRefundsNotice(travelers)).toBe(
      'Wompi rechazó el reembolso de DV-D. Reintentar no lo arregla: escríbele al equipo Diverso con ese código para que lo devuelva a mano.',
    );
    const two = [affectedTraveler({ code: 'DV-A', refundStatus: 'rechazado' }), affectedTraveler({ code: 'DV-B', refundStatus: 'rechazado' })];
    expect(rejectedRefundsNotice(two)).toBe(
      'Wompi rechazó los reembolsos de DV-A y DV-B. Reintentar no los arregla: escríbele al equipo Diverso con esos códigos para que los devuelva a mano.',
    );
  });

  it('rejectedRefundsNotice: sin rechazados no hay aviso', () => {
    expect(rejectedRefundsNotice(travelers.filter((t) => t.refundStatus !== 'rechazado'))).toBeNull();
  });
});

describe('resultToast · lo que dice el aviso al terminar', () => {
  const result = (approved: number, pending: number, rejected: number, alreadyCancelled = false) =>
    resultToast(cancellationResult({ alreadyCancelled, refunds: { approved, pending, rejected } }));

  it('todos aprobados', () => {
    expect(result(3, 0, 0)).toBe('Salida cancelada. 3 reembolsos de prueba aprobados.');
    expect(result(1, 0, 0)).toBe('Salida cancelada. 1 reembolso de prueba aprobado.');
  });

  it('con pendientes: dice dónde reintentar', () => {
    expect(result(2, 1, 0)).toBe(
      'Salida cancelada. 2 reembolsos de prueba aprobados. 1 quedó pendiente: reintenta desde Fechas y cupos.',
    );
    expect(result(0, 2, 0)).toBe('Salida cancelada. 2 reembolsos quedaron pendientes: reintenta desde Fechas y cupos.');
    expect(result(0, 1, 0)).toBe('Salida cancelada. 1 reembolso quedó pendiente: reintenta desde Fechas y cupos.');
  });

  it('con rechazados: manda a Fechas y cupos, donde está qué hacer', () => {
    expect(result(1, 0, 1)).toBe(
      'Salida cancelada. 1 reembolso de prueba aprobado. 1 fue rechazado por Wompi: revísalo en Fechas y cupos.',
    );
    expect(result(0, 0, 2)).toBe('Salida cancelada. 2 reembolsos fueron rechazados por Wompi: revísalos en Fechas y cupos.');
  });

  it('sin pagos no hubo reembolsos', () => {
    expect(result(0, 0, 0)).toBe('Salida cancelada. No había pagos que devolver.');
  });

  it('un reintento da las cuentas nuevas', () => {
    expect(result(3, 0, 0, true)).toBe('Reintento listo. 3 reembolsos de prueba aprobados.');
    expect(result(2, 1, 0, true)).toBe(
      'Reintento listo. 2 reembolsos de prueba aprobados. 1 quedó pendiente: reintenta desde Fechas y cupos.',
    );
  });
});
