import { describe, expect, it } from 'vitest';
import {
  TEST_MODE_NOTICE,
  itemTypeHelp,
  maskAccount,
  settlementStatusLabel,
  itemTypeLabel,
  accountTypeLabel,
  settlementTypeLabel,
  filterSettlements,
  weekMonday,
  normalizeAccount,
  statusNote,
  periodText,
  canExecute,
  weekRange,
  settlementTotals,
  previousWeek,
  weekEnded,
  accountText,
  validateAccount,
  settlementTitle,
  initialSelection,
  itemsTotals,
  type PayoutAccount,
} from '@/features/settlements/model/settlements';
import { payoutAccountSummary, settlement, settlementItem } from '@tests/fixtures';

const account: PayoutAccount = {
  bank: 'Bancolombia',
  accountType: 'ahorros',
  accountNumber: '12345678904321',
  holder: 'EcoAndes SAS',
  documentType: 'NIT',
  documentNumber: '9001234567',
};

describe('textos', () => {
  it('el aviso de prueba dice que no se mueve dinero real', () => {
    expect(TEST_MODE_NOTICE).toBe('Dispersión de prueba — no se mueve dinero real');
  });

  it('etiquetas de tipo y estado', () => {
    expect(settlementTypeLabel('semanal')).toBe('Semanal');
    expect(settlementTypeLabel('anticipo')).toBe('Anticipo');
    expect(settlementStatusLabel('pendiente')).toBe('Pendiente');
    expect(settlementStatusLabel('pagada_prueba')).toBe('Pagada (prueba)');
    expect(settlementStatusLabel('anulada')).toBe('Anulada');
    expect(itemTypeLabel('servicio')).toBe('Servicio');
    expect(itemTypeLabel('anticipo')).toBe('Anticipo 30 %');
    expect(itemTypeLabel('ajuste')).toBe('Ajuste por reembolso');
  });

  it('un estado desconocido se muestra tal cual', () => {
    expect(settlementStatusLabel('otro')).toBe('otro');
  });
});

describe('ayudaTipoItem', () => {
  it('explica en una frase los conceptos que no son un servicio normal', () => {
    expect(itemTypeHelp('retencion')).toBe('lo que no se reembolsó al viajero por la cancelación, menos la comisión.');
    expect(itemTypeHelp('ajuste')).toBe('devuelve un anticipo que el reembolso dejó sin respaldo.');
    expect(itemTypeHelp('saldo_anterior')).toBe('absorbe una liquidación que quedó en cero o negativa.');
  });

  it('un servicio, un anticipo o un tipo desconocido no necesitan explicación', () => {
    expect(itemTypeHelp('servicio')).toBeNull();
    expect(itemTypeHelp('anticipo')).toBeNull();
    expect(itemTypeHelp('otro')).toBeNull();
  });
});

describe('periodoTexto', () => {
  it('un rango de la misma semana', () => {
    expect(periodText('2026-02-02', '2026-02-08')).toBe('2 feb – 8 feb 2026');
  });
  it('un solo día (anticipos de una fecha)', () => {
    expect(periodText('2026-02-04', '2026-02-04')).toBe('4 feb 2026');
  });
  it('cruza de año', () => {
    expect(periodText('2025-12-29', '2026-01-04')).toBe('29 dic 2025 – 4 ene 2026');
  });
});

describe('enmascararCuenta', () => {
  it('solo deja los 4 últimos dígitos', () => {
    expect(maskAccount('12345678904321')).toBe('•••• 4321');
    expect(maskAccount('3001234567')).toBe('•••• 4567');
  });
  it('no revela cuentas cortas ni vacías', () => {
    expect(maskAccount('1234')).toBe('••••');
    expect(maskAccount('')).toBe('••••');
    expect(maskAccount(null)).toBe('••••');
  });
  it('nunca incluye el número completo', () => {
    expect(maskAccount('12345678904321')).not.toContain('1234567890');
  });
});

describe('normalizarCuenta', () => {
  it('recorta espacios y deja solo dígitos en el número de cuenta', () => {
    expect(
      normalizeAccount({
        ...account,
        bank: '  Bancolombia ',
        accountNumber: '1234 5678-9043 21',
        holder: ' EcoAndes SAS ',
        documentNumber: '900.123.456 -7',
      }),
    ).toEqual({
      ...account,
      accountNumber: '123456789043' + '21',
      documentNumber: '900123456-7',
    });
  });
});

