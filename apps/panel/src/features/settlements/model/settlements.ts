/**
 * Liquidaciones y cuenta para dispersiones. MODO PRUEBA: ejecutar una liquidación solo la
 * marca «pagada_prueba» con una referencia PRUEBA-…; no se mueve dinero real.
 */

export const TEST_MODE_NOTICE = 'Dispersión de prueba — no se mueve dinero real';

export type SettlementType = 'semanal' | 'anticipo';
/** compensada: su saldo ≤ 0 se descontó en otra liquidación. sin_saldo: a pagar exactamente 0. */
export type SettlementStatus = 'pendiente' | 'pagada_prueba' | 'anulada' | 'compensada' | 'sin_saldo';
export type SettlementItemType = 'servicio' | 'anticipo' | 'retencion' | 'ajuste' | 'saldo_anterior';

export interface Settlement {
  id: string;
  agency_id: string;
  tipo: SettlementType;
  periodo_inicio: string; // yyyy-mm-dd
  periodo_fin: string;
  monto_bruto: number;
  comision: number;
  monto_neto: number;
  anticipos_descontados: number;
  monto_a_pagar: number;
  estado: SettlementStatus;
  /** Liquidación que absorbió el saldo de esta (solo si estado = 'compensada'). */
  compensada_en: string | null;
  referencia_prueba: string | null;
  ejecutada_at: string | null;
  created_at: string;
  /** Embebido por el admin: select('*, agencies(nombre)'). */
  agencies?: { nombre: string } | null;
}

export interface SettlementItem {
  id: string;
  liquidacion_id: string;
  /** null en el saldo de una liquidación anterior. */
  booking_id: string | null;
  tipo: SettlementItemType;
  monto_bruto: number;
  comision: number;
  monto_neto: number;
  bookings?: {
    codigo: string;
    pax: number;
    plan_dates?: { fecha: string; plans?: { titulo: string } | null } | null;
  } | null;
}

export interface SettlementDetail extends Settlement {
  liquidacion_items: SettlementItem[];
}

export type AccountType = 'ahorros' | 'corriente';
export type DocumentType = 'CC' | 'CE' | 'NIT' | 'PP';

/** Lo que escribe la agencia (solo ella y el admin pueden leer el número completo). */
export interface PayoutAccount {
  bank: string;
  accountType: AccountType;
  accountNumber: string;
  holder: string;
  documentType: DocumentType;
  documentNumber: string;
}

/** Lo que se muestra en listas: la vista del backend solo trae los 4 últimos dígitos. */
export interface PayoutAccountSummary {
  agency_id: string;
  banco: string;
  tipo_cuenta: AccountType;
  ultimos4: string;
  titular: string;
  updated_at: string;
}

export const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: 'ahorros', label: 'Ahorros' },
  { value: 'corriente', label: 'Corriente' },
];

export const DOCUMENT_TYPES: { value: DocumentType; label: string }[] = [
  { value: 'NIT', label: 'NIT' },
  { value: 'CC', label: 'Cédula de ciudadanía' },
  { value: 'CE', label: 'Cédula de extranjería' },
  { value: 'PP', label: 'Pasaporte' },
];

/** Sugerencias para el campo «Banco» (se puede escribir otro). */
export const BANKS = [
  'Bancolombia',
  'Davivienda',
  'Banco de Bogotá',
  'BBVA',
  'Banco de Occidente',
  'Banco Popular',
  'AV Villas',
  'Scotiabank Colpatria',
  'Itaú',
  'Nequi',
  'Daviplata',
];

/* Etiquetas ------------------------------------------------------------ */

export function settlementTypeLabel(t: string): string {
  return t === 'semanal' ? 'Semanal' : t === 'anticipo' ? 'Anticipo' : t;
}

export function settlementStatusLabel(e: string): string {
  return e === 'pendiente'
    ? 'Pendiente'
    : e === 'pagada_prueba'
      ? 'Pagada (prueba)'
      : e === 'anulada'
        ? 'Anulada'
        : e === 'compensada'
          ? 'Compensada'
          : e === 'sin_saldo'
            ? 'Sin saldo'
            : e;
}

