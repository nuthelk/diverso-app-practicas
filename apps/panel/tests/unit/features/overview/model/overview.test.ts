import { describe, expect, it } from 'vitest';
import {
  overviewNotices,
  periodFigures,
  payoutCard,
  periodChanges,
  periodKpis,
  type PeriodChanges,
  nextPayout,
  RNT_RENEWAL_URL,
} from '@/features/overview/model/overview';
import { toDate, shortDay, longDay, rangeText, addDays } from '@/features/overview/model/dates';
import type { Trends } from '@/features/overview/model/trends';
import { dayPeriod, rangePeriod } from '@/features/overview/model/period';
import type { Departure } from '@/features/overview/model/departures';
import { cop } from '@/shared/lib/format';
import { agency, inTimeZone, planDate, TODAY, settlement, plan, sale } from '@tests/fixtures';

/** 21:00 en Bogotá del domingo 25-oct = 02:00 UTC del lunes 26: un navegador adelantado ya ve el lunes. */
const SUNDAY_NIGHT = new Date(Date.UTC(2026, 9, 26, 2, 0, 0));
const ZONES = ['America/Bogota', 'Asia/Tokyo', 'Pacific/Kiritimati', 'America/Los_Angeles'];

describe('fechas en español', () => {
  it('diaLargo: día de la semana con mayúscula, día y mes (largo o corto)', () => {
    expect(longDay('2026-11-05')).toBe('Jueves 5 de noviembre');
    expect(longDay('2026-11-09', 'short')).toBe('Lunes 9 de nov');
    expect(longDay('2026-10-25')).toBe('Domingo 25 de octubre');
  });

  it('diaCorto: «lun 9 nov»', () => {
    expect(shortDay('2026-11-09')).toBe('lun 9 nov');
    expect(shortDay('2026-12-20')).toBe('dom 20 dic');
  });

  it('rangoTexto: un mes o dos', () => {
    expect(rangeText('2026-11-02', '2026-11-08')).toBe('Del 2 al 8 de noviembre');
    expect(rangeText('2026-10-26', '2026-11-01')).toBe('Del 26 de octubre al 1 de noviembre');
  });

  it('sumarDias cruza de mes y de año sin depender de la zona', () => {
    for (const zone of ZONES) {
      expect(inTimeZone(zone, () => addDays('2026-10-31', 1)), zone).toBe('2026-11-01');
      expect(inTimeZone(zone, () => addDays('2026-12-31', 1)), zone).toBe('2027-01-01');
      expect(inTimeZone(zone, () => toDate('2026-11-05').getDate()), zone).toBe(5);
    }
  });
});

describe('proximoPago', () => {
  const items = [
    settlement({ id: 'l1', monto_a_pagar: 272800 }),
    settlement({ id: 'l2', monto_a_pagar: 100000 }),
    settlement({ id: 'l3', monto_a_pagar: -5000 }), // saldo negativo: no se dispersa
    settlement({ id: 'l4', estado: 'pagada_prueba', monto_a_pagar: 999999 }),
    settlement({ id: 'l5', estado: 'compensada', monto_a_pagar: 50000 }),
  ];

  it('suma las pendientes con saldo a favor y lo paga el próximo lunes', () => {
    expect(nextPayout(items, TODAY)).toEqual({ date: '2026-10-26', amount: 372800, from: '2026-02-02', to: '2026-02-08' }); // HOY es domingo
  });

  it('si hoy es lunes, el pago es hoy; si es martes, el lunes siguiente', () => {
    expect(nextPayout(items, new Date(2026, 9, 26, 9))?.date).toBe('2026-10-26');
    expect(nextPayout(items, new Date(2026, 9, 27, 9))?.date).toBe('2026-11-02');
  });

  it('cuenta el lunes desde el día de Bogotá aunque el navegador ya esté en el lunes', () => {
    for (const zone of ZONES) {
      expect(inTimeZone(zone, () => nextPayout(items, SUNDAY_NIGHT))?.date, zone).toBe('2026-10-26');
    }
    // El lunes 26 a las 21:00 en Bogotá (martes 02:00 UTC) todavía es lunes: el pago es hoy.
    const mondayNight = new Date(Date.UTC(2026, 9, 27, 2, 0, 0));
    for (const zone of ZONES) {
      expect(inTimeZone(zone, () => nextPayout(items, mondayNight))?.date, zone).toBe('2026-10-26');
    }
  });

  it('sin pendientes con saldo no hay próximo pago', () => {
    expect(nextPayout([], TODAY)).toBeNull();
    expect(nextPayout(items.slice(2), TODAY)).toBeNull();
  });
});