describe('validarCuenta', () => {
  it('una cuenta válida no tiene errores', () => {
    expect(validateAccount(account)).toEqual({});
    expect(validateAccount({ ...account, accountType: 'corriente', documentType: 'CC', documentNumber: '1037000111' })).toEqual({});
  });

  it('acepta espacios y guiones en el número (se normalizan)', () => {
    expect(validateAccount({ ...account, accountNumber: '1234-5678 9043' })).toEqual({});
  });

  it.each([
    ['bank', { bank: '' }, /banco/i],
    ['bank', { bank: 'A' }, /banco/i],
    ['accountNumber', { accountNumber: '12345' }, /6 a 20 dígitos/],
    ['accountNumber', { accountNumber: '1'.repeat(21) }, /6 a 20 dígitos/],
    ['accountNumber', { accountNumber: '12ab5678' }, /solo dígitos/],
    ['holder', { holder: 'Al' }, /titular/i],
    ['accountType', { accountType: 'ahorro' }, /tipo de cuenta/i],
    ['documentType', { documentType: 'RUT' }, /tipo de documento/i],
    ['documentNumber', { documentNumber: '12' }, /documento/i],
    ['documentNumber', { documentNumber: '12#45678' }, /documento/i],
  ] as const)('rechaza %s inválido', (field, change, message) => {
    const errors = validateAccount({ ...account, ...change } as PayoutAccount);
    expect(errors[field]).toMatch(message);
  });

  it('informa todos los campos inválidos a la vez', () => {
    const errors = validateAccount({
      bank: '',
      accountType: '' as never,
      accountNumber: '',
      holder: '',
      documentType: '' as never,
      documentNumber: '',
    });
    expect(Object.keys(errors).sort()).toEqual(
      ['bank', 'accountNumber', 'documentNumber', 'accountType', 'documentType', 'holder'].sort(),
    );
  });
});

describe('resumenLiquidaciones', () => {
  it('suma lo pendiente y lo dispersado en prueba; ignora las anuladas', () => {
    const r = settlementTotals([
      settlement({ id: 'a', estado: 'pendiente', monto_a_pagar: 100000 }),
      settlement({ id: 'b', estado: 'pendiente', monto_a_pagar: 50000 }),
      settlement({ id: 'c', estado: 'pagada_prueba', monto_a_pagar: 70000 }),
      settlement({ id: 'd', estado: 'anulada', monto_a_pagar: 999 }),
    ]);
    expect(r).toEqual({ pending: 150000, paidTest: 70000 });
  });
  it('sin liquidaciones, ceros', () => {
    expect(settlementTotals([])).toEqual({ pending: 0, paidTest: 0 });
  });
});

describe('semanas (lunes a domingo)', () => {
  it('lunesDeSemana', () => {
    expect(weekMonday('2026-02-02')).toBe('2026-02-02'); // lunes
    expect(weekMonday('2026-02-04')).toBe('2026-02-02'); // miércoles
    expect(weekMonday('2026-02-08')).toBe('2026-02-02'); // domingo
    expect(weekMonday('2026-02-09')).toBe('2026-02-09');
    expect(weekMonday('2026-01-01')).toBe('2025-12-29'); // cruza de año
  });

  it('rangoSemana', () => {
    expect(weekRange('2026-02-05')).toEqual({ start: '2026-02-02', end: '2026-02-08' });
  });

  it('semanaAnterior es el lunes de la semana pasada', () => {
    expect(previousWeek(new Date(2026, 1, 9, 6, 0))).toBe('2026-02-02'); // lunes 9 → lunes 2
    expect(previousWeek(new Date(2026, 1, 8, 23, 0))).toBe('2026-01-26'); // domingo 8 → lunes 26 ene
    expect(previousWeek(new Date(2026, 9, 25, 12, 0))).toBe('2026-10-12'); // domingo 25 oct
  });

  it('una semana solo se liquida cuando ya terminó', () => {
    expect(weekEnded('2026-02-02', new Date(2026, 1, 9, 6, 0))).toBe(true); // lunes siguiente
    expect(weekEnded('2026-02-02', new Date(2026, 1, 8, 23, 59))).toBe(false); // domingo
    expect(weekEnded('2026-02-04', new Date(2026, 1, 4, 12, 0))).toBe(false); // en curso
    expect(weekEnded('2026-02-09', new Date(2026, 1, 12, 12, 0))).toBe(false); // en curso
  });
});

describe('textoCuenta', () => {
  it('banco, tipo y solo los 4 últimos dígitos', () => {
    expect(accountText(payoutAccountSummary())).toBe('Bancolombia · Ahorros •••• 4321');
    expect(accountText(payoutAccountSummary({ tipo_cuenta: 'corriente', ultimos4: '9988' }))).toBe('Bancolombia · Corriente •••• 9988');
  });
  it('sin cuenta registrada', () => {
    expect(accountText(null)).toBe('Sin cuenta registrada');
    expect(accountText(undefined)).toBe('Sin cuenta registrada');
  });
  it('etiquetaTipoCuenta', () => {
    expect(accountTypeLabel('ahorros')).toBe('Ahorros');
    expect(accountTypeLabel('corriente')).toBe('Corriente');
  });
});

