import { ExperienceCategory, PlanStatus } from '@/core/models/enums';
import { Plan, PlanDate } from '@/core/models/plan';
import { localDate, utcDate } from '@/core/utils/dates';

/**
 * Salidas canceladas por la agencia (T5, D-f): `plan_dates.cancelada_at` y `motivo_cancelacion`
 * (0021). La cancelación devuelve los cupos y la RLS sigue dejando ver la fecha (el viajero con una
 * reserva en ella la necesita), así que el modelo las saca de todo lo que se ofrece, además del filtro
 * de la consulta. Reloj fijo: jueves 26 de noviembre de 2026, 12:00 en Bogotá.
 */

const NOW = utcDate(2026, 11, 26, 17);

const date = (id: string, day: number, { spots = 10, cancelled = false }: { spots?: number; cancelled?: boolean } = {}) =>
  new PlanDate({
    id,
    planId: 'p',
    date: localDate(2026, 11, day),
    totalSpots: 10,
    availableSpots: spots,
    cancelledAt: cancelled ? utcDate(2026, 11, 25, 15) : null,
    cancellationReason: cancelled ? 'Cierre de la vía por derrumbe' : null,
  });

const plan = (dates: PlanDate[]) =>
  new Plan({
    id: 'p',
    agencyId: 'a',
    title: 'Plan',
    destination: 'Guatapé',
    category: ExperienceCategory.relax,
    priceCop: 100000,
    status: PlanStatus.published,
    departureMinutes: 7 * 60,
    dates,
  });

describe('PlanDate.fromMap: cancelada_at y motivo_cancelacion', () => {
  const row = (extra: Record<string, unknown> = {}) => ({
    id: 'pd',
    plan_id: 'p',
    fecha: '2026-11-29',
    cupo_total: 10,
    cupo_disponible: 10,
    ...extra,
  });

  test('cancelada: el instante, el motivo e isCancelled', () => {
    const d = PlanDate.fromMap(
      row({ cancelada_at: '2026-11-25T15:00:00+00:00', motivo_cancelacion: '  Cierre de la vía por derrumbe ' }),
    );
    expect(d.cancelledAt).toEqual(utcDate(2026, 11, 25, 15));
    expect(d.cancellationReason).toBe('Cierre de la vía por derrumbe');
    expect(d.isCancelled).toBe(true);
  });

  test('sin las columnas (antes de 0021) o en null: no está cancelada', () => {
    for (const d of [PlanDate.fromMap(row()), PlanDate.fromMap(row({ cancelada_at: null, motivo_cancelacion: null }))]) {
      expect(d.cancelledAt).toBeNull();
      expect(d.cancellationReason).toBeNull();
      expect(d.isCancelled).toBe(false);
    }
  });

  test('Plan.fromMap también las marca', () => {
    const p = Plan.fromMap({
      id: 'p',
      agency_id: 'a',
      titulo: 'T',
      destino: 'D',
      precio_cop: 1000,
      plan_dates: [row({ id: 'viva' }), row({ id: 'cancelada', cancelada_at: '2026-11-25T15:00:00+00:00', motivo_cancelacion: 'Lluvias' })],
    });
    expect(p.dates.map((d) => [d.id, d.isCancelled])).toEqual([
      ['viva', false],
      ['cancelada', true],
    ]);
  });
});

describe('Plan: las salidas canceladas no se ofrecen', () => {
  test('availableDatesAt la quita aunque tenga cupos (la cancelación los devolvió)', () => {
    const p = plan([date('cancelada', 28, { cancelled: true }), date('viva', 29)]);
    expect(p.availableDatesAt(NOW).map((d) => d.id)).toEqual(['viva']);
  });

  test('upcomingDatesAt: sin canceladas ni partidas, con las agotadas, de la más cercana a la más lejana', () => {
    const p = plan([
      date('tarde', 30),
      date('agotada', 29, { spots: 0 }),
      date('cancelada', 28, { cancelled: true }),
      date('salio', 25),
      date('pronto', 27),
    ]);
    expect(p.upcomingDatesAt(NOW).map((d) => d.id)).toEqual(['pronto', 'agotada', 'tarde']);
    expect(p.availableDatesAt(NOW).map((d) => d.id)).toEqual(['pronto', 'tarde']);
  });

  test('hasDepartureOn: un día cuya única salida se canceló no cuenta (filtro de fecha del catálogo)', () => {
    const p = plan([date('cancelada', 28, { cancelled: true }), date('viva', 29)]);
    expect(p.hasDepartureOn(localDate(2026, 11, 28), NOW)).toBe(false);
    expect(p.hasDepartureOn(localDate(2026, 11, 29), NOW)).toBe(true);
  });
});