describe('avisosResumen', () => {
  const plans = [plan('Guatapé', [planDate({ fecha: '2026-11-01' })])];
  const keys = (a: ReturnType<typeof overviewNotices>) => a.map((x) => x.key);

  it('agencia al día: ningún aviso', () => {
    expect(overviewNotices({ agency: agency(), plans, hasAccount: true, today: TODAY })).toEqual([]);
  });

  it('RNT por vencer: urgente, con los días restantes y «Renovar RNT»', () => {
    const [a] = overviewNotices({
      agency: agency({ rnt_vigente_hasta: '2026-11-14' }),
      plans,
      hasAccount: true,
      today: TODAY,
    });
    // Mismo texto que el banner de las demás secciones: dice qué hacer, no solo qué pasa.
    expect(a).toMatchObject({
      key: 'rnt',
      tone: 'warning',
      urgent: true,
      label: 'Urgente · en 20 días',
      text: 'Tu RNT vence el 14 de noviembre de 2026 (en 20 días). Renuévalo a tiempo para no dejar de vender.',
      action: { text: 'Renovar RNT', url: RNT_RENEWAL_URL },
    });
  });

  it('la etiqueta del RNT dice hoy, mañana o los días', () => {
    const label = (to: string) =>
      overviewNotices({ agency: agency({ rnt_vigente_hasta: to }), plans, hasAccount: true, today: TODAY })[0].label;
    expect(label('2026-10-25')).toBe('Urgente · hoy');
    expect(label('2026-10-26')).toBe('Urgente · mañana');
    expect(label('2026-10-30')).toBe('Urgente · en 5 días');
  });

  it('RNT vencido o sin vigencia: urgente, error que explica que no se muestran los planes', () => {
    const v = overviewNotices({ agency: agency({ rnt_vigente_hasta: '2026-10-20' }), plans, hasAccount: true, today: TODAY });
    expect(v[0]).toMatchObject({ key: 'rnt', tone: 'error', urgent: true, label: 'Urgente' });
    expect(v[0].text).toContain('tus planes no se muestran');
    expect(v[0].text).toContain('Renueva el registro y envíanos el soporte');
    expect(v[0].action).toEqual({ text: 'Renovar RNT', url: RNT_RENEWAL_URL });
    const s = overviewNotices({ agency: agency({ rnt_vigente_hasta: null }), plans, hasAccount: true, today: TODAY });
    expect(s[0]).toMatchObject({ key: 'rnt', tone: 'error', urgent: true });
  });

  it('verificación pendiente: invita a preparar planes; rechazada: dice el motivo y es urgente', () => {
    const p = overviewNotices({ agency: agency({ estado_verificacion: 'pendiente' }), plans: [], hasAccount: false, today: TODAY });
    expect(keys(p)).toEqual(['verification']); // sin otros avisos mientras no esté verificada
    expect(p[0]).toMatchObject({ urgent: false, label: 'Pendiente' });
    expect(p[0].action).toEqual({ text: 'Crear un plan', path: '/planes/nuevo' });
    const r = overviewNotices({
      agency: agency({ estado_verificacion: 'rechazado', motivo_rechazo: 'RNT ilegible' }),
      plans,
      hasAccount: true,
      today: TODAY,
    });
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ key: 'verification', tone: 'error', urgent: true, label: 'Urgente' });
    expect(r[0].text).toContain('RNT ilegible');
    expect(r[0].text).toContain('Corrige tus datos y escríbenos');
  });

  it('si las salidas de hoy ya partieron y no hay otras, avisa que no hay salidas próximas', () => {
    const now = new Date(Date.UTC(2026, 10, 3, 2, 0, 0)); // lunes 21:00 en Bogotá
    const todayPlans = [plan('Guatapé', [planDate({ fecha: '2026-11-02' })])]; // sale 06:00
    const a = overviewNotices({ agency: agency(), plans: todayPlans, hasAccount: true, today: now });
    expect(a[0]).toMatchObject({ key: 'departures', urgent: false, action: { text: 'Agregar fechas', path: '/planes' } });
  });

  it('sin salidas futuras: pide agregar fechas, o crear el primer plan si no hay planes', () => {
    const noDates = overviewNotices({
      agency: agency(),
      plans: [plan('Guatapé', [planDate({ fecha: '2025-01-01' })])],
      hasAccount: true,
      today: TODAY,
    });
    expect(noDates[0]).toMatchObject({ key: 'departures', action: { text: 'Agregar fechas', path: '/planes' } });
    const noPlans = overviewNotices({ agency: agency(), plans: [], hasAccount: true, today: TODAY });
    expect(noPlans[0]).toMatchObject({
      key: 'departures',
      action: { text: 'Crear tu primer plan', path: '/planes/nuevo' },
    });
  });

  it('una salida futura cancelada no cuenta como salida próxima', () => {
    const onlyCancelled = [
      plan('Guatapé', [
        planDate({
          fecha: '2026-11-01',
          cancelada_at: '2026-10-20T15:00:00+00:00',
          motivo_cancelacion: 'El río está crecido y no es seguro.',
        }),
      ]),
    ];
    const a = overviewNotices({ agency: agency(), plans: onlyCancelled, hasAccount: true, today: TODAY });
    expect(a[0]).toMatchObject({ key: 'departures', action: { text: 'Agregar fechas', path: '/planes' } });
  });

  it('sin cuenta para pagos: pendiente y lleva a registrarla; si no se pudo saber (null) no avisa', () => {
    const a = overviewNotices({ agency: agency(), plans, hasAccount: false, today: TODAY });
    expect(a[0]).toMatchObject({
      key: 'account',
      urgent: false,
      label: 'Pendiente',
      action: { text: 'Registrar cuenta', path: '/cuenta-dispersiones' },
    });
    expect(overviewNotices({ agency: agency(), plans, hasAccount: null, today: TODAY })).toEqual([]);
  });

  it('con RNT vencido no pide fechas (ya no se muestra nada) pero sí la cuenta; lo urgente va primero', () => {
    const a = overviewNotices({
      agency: agency({ rnt_vigente_hasta: '2026-10-20' }),
      plans: [],
      hasAccount: false,
      today: TODAY,
    });
    expect(keys(a)).toEqual(['rnt', 'account']);
    expect(a.map((x) => x.urgent)).toEqual([true, false]);
  });

  it('orden: RNT urgente, luego salidas y cuenta (lo pendiente)', () => {
    const a = overviewNotices({
      agency: agency({ rnt_vigente_hasta: '2026-11-14' }),
      plans: [],
      hasAccount: false,
      today: TODAY,
    });
    expect(keys(a)).toEqual(['rnt', 'departures', 'account']);
  });
});

