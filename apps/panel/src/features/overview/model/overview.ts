/** Lógica pura del Resumen de la agencia: avisos por resolver y las cifras del período (salidas, viajeros y plata). */

import { verificationNotice, type NoticeTone } from '@/features/agencies/model/verification';
import { weekMonday, canExecute, type Settlement } from '@/features/settlements/model/settlements';
import { daysUntilExpiry, rntValidity, type Agency } from '@/features/agencies/model/agency';
import { bogotaDate, hasDeparted, isCancelled, type Plan } from '@/features/plans/model/plan';
import { salesTotals, paidSales, type SaleRow } from '@/features/sales/model/sales';
import { cop } from '@/shared/lib/format';
import { addDays, dayMonth, daysIn, weekdayDate } from './dates';
import { percentChange, pointsChange, type Change, type Trends } from './trends';
import type { Period } from './period';
import { activeDepartures, type Departure } from './departures';

/**
 * Dónde se renueva el RNT: el Registro Nacional de Turismo es externo al panel (la verificación la registra el equipo
 * Diverso con el soporte que envía la agencia). Único lugar donde vive el enlace.
 */
export const RNT_RENEWAL_URL = 'https://rnt.rue.com.co/';

/* Por resolver ---------------------------------------------------------- */

export interface OverviewNotice {
  key: 'verification' | 'rnt' | 'departures' | 'account';
  tone: NoticeTone;
  /** Lo que se resuelve hoy: va primero y en el color de urgencia. */
  urgent: boolean;
  /** «Urgente · hoy» o «Pendiente»: sobre el texto. */
  label: string;
  text: string;
  /** Una ruta del panel o, para lo que se hace fuera de él (renovar el RNT), una dirección externa. */
  action?: { text: string; path: string } | { text: string; url: string };
}

/** «Urgente · hoy», «Urgente · mañana» o «Urgente · en 12 días»; sin plazo (vencido o sin vigencia) solo «Urgente». */
function rntLabel(a: Agency, today: Date): string {
  const days = rntValidity(a, today) === 'expiring' ? daysUntilExpiry(a, today) : null;
  if (days === null) return 'Urgente';
  return days <= 0 ? 'Urgente · hoy' : days === 1 ? 'Urgente · mañana' : `Urgente · en ${days} días`;
}

/**
 * Lo accionable de la agencia, lo urgente primero (el RNT vencido o por vencer, la verificación rechazada) y
 * después lo pendiente. `hasAccount` es null si no se pudo consultar (entonces no se avisa). Una agencia sin
 * verificar solo ve el aviso de su verificación.
 */
export function overviewNotices(data: {
  agency: Agency;
  plans: Plan[];
  hasAccount: boolean | null;
  today?: Date;
}): OverviewNotice[] {
  const { agency, plans, hasAccount, today = new Date() } = data;

  // Verificación y RNT: el mismo texto del banner de las demás secciones (qué pasa y qué hacer).
  const verification = verificationNotice(agency, today);
  if (agency.estado_verificacion === 'rechazado') {
    return [{ key: 'verification', ...verification!, urgent: true, label: 'Urgente' }];
  }
  if (agency.estado_verificacion === 'pendiente') {
    return [
      {
        key: 'verification',
        ...verification!,
        urgent: false,
        label: 'Pendiente',
        action: { text: 'Crear un plan', path: '/planes/nuevo' },
      },
    ];
  }

  const notices: OverviewNotice[] = [];
  const validity = rntValidity(agency, today);
  const noRnt = validity === 'expired' || validity === 'missing';
  if (verification) {
    notices.push({
      key: 'rnt',
      ...verification,
      urgent: true,
      label: rntLabel(agency, today),
      action: { text: 'Renovar RNT', url: RNT_RENEWAL_URL },
    });
  }

  // Una salida cancelada no es una salida próxima: no se vende.
  const hasDepartures = plans.some(
    (p) => p.estado === 'publicado' && p.plan_dates.some((d) => !isCancelled(d) && !hasDeparted(p, d, today)),
  );
  if (!noRnt && !hasDepartures) {
    notices.push({
      key: 'departures',
      tone: 'warning',
      urgent: false,
      label: 'Pendiente',
      text: 'No tienes salidas próximas: nadie puede reservar con tu agencia.',
      action:
        plans.length === 0
          ? { text: 'Crear tu primer plan', path: '/planes/nuevo' }
          : { text: 'Agregar fechas', path: '/planes' },
    });
  }
  if (hasAccount === false) {
    notices.push({
      key: 'account',
      tone: 'warning',
      urgent: false,
      label: 'Pendiente',
      text: 'Aún no registras la cuenta donde recibirás tus pagos.',
      action: { text: 'Registrar cuenta', path: '/cuenta-dispersiones' },
    });
  }
  // Estable: dentro de cada grupo se conserva el orden de arriba.
  return [...notices.filter((a) => a.urgent), ...notices.filter((a) => !a.urgent)];
}