describe('filtrarLiquidaciones', () => {
  const list = [
    settlement({ id: 'a', estado: 'pendiente' }),
    settlement({ id: 'b', estado: 'pagada_prueba' }),
    settlement({ id: 'c', estado: 'anulada' }),
    settlement({ id: 'd', estado: 'pendiente' }),
  ];
  const ids = (f: Parameters<typeof filterSettlements>[1]) => filterSettlements(list, f).map((l) => l.id);
  it('pendientes, pagadas (prueba) y todas', () => {
    expect(ids('pending')).toEqual(['a', 'd']);
    expect(ids('paid')).toEqual(['b']);
    expect(ids('all')).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('estados y conceptos de las retenciones y saldos', () => {
  it('etiquetas de los estados nuevos', () => {
    expect(settlementStatusLabel('compensada')).toBe('Compensada');
    expect(settlementStatusLabel('sin_saldo')).toBe('Sin saldo');
  });

  it('etiquetas de los conceptos nuevos', () => {
    expect(itemTypeLabel('retencion')).toBe('Retención por cancelación');
    expect(itemTypeLabel('saldo_anterior')).toBe('Saldo de liquidación anterior');
  });

  it('solo una liquidación pendiente con saldo a favor se puede ejecutar', () => {
    expect(canExecute(settlement({ estado: 'pendiente', monto_a_pagar: 1000 }))).toBe(true);
    expect(canExecute(settlement({ estado: 'pendiente', monto_a_pagar: 0 }))).toBe(false);
    expect(canExecute(settlement({ estado: 'pendiente', monto_a_pagar: -8800 }))).toBe(false);
    for (const status of ['pagada_prueba', 'anulada', 'compensada', 'sin_saldo'] as const) {
      expect(canExecute(settlement({ estado: status, monto_a_pagar: 1000 }))).toBe(false);
    }
  });

  it('notaEstado explica qué pasa con cada liquidación que no se ejecuta', () => {
    expect(statusNote(settlement({ estado: 'pendiente', monto_a_pagar: 1000 }))).toBeNull();
    expect(statusNote(settlement({ estado: 'pagada_prueba' }))).toBeNull();
    expect(statusNote(settlement({ estado: 'pendiente', monto_a_pagar: -8800 }))).toBe(
      'Saldo negativo: se descontará automáticamente de la próxima liquidación semanal.',
    );
    expect(statusNote(settlement({ estado: 'sin_saldo', monto_a_pagar: 0 }))).toBe(
      'Sin saldo por dispersar: los anticipos ya cubrieron este periodo.',
    );
    expect(statusNote(settlement({ estado: 'compensada', monto_a_pagar: -8800, compensada_en: 'liq-9' }))).toBe(
      'Compensada: su saldo se descontó en otra liquidación.',
    );
  });

  it('el resumen y los filtros no cuentan lo compensado ni lo que no tiene saldo', () => {
    const list = [
      settlement({ id: 'a', estado: 'pendiente', monto_a_pagar: 100000 }),
      settlement({ id: 'b', estado: 'compensada', monto_a_pagar: -8800, compensada_en: 'a' }),
      settlement({ id: 'c', estado: 'sin_saldo', monto_a_pagar: 0 }),
      settlement({ id: 'd', estado: 'pagada_prueba', monto_a_pagar: 50000 }),
    ];
    expect(settlementTotals(list)).toEqual({ pending: 100000, paidTest: 50000 });
    expect(filterSettlements(list, 'pending').map((l) => l.id)).toEqual(['a']);
    expect(filterSettlements(list, 'paid').map((l) => l.id)).toEqual(['d']);
    expect(filterSettlements(list, 'all').map((l) => l.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('detalle de una liquidación', () => {
  it('el título dice el tipo y el periodo', () => {
    expect(settlementTitle(settlement())).toBe('Liquidación semanal · 2 feb – 8 feb 2026');
    expect(settlementTitle(settlement({ tipo: 'anticipo', periodo_inicio: '2026-02-04', periodo_fin: '2026-02-04' }))).toBe(
      'Liquidación anticipo · 4 feb 2026',
    );
  });

  it('abre en la primera pendiente con saldo por pagar; si no hay, en la más reciente (la primera de la lista); sin liquidaciones, en ninguna', () => {
    const list = [
      settlement({ id: 'a', estado: 'pagada_prueba' }),
      settlement({ id: 'b', estado: 'pendiente', monto_a_pagar: -500 }),
      settlement({ id: 'c', estado: 'pendiente', monto_a_pagar: 1000 }),
      settlement({ id: 'd', estado: 'pendiente', monto_a_pagar: 2000 }),
    ];
    expect(initialSelection(list)).toBe('c');
    expect(initialSelection(list.slice(0, 2))).toBe('a');
    expect(initialSelection([])).toBeNull();
  });

  it('los totales del pie suman las reservas con bruto, comisión y neto; los conceptos sin reserva no cuentan como reserva', () => {
    const items = [
      settlementItem({ id: 'a', monto_bruto: 100000, comision: 12000, monto_neto: 88000 }),
      settlementItem({ id: 'b', booking_id: 'bk-2', tipo: 'ajuste', monto_bruto: -24000, comision: -2880, monto_neto: -21120 }),
      settlementItem({ id: 'c', booking_id: null, tipo: 'saldo_anterior', monto_bruto: -8800, comision: 0, monto_neto: -8800, bookings: null }),
    ];
    expect(itemsTotals(items)).toEqual({ bookings: 2, gross: 67200, commission: 9120, net: 58080 });
    expect(itemsTotals([])).toEqual({ bookings: 0, gross: 0, commission: 0, net: 0 });
  });
});