const departure = (partial: Partial<Departure>): Departure => ({
  id: 's',
  planId: 'p',
  date: '2026-11-05',
  time: '06:30',
  title: 'Río Claro',
  place: 'Puerto Triunfo',
  booked: 0,
  total: 24,
  free: 24,
  percent: 0,
  departed: false,
  today: false,
  pending: 0,
  sold: 0,
  cancelled: false,
  ...partial,
});

describe('cifrasDelPeriodo', () => {
  const period = rangePeriod('2026-11-05', '2026-11-12');
  const departures = [
    departure({ id: 'a', booked: 5, total: 24, departed: true }),
    departure({ id: 'b', booked: 7, total: 24 }),
    departure({ id: 'c', booked: 0, total: 12 }),
  ];
  const sales = [
    sale({ booking_id: '1', fecha: '2026-11-05', pax: 2, monto_total: 200000, comision: 24000, saldo_agencia: 176000 }),
    sale({ booking_id: '2', fecha: '2026-11-12', booking_estado: 'completada', monto_total: 100000, comision: 12000, saldo_agencia: 88000 }),
    sale({ booking_id: '3', fecha: '2026-11-06', pax: 3, booking_estado: 'pendiente_pago', monto_total: 330000 }),
    sale({ booking_id: '4', fecha: '2026-11-06', pax: 1, booking_estado: 'pendiente_pago', monto_total: 110000 }),
    sale({ booking_id: '5', fecha: '2026-11-06', booking_estado: 'cancelada' }),
    sale({ booking_id: '6', fecha: '2026-11-13' }), // fuera del período
    sale({ booking_id: '7', fecha: '2026-11-04' }), // fuera del período
  ];

  it('salidas, viajeros y ocupación salen de las salidas del período', () => {
    expect(periodFigures(departures, [], period)).toMatchObject({
      departures: 3,
      departed: 1,
      upcoming: 2,
      travelers: 12,
      spots: 60,
      occupancy: 20,
    });
  });

  it('lo pagado y lo pendiente salen de las ventas de los viajes del período, no de otras fechas ni canceladas', () => {
    expect(periodFigures(departures, sales, period)).toMatchObject({
      sold: 300000,
      commission: 36000,
      toReceive: 264000,
      pending: 4,
      toCollect: 440000,
    });
  });

  it('una salida cancelada no cuenta en las salidas, los viajeros ni la ocupación', () => {
    const withCancelled = [...departures, departure({ id: 'x', booked: 0, total: 24, cancelled: true })];
    expect(periodFigures(withCancelled, [], period)).toMatchObject({
      departures: 3,
      departed: 1,
      upcoming: 2,
      travelers: 12,
      spots: 60,
      occupancy: 20,
    });
  });

  it('sin salidas ni ventas todo es cero (y la ocupación no divide por cero)', () => {
    expect(periodFigures([], [], dayPeriod('2026-11-05'))).toEqual({
      departures: 0,
      departed: 0,
      upcoming: 0,
      travelers: 0,
      spots: 0,
      occupancy: 0,
      pending: 0,
      toCollect: 0,
      sold: 0,
      commission: 0,
      toReceive: 0,
    });
  });
});