/* Cifras del período -------------------------------------------------- */

/**
 * Lo que se dispersará: suma de las liquidaciones pendientes con saldo a favor, el próximo lunes (o hoy si es lunes), y
 * los días que cubren (del primero al último de sus periodos).
 */
export function nextPayout(
  settlements: Settlement[],
  today = new Date(),
): { date: string; amount: number; from: string; to: string } | null {
  const due = settlements.filter(canExecute);
  const amount = due.reduce((s, l) => s + l.monto_a_pagar, 0);
  if (amount <= 0) return null;
  const todayISO = bogotaDate(today);
  const monday = weekMonday(todayISO);
  return {
    date: monday === todayISO ? todayISO : addDays(monday, 7),
    amount,
    from: due.map((l) => l.periodo_inicio).reduce((a, b) => (a < b ? a : b)),
    to: due.map((l) => l.periodo_fin).reduce((a, b) => (a > b ? a : b)),
  };
}

export interface PeriodFigures {
  departures: number;
  departed: number;
  upcoming: number;
  travelers: number;
  spots: number;
  /** 0–100, de los cupos de las salidas. */
  occupancy: number;
  /** Personas con reserva sin pagar en los viajes del período. */
  pending: number;
  toCollect: number;
  /** Lo pagado en los viajes del período. */
  sold: number;
  commission: number;
  /** Lo que le corresponde a la agencia: lo vendido menos la comisión de Diverso. */
  toReceive: number;
}

/**
 * Las cifras de un período: salidas, viajeros y ocupación salen de las `departures` (las del período, sin las
 * canceladas); la plata, de las ventas de los viajes del período (la vista trae la fecha del viaje, no la de la compra).
 */
export function periodFigures(all: Departure[], sales: SaleRow[], period: Pick<Period, 'from' | 'to'>): PeriodFigures {
  const departures = activeDepartures(all);
  const inPeriod = sales.filter((v) => v.fecha >= period.from && v.fecha <= period.to);
  const paid = salesTotals(paidSales(inPeriod));
  const unpaid = inPeriod.filter((v) => v.booking_estado === 'pendiente_pago');
  const travelers = departures.reduce((s, x) => s + x.booked, 0);
  const spots = departures.reduce((s, x) => s + x.total, 0);
  const departed = departures.filter((s) => s.departed).length;
  return {
    departures: departures.length,
    departed,
    upcoming: departures.length - departed,
    travelers,
    spots,
    occupancy: spots > 0 ? Math.round((travelers / spots) * 100) : 0,
    pending: unpaid.reduce((s, v) => s + v.pax, 0),
    toCollect: unpaid.reduce((s, v) => s + v.monto_total, 0),
    sold: paid.total,
    commission: paid.commission,
    toReceive: paid.balance,
  };
}

export interface Kpi {
  key: 'sold' | 'travelers' | 'toReceive' | 'occupancy';
  label: string;
  value: string;
  /** Aclara el alcance de la cifra o contra qué se compara. */
  sub?: string;
  /** Cuánto cambió frente al período anterior de igual largo («18 %»), con su sentido. */
  delta?: string;
  direction?: 'up' | 'down';
  /** La línea de tendencia dentro del período; ausente si no tiene forma que dibujar. */
  trend?: number[];
}

