import { describe, expect, it } from 'vitest';
import {
  overviewNotices,
  periodFigures,
  nextPayoutKpi,
  periodKpis,
  nextPayout,
  RNT_RENEWAL_URL,
} from '@/features/overview/model/overview';
import { toDate, shortDay, longDay, rangeText, addDays } from '@/features/overview/model/dates';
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
    expect(nextPayout(items, TODAY)).toEqual({ date: '2026-10-26', amount: 372800 }); // HOY es domingo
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

describe('kpisDelPeriodo', () => {
  const kpis = (partial: Parameters<typeof periodKpis>[0], pct = 12) => Object.fromEntries(periodKpis(partial, pct).map((k) => [k.key, k]));
  const empty = periodFigures([], [], dayPeriod('2026-11-05'));

  it('las cuatro cifras del período, en orden, con su alcance', () => {
    const c = {
      ...empty,
      departures: 12,
      departed: 5,
      upcoming: 7,
      travelers: 48,
      spots: 288,
      occupancy: 17,
      pending: 2,
      toCollect: 330000,
      sold: 6981000,
      commission: 837720,
      toReceive: 6143280,
    };
    expect(periodKpis(c, 12).map((k) => k.key)).toEqual(['departures', 'travelers', 'pending', 'yours']);
    const k = kpis(c);
    expect([k.departures.label, k.departures.value, k.departures.sub]).toEqual(['Salidas', '12', '5 ya salieron · 7 próximas']);
    expect([k.travelers.label, k.travelers.value, k.travelers.sub]).toEqual(['Viajeros', '48', '17 % de 288 cupos']);
    expect([k.pending.label, k.pending.value, k.pending.sub, k.pending.tone]).toEqual([
      'Pagos pendientes',
      '2 personas',
      `${cop(330000)} por cobrar`,
      'warning',
    ]);
    expect([k.yours.label, k.yours.value, k.yours.sub, k.yours.primary]).toEqual([
      'Te corresponde',
      cop(6143280),
      `Vendido ${cop(6981000)} · comisión 12 %`,
      true,
    ]);
  });

  it('la comisión sale de la agencia, no de un 12 fijo', () => {
    expect(kpis({ ...empty, sold: 1000 }, 15).yours.sub).toContain('comisión 15 %');
  });

  it('singulares', () => {
    const k = kpis({ ...empty, departures: 2, departed: 1, upcoming: 1, pending: 1, toCollect: 5000 });
    expect(k.departures.sub).toBe('1 ya salió · 1 próxima');
    expect(k.pending.value).toBe('1 persona');
  });

  it('sin nada dice por qué es cero, y sin pendientes dice que todo está pagado', () => {
    const k = kpis(empty);
    expect(k.departures).toMatchObject({ value: '0', sub: 'Sin salidas en el período' });
    expect(k.travelers).toMatchObject({ value: '0', sub: 'Sin cupos en el período' });
    expect(k.pending).toMatchObject({ value: '0 personas', sub: 'Todo pagado', tone: 'neutral' });
    expect(k.yours).toMatchObject({ value: cop(0), sub: 'Aún sin reservas pagadas' });
  });
});

describe('kpiProximoPago', () => {
  it('el día y el monto, o una frase simple si no hay o no se pudo consultar', () => {
    expect(nextPayoutKpi({ date: '2026-11-09', amount: 2151600 }, true)).toEqual({
      label: 'Próximo pago',
      value: 'lun 9 nov',
      sub: cop(2151600),
    });
    expect(nextPayoutKpi(null, true)).toEqual({
      label: 'Próximo pago',
      value: 'Sin pagos',
      sub: 'No tienes pagos pendientes por ahora.',
    });
    expect(nextPayoutKpi(null, false)).toEqual({
      label: 'Próximo pago',
      value: '—',
      sub: 'No pudimos consultar tus pagos ahora.',
    });
  });
});