describe('variación frente al período anterior', () => {
  const empty = periodFigures([], [], dayPeriod('2026-11-05'));
  const figures = (partial: Partial<typeof empty>) => ({ ...empty, ...partial });

  it('ventas, viajeros y saldo en porcentaje; la ocupación en puntos', () => {
    const changes = periodChanges(
      figures({ sold: 1180000, travelers: 55, toReceive: 1000000, occupancy: 71, spots: 100 }),
      figures({ sold: 1000000, travelers: 50, toReceive: 1250000, occupancy: 74, spots: 90 }),
      true,
    );
    expect(changes).toEqual({
      sold: { delta: '18 %', direction: 'up' },
      travelers: { delta: '10 %', direction: 'up' },
      toReceive: { delta: '20 %', direction: 'down' },
      occupancy: { delta: '3 pts', direction: 'down' },
    });
  });

  it('si las ventas del período anterior no se pudieron leer, solo se comparan viajeros y ocupación (salen de los planes)', () => {
    const changes = periodChanges(
      figures({ sold: 500, travelers: 20, toReceive: 400, occupancy: 60, spots: 40 }),
      figures({ sold: 0, travelers: 10, toReceive: 0, occupancy: 50, spots: 20 }),
      false,
    );
    expect(changes.sold).toBeNull();
    expect(changes.toReceive).toBeNull();
    expect(changes.travelers).toEqual({ delta: '100 %', direction: 'up' });
    expect(changes.occupancy).toEqual({ delta: '10 pts', direction: 'up' });
  });

  it('un período anterior sin cupos no da variación de ocupación', () => {
    const changes = periodChanges(figures({ occupancy: 60, spots: 40 }), figures({ occupancy: 0, spots: 0 }), true);
    expect(changes.occupancy).toBeNull();
  });
});