/** La variación de cada cifra frente al período anterior; null donde no hay con qué comparar. */
export interface PeriodChanges {
  sold: Change | null;
  travelers: Change | null;
  toReceive: Change | null;
  occupancy: Change | null;
}

/**
 * Las cifras del período contra las del período anterior de igual largo. Viajeros y ocupación salen de las salidas
 * (siempre están); la plata, de las ventas de ese período anterior: si no se pudieron leer (`salesKnown` falso) no se
 * dice nada de ella en vez de comparar contra un cero inventado.
 */
export function periodChanges(current: PeriodFigures, previous: PeriodFigures, salesKnown: boolean): PeriodChanges {
  return {
    sold: salesKnown ? percentChange(current.sold, previous.sold) : null,
    travelers: percentChange(current.travelers, previous.travelers),
    toReceive: salesKnown ? percentChange(current.toReceive, previous.toReceive) : null,
    occupancy: previous.spots > 0 ? pointsChange(current.occupancy, previous.occupancy) : null,
  };
}

/** Una línea de tendencia con menos de dos puntos, o sin ninguna venta ni viajero, no dice nada. */
const usable = (series: number[]) => (series.length >= 2 && series.some((v) => v !== 0) ? series : undefined);

/** Las cuatro cifras del período con su texto, su variación y su tendencia; el próximo pago no depende del período (`payoutCard`). */
export function periodKpis(c: PeriodFigures, commissionPct: number, changes: PeriodChanges, trends: Trends): Kpi[] {
  const withChange = (change: Change | null) => (change ? { delta: change.delta, direction: change.direction } : {});
  return [
    {
      key: 'sold',
      label: 'Ventas pagadas',
      value: cop(c.sold),
      sub: changes.sold ? 'vs. período anterior' : c.sold === 0 ? 'Aún sin reservas pagadas' : undefined,
      ...withChange(changes.sold),
      trend: usable(trends.sold),
    },
    { key: 'travelers', label: 'Viajeros', value: String(c.travelers), ...withChange(changes.travelers), trend: usable(trends.travelers) },
    {
      key: 'toReceive',
      label: 'Saldo a recibir',
      value: cop(c.toReceive),
      sub: `Neto de comisión (${commissionPct} %)`,
      ...withChange(changes.toReceive),
      trend: usable(trends.toReceive),
    },
    {
      key: 'occupancy',
      label: 'Ocupación promedio',
      value: c.spots > 0 ? `${c.occupancy} %` : '—',
      sub: c.spots > 0 ? undefined : 'Sin cupos en el período',
      ...withChange(changes.occupancy),
      trend: usable(trends.occupancy),
    },
  ];
}

/** La tarjeta del próximo pago: el monto, el día y a qué semana y cuenta corresponde; una frase simple si no hay pagos o no se pudieron consultar. */
export interface PayoutCard {
  amount: string;
  /** «lunes 14 dic»; null si no hay un pago que fechar. */
  date: string | null;
  detail: string;
}

export function payoutCard(
  payout: { date: string; amount: number; from: string; to: string } | null,
  checked: boolean,
  account: { bank: string; last4: string } | null,
): PayoutCard {
  if (!checked) return { amount: '—', date: null, detail: 'No pudimos consultar tus pagos ahora.' };
  if (!payout) return { amount: 'Sin pagos', date: null, detail: 'No tienes pagos pendientes por ahora.' };
  const covered = `${daysIn(payout.from, payout.to) === 7 ? 'Semana del' : 'Del'} ${dayMonth(payout.from)} al ${dayMonth(payout.to)}`;
  return {
    amount: cop(payout.amount),
    date: weekdayDate(payout.date),
    detail: account ? `${covered} · a ${account.bank} ···· ${account.last4}` : covered,
  };
}