/** Solo una pendiente con saldo a favor se dispersa; las demás se resuelven solas. */
export function canExecute(l: Pick<Settlement, 'estado' | 'monto_a_pagar'>): boolean {
  return l.estado === 'pendiente' && l.monto_a_pagar > 0;
}

/** Qué pasa con una liquidación que no se ejecuta (null si es una normal). */
export function statusNote(l: Pick<Settlement, 'estado' | 'monto_a_pagar'>): string | null {
  if (l.estado === 'pendiente' && l.monto_a_pagar <= 0) {
    return 'Saldo negativo: se descontará automáticamente de la próxima liquidación semanal.';
  }
  if (l.estado === 'sin_saldo') return 'Sin saldo por dispersar: los anticipos ya cubrieron este periodo.';
  if (l.estado === 'compensada') return 'Compensada: su saldo se descontó en otra liquidación.';
  return null;
}

export function accountTypeLabel(t: string): string {
  return ACCOUNT_TYPES.find((x) => x.value === t)?.label ?? t;
}

/** «Bancolombia · Ahorros •••• 4321» (nunca más que los 4 últimos dígitos). */
export function accountText(c: PayoutAccountSummary | null | undefined): string {
  return c ? `${c.banco} · ${accountTypeLabel(c.tipo_cuenta)} •••• ${c.ultimos4}` : 'Sin cuenta registrada';
}

export type SettlementsFilter = 'pending' | 'paid' | 'all';

export function filterSettlements(settlements: Settlement[], filter: SettlementsFilter): Settlement[] {
  if (filter === 'all') return settlements;
  const status: SettlementStatus = filter === 'pending' ? 'pendiente' : 'pagada_prueba';
  return settlements.filter((l) => l.estado === status);
}

export function itemTypeLabel(t: string): string {
  return t === 'servicio'
    ? 'Servicio'
    : t === 'anticipo'
      ? 'Anticipo 30 %'
      : t === 'retencion'
        ? 'Retención por cancelación'
        : t === 'ajuste'
          ? 'Ajuste por reembolso'
          : t === 'saldo_anterior'
            ? 'Saldo de liquidación anterior'
            : t;
}

const ITEM_TYPE_HELP: Partial<Record<SettlementItemType, string>> = {
  retencion: 'lo que no se reembolsó al viajero por la cancelación, menos la comisión.',
  ajuste: 'devuelve un anticipo que el reembolso dejó sin respaldo.',
  saldo_anterior: 'absorbe una liquidación que quedó en cero o negativa.',
};

/** Qué significa un concepto que no es un servicio normal, en una frase que sigue a su nombre (null si no necesita). */
export function itemTypeHelp(t: string): string | null {
  return ITEM_TYPE_HELP[t as SettlementItemType] ?? null;
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const toDate = (iso: string) => new Date(iso + 'T12:00:00');

function dayMonth(iso: string, withYear: boolean): string {
  const [year, month, day] = iso.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]}${withYear ? ` ${year}` : ''}`;
}

/** «2 feb – 8 feb 2026», «4 feb 2026» o «29 dic 2025 – 4 ene 2026». */
export function periodText(start: string, end: string): string {
  if (start === end) return dayMonth(start, true);
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${dayMonth(start, !sameYear)} – ${dayMonth(end, true)}`;
}

/** «Liquidación semanal · 2 feb – 8 feb 2026». */
export function settlementTitle(l: Pick<Settlement, 'tipo' | 'periodo_inicio' | 'periodo_fin'>): string {
  return `Liquidación ${settlementTypeLabel(l.tipo).toLowerCase()} · ${periodText(l.periodo_inicio, l.periodo_fin)}`;
}

/**
 * La liquidación con que abre la lista y su detalle: la primera pendiente con saldo por dispersar (la que la agencia
 * espera cobrar) o, si no hay, la primera de la lista (la más reciente). Sin liquidaciones, ninguna.
 */
export function initialSelection(settlements: Settlement[]): string | null {
  return (settlements.find(canExecute) ?? settlements[0])?.id ?? null;
}

