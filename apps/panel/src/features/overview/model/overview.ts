/** Lógica pura del Resumen de la agencia: avisos por resolver y las cifras del período (salidas, viajeros y plata). */

import { verificationNotice, type NoticeTone } from '@/features/agencies/model/verification';
import { weekMonday, canExecute, type Settlement } from '@/features/settlements/model/settlements';
import { daysUntilExpiry, rntValidity, type Agency } from '@/features/agencies/model/agency';
import { bogotaDate, hasDeparted, isCancelled, type Plan } from '@/features/plans/model/plan';
import { salesTotals, paidSales, type SaleRow } from '@/features/sales/model/sales';
import { cop, plural } from '@/shared/lib/format';
import { shortDay, addDays } from './dates';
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

/** Lo que se dispersará: suma de las liquidaciones pendientes con saldo a favor, el próximo lunes (o hoy si es lunes). */
export function nextPayout(settlements: Settlement[], today = new Date()): { date: string; amount: number } | null {
  const amount = settlements.filter(canExecute).reduce((s, l) => s + l.monto_a_pagar, 0);
  if (amount <= 0) return null;
  const todayISO = bogotaDate(today);
  const monday = weekMonday(todayISO);
  return { date: monday === todayISO ? todayISO : addDays(monday, 7), amount };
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
  key: 'departures' | 'travelers' | 'pending' | 'yours';
  label: string;
  value: string;
  /** Aclara el alcance de la cifra. */
  sub: string;
  tone: 'neutral' | 'warning';
  /** La cifra de la plata, destacada sobre el monte oscuro. */
  primary: boolean;
}

/** Las cuatro cifras del período con su texto; el próximo pago no depende del período (`nextPayoutKpi`). */
export function periodKpis(c: PeriodFigures, commissionPct: number): Kpi[] {
  return [
    {
      key: 'departures',
      label: 'Salidas',
      value: String(c.departures),
      sub:
        c.departures > 0
          ? `${c.departed} ya ${plural(c.departed, 'salió', 'salieron')} · ${c.upcoming} ${plural(c.upcoming, 'próxima', 'próximas')}`
          : 'Sin salidas en el período',
      tone: 'neutral',
      primary: false,
    },
    {
      key: 'travelers',
      label: 'Viajeros',
      value: String(c.travelers),
      sub: c.spots > 0 ? `${c.occupancy} % de ${c.spots} cupos` : 'Sin cupos en el período',
      tone: 'neutral',
      primary: false,
    },
    {
      key: 'pending',
      label: 'Pagos pendientes',
      value: `${c.pending} ${plural(c.pending, 'persona', 'personas')}`,
      sub: c.pending > 0 ? `${cop(c.toCollect)} por cobrar` : 'Todo pagado',
      tone: c.pending > 0 ? 'warning' : 'neutral',
      primary: false,
    },
    {
      key: 'yours',
      label: 'Te corresponde',
      value: cop(c.toReceive),
      sub: c.sold > 0 ? `Vendido ${cop(c.sold)} · comisión ${commissionPct} %` : 'Aún sin reservas pagadas',
      tone: 'neutral',
      primary: true,
    },
  ];
}

/** La quinta cifra: cuándo y cuánto se paga; una frase simple si no hay pagos o no se pudieron consultar. */
export function nextPayoutKpi(
  payout: { date: string; amount: number } | null,
  checked: boolean,
): { label: string; value: string; sub: string } {
  const label = 'Próximo pago';
  if (!checked) return { label, value: '—', sub: 'No pudimos consultar tus pagos ahora.' };
  if (!payout) return { label, value: 'Sin pagos', sub: 'No tienes pagos pendientes por ahora.' };
  return { label, value: shortDay(payout.date), sub: cop(payout.amount) };
}