describe('periodKpis', () => {
  const none: PeriodChanges = { sold: null, travelers: null, toReceive: null, occupancy: null };
  const flat: Trends = { sold: [], toReceive: [], travelers: [], occupancy: [] };
  const empty = periodFigures([], [], dayPeriod('2026-11-05'));
  const kpis = (c: typeof empty, pct = 12, changes = none, trends = flat) => Object.fromEntries(periodKpis(c, pct, changes, trends).map((k) => [k.key, k]));

  const c = { ...empty, travelers: 46, spots: 62, occupancy: 74, sold: 9504000, commission: 950400, toReceive: 8553600 };

  it('las cuatro cifras del período, en orden', () => {
    expect(periodKpis(c, 10, none, flat).map((k) => [k.key, k.label])).toEqual([
      ['sold', 'Ventas pagadas'],
      ['travelers', 'Viajeros'],
      ['toReceive', 'Saldo a recibir'],
      ['occupancy', 'Ocupación promedio'],
    ]);
    const k = kpis(c, 10);
    expect(k.sold.value).toBe(cop(9504000));
    expect(k.travelers.value).toBe('46');
    expect(k.toReceive.value).toBe(cop(8553600));
    expect(k.occupancy.value).toBe('74 %');
  });

  it('el saldo aclara que es neto de la comisión de la agencia, no de un 12 fijo', () => {
    expect(kpis(c, 10).toReceive.sub).toBe('Neto de comisión (10 %)');
    expect(kpis(c, 15).toReceive.sub).toBe('Neto de comisión (15 %)');
  });

  it('cada cifra lleva su variación y su tendencia; las ventas dicen contra qué se comparan', () => {
    const k = kpis(
      c,
      10,
      {
        sold: { delta: '18 %', direction: 'up' },
        travelers: { delta: '9 %', direction: 'up' },
        toReceive: null,
        occupancy: { delta: '3 pts', direction: 'down' },
      },
      { sold: [1, 2, 3], toReceive: [1, 2], travelers: [3, 4, 5], occupancy: [8, 7, 6] },
    );
    expect(k.sold).toMatchObject({ delta: '18 %', direction: 'up', sub: 'vs. período anterior', trend: [1, 2, 3] });
    expect(k.travelers).toMatchObject({ delta: '9 %', direction: 'up', trend: [3, 4, 5] });
    expect(k.toReceive).toMatchObject({ trend: [1, 2] });
    expect(k.toReceive.delta).toBeUndefined();
    expect(k.occupancy).toMatchObject({ delta: '3 pts', direction: 'down', trend: [8, 7, 6] });
  });

  it('una tendencia sin forma (un punto o todo en cero) no se dibuja', () => {
    const k = kpis(c, 10, none, { sold: [0, 0, 0], toReceive: [5], travelers: [], occupancy: [3, 3, 3] });
    expect(k.sold.trend).toBeUndefined();
    expect(k.toReceive.trend).toBeUndefined();
    expect(k.travelers.trend).toBeUndefined();
    expect(k.occupancy.trend).toEqual([3, 3, 3]);
  });

  it('sin ventas pagadas lo dice; sin cupos no hay ocupación que mostrar', () => {
    const k = kpis(empty);
    expect(k.sold).toMatchObject({ value: cop(0), sub: 'Aún sin reservas pagadas' });
    expect(k.travelers.value).toBe('0');
    expect(k.occupancy).toMatchObject({ value: '—', sub: 'Sin cupos en el período' });
  });
});

describe('payoutCard · la tarjeta del próximo pago', () => {
  const account = { bank: 'Bancolombia', last4: '4821' };

  it('monto, día, la semana que se paga y la cuenta de destino', () => {
    expect(payoutCard({ date: '2026-12-14', amount: 2315400, from: '2026-11-30', to: '2026-12-06' }, true, account)).toEqual({
      amount: cop(2315400),
      date: 'lunes 14 dic',
      detail: 'Semana del 30 nov al 6 dic · a Bancolombia ···· 4821',
    });
  });

  it('varias liquidaciones: del primer al último día que cubren', () => {
    expect(payoutCard({ date: '2026-12-14', amount: 5, from: '2026-11-23', to: '2026-12-06' }, true, account).detail).toBe(
      'Del 23 nov al 6 dic · a Bancolombia ···· 4821',
    );
  });

  it('sin cuenta registrada dice solo la semana', () => {
    expect(payoutCard({ date: '2026-12-14', amount: 5, from: '2026-11-30', to: '2026-12-06' }, true, null).detail).toBe('Semana del 30 nov al 6 dic');
  });

  it('sin pagos pendientes, o sin poder consultarlos, lo dice en lenguaje simple', () => {
    expect(payoutCard(null, true, account)).toEqual({ amount: 'Sin pagos', date: null, detail: 'No tienes pagos pendientes por ahora.' });
    expect(payoutCard(null, false, null)).toEqual({ amount: '—', date: null, detail: 'No pudimos consultar tus pagos ahora.' });
  });
});