/** Lo que suma el detalle de una liquidación: las reservas (los conceptos sin reserva no cuentan como una) y sus tres montos. */
export function itemsTotals(items: SettlementItem[]): { bookings: number; gross: number; commission: number; net: number } {
  return {
    bookings: items.filter((it) => it.booking_id !== null).length,
    gross: items.reduce((sum, it) => sum + it.monto_bruto, 0),
    commission: items.reduce((sum, it) => sum + it.comision, 0),
    net: items.reduce((sum, it) => sum + it.monto_neto, 0),
  };
}

/* Cuenta para dispersiones ---------------------------------------------- */

/** «•••• 4321»: fuera del formulario nunca se muestra más que los 4 últimos dígitos. */
export function maskAccount(accountNumber: string | null | undefined): string {
  const digits = (accountNumber ?? '').replace(/\D/g, '');
  return digits.length > 4 ? `•••• ${digits.slice(-4)}` : '••••';
}

/** Deja los datos como los guarda la BD (sin espacios de más, cuenta solo con dígitos); `api/` los pasa a columnas. */
export function normalizeAccount(c: PayoutAccount): PayoutAccount {
  return {
    ...c,
    bank: c.bank.trim(),
    holder: c.holder.trim(),
    accountNumber: c.accountNumber.replace(/[\s-]/g, ''),
    documentNumber: c.documentNumber.replace(/[\s.]/g, ''),
  };
}

export type AccountErrors = Partial<Record<keyof PayoutAccount, string>>;

/** Mismas reglas que los CHECK de agency_payout_accounts (se valida sobre la cuenta normalizada). */
export function validateAccount(input: PayoutAccount): AccountErrors {
  const c = normalizeAccount(input);
  const e: AccountErrors = {};
  if (c.bank.length < 2 || c.bank.length > 80) e.bank = 'Indica el banco (entre 2 y 80 caracteres).';
  if (!ACCOUNT_TYPES.some((t) => t.value === c.accountType)) e.accountType = 'Elige el tipo de cuenta.';
  if (!/^\d+$/.test(c.accountNumber)) {
    e.accountNumber = 'El número de cuenta debe tener solo dígitos (se aceptan espacios y guiones).';
  } else if (c.accountNumber.length < 6 || c.accountNumber.length > 20) {
    e.accountNumber = 'El número de cuenta debe tener de 6 a 20 dígitos.';
  }
  if (c.holder.length < 3 || c.holder.length > 120) e.holder = 'Escribe el nombre del titular (mínimo 3 caracteres).';
  if (!DOCUMENT_TYPES.some((t) => t.value === c.documentType)) e.documentType = 'Elige el tipo de documento.';
  if (!/^[0-9A-Za-z-]{4,20}$/.test(c.documentNumber)) {
    e.documentNumber = 'El documento debe tener de 4 a 20 caracteres, sin puntos ni espacios (el NIT con guion).';
  }
  return e;
}

/* Totales y semanas ---------------------------------------------------- */

export function settlementTotals(settlements: Settlement[]): { pending: number; paidTest: number } {
  const sum = (status: SettlementStatus) =>
    settlements.filter((l) => l.estado === status).reduce((s, l) => s + l.monto_a_pagar, 0);
  return { pending: sum('pendiente'), paidTest: sum('pagada_prueba') };
}

function toISO(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Lunes de la semana (lunes a domingo) que contiene la fecha. */
export function weekMonday(iso: string): string {
  const d = toDate(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toISO(d);
}

export function weekRange(iso: string): { start: string; end: string } {
  const start = weekMonday(iso);
  const end = toDate(start);
  end.setDate(end.getDate() + 6);
  return { start, end: toISO(end) };
}

/** Lunes de la semana pasada: la que se liquida cada lunes. */
export function previousWeek(today = new Date()): string {
  const d = toDate(weekMonday(toISO(today)));
  d.setDate(d.getDate() - 7);
  return toISO(d);
}

/** Una semana solo se liquida cuando su domingo ya pasó (el backend lo exige con hora de Bogotá). */
export function weekEnded(iso: string, today = new Date()): boolean {
  return weekRange(iso).end < toISO(today);
}
