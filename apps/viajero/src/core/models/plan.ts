import { enumFromDb, ExperienceCategory, PlanStatus, valuesOf } from './enums';
import {
  asBoolOr,
  asDouble,
  asDoubleOr,
  asInt,
  asIntOr,
  isRow,
  type Row,
  listOf,
  asString,
  asStringOr,
  asStrings,
  asTrimmedOrNull,
} from './row';
import { ItineraryStep } from './itinerary';
import { Agency } from './profile';
import { isSameDay, parseDate } from '../utils/dates';
import { bogotaInstant } from '../utils/bogota-time';

/** Un punto del mapa en grados decimales (WGS 84). */
export interface Coordinates {
  readonly latitude: number;
  readonly longitude: number;
}

/** Un grado que llegó como número o como texto (`numeric` de Postgres); null si no es un número finito. */
function degreesOf(value: unknown): number | null {
  if (typeof value === 'string' && value.trim() === '') return null;
  const degrees = typeof value === 'number' || typeof value === 'string' ? Number(value) : Number.NaN;
  return Number.isFinite(degrees) ? degrees : null;
}

/**
 * `plans.punto_encuentro_lat` / `punto_encuentro_lng` → las coordenadas; van juntas o no van: con una
 * sola, o fuera de rango, no hay coordenadas (sin «Cómo llegar»).
 */
function coordinatesFromPostgres(lat: unknown, lng: unknown): Coordinates | null {
  const latitude = degreesOf(lat);
  const longitude = degreesOf(lng);
  if (latitude === null || longitude === null) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return { latitude, longitude };
}

/** 06:00, el default de la columna `plans.hora_salida`. */
const DEFAULT_DEPARTURE_MINUTES = 6 * 60;

/** `plans.hora_salida` es un `time` ('06:00:00' o '06:00') → minutos desde la medianoche; si falta, 06:00. */
function departureMinutesFromPostgres(time: string | null | undefined): number {
  const parts = time?.split(':');
  if (parts === undefined || parts.length < 2) return DEFAULT_DEPARTURE_MINUTES;
  return Number.parseInt(parts[0]!, 10) * 60 + Number.parseInt(parts[1]!, 10);
}

export interface PlanDateData {
  id: string;
  planId: string;
  /** Medianoche local del día (`date` de Postgres). */
  date: Date;
  totalSpots: number;
  availableSpots: number;
  /** Cuándo la agencia canceló la salida (`plan_dates.cancelada_at`, 0021); null si no se canceló. */
  cancelledAt?: Date | null;
  /** Motivo que escribió la agencia al cancelarla (`plan_dates.motivo_cancelacion`). */
  cancellationReason?: string | null;
}

/** Tabla `plan_dates`. */
export class PlanDate {
  readonly id: string;
  readonly planId: string;
  /** Medianoche LOCAL del día de la salida (la `date` sin zona). */
  readonly date: Date;
  readonly totalSpots: number;
  readonly availableSpots: number;
  readonly cancelledAt: Date | null;
  readonly cancellationReason: string | null;

  constructor(d: PlanDateData) {
    this.id = d.id;
    this.planId = d.planId;
    this.date = d.date;
    this.totalSpots = d.totalSpots;
    this.availableSpots = d.availableSpots;
    this.cancelledAt = d.cancelledAt ?? null;
    this.cancellationReason = d.cancellationReason ?? null;
  }

  /**
   * Los cupos libres. Ojo: una salida cancelada recupera sus cupos (`cancelar_salida`), así que tener
   * cupos no dice que se pueda reservar; eso lo dice `Plan.availableDatesAt`.
   */
  get hasSpots(): boolean {
    return this.availableSpots > 0;
  }

  /**
   * La agencia canceló esta salida: ya no se vende (T5, D-f). La RLS la sigue mostrando porque el
   * viajero con una reserva en ella tiene que verla; por eso el catálogo la descarta en la consulta y
   * aquí.
   */
  get isCancelled(): boolean {
    return this.cancelledAt !== null;
  }

  static fromMap(map: Row): PlanDate {
    const cancelledAt = map['cancelada_at'];
    return new PlanDate({
      id: asString(map['id']),
      planId: asString(map['plan_id']),
      date: parseDate(asString(map['fecha'])),
      totalSpots: asInt(map['cupo_total']),
      availableSpots: asInt(map['cupo_disponible']),
      cancelledAt: cancelledAt == null ? null : parseDate(asString(cancelledAt)),
      cancellationReason: asTrimmedOrNull(map['motivo_cancelacion']),
    });
  }
}

export interface PlanData {
  id: string;
  agencyId: string;
  title: string;
  destination: string;
  category: ExperienceCategory;
  priceCop: number;
  status: PlanStatus;
  summary?: string;
  description?: string;
  durationText?: string;
  durationHours?: number;
  meetingPoint?: string;
  /** Dónde queda el punto de encuentro, si la agencia lo marcó en el mapa. */
  meetingPointCoordinates?: Coordinates | null;
  /** Minutos desde la medianoche (hora de Bogotá). 06:00 = 360. */
  departureMinutes?: number;
  includes?: readonly string[];
  includesTransport?: boolean;
  includesFood?: boolean;
  includesLodging?: boolean;
  itinerary?: readonly ItineraryStep[];
  cancellationPolicy?: string;
  photos?: readonly string[];
  averageRating?: number;
  reviewsCount?: number;
  agency?: Agency | null;
  dates?: readonly PlanDate[];
}

/** Tabla `plans` (+ `agencies` y `plan_dates` embebidos). */
export class Plan {
  readonly id: string;
  readonly agencyId: string;
  readonly title: string;
  readonly destination: string;
  readonly category: ExperienceCategory;
  readonly summary: string;
  readonly description: string;
  readonly durationText: string;
  readonly durationHours: number;
  readonly meetingPoint: string;
  /** Las coordenadas del punto de encuentro (`punto_encuentro_lat`/`_lng`); null si no las hay. */
  readonly meetingPointCoordinates: Coordinates | null;
  /**
   * Hora de salida (hora de Bogotá) de todas las fechas del plan, `plans.hora_salida`, en minutos
   * desde la medianoche (en Dart era un `Duration`).
   */
  readonly departureMinutes: number;
  readonly priceCop: number;
  readonly includes: readonly string[];
  readonly includesTransport: boolean;
  readonly includesFood: boolean;
  readonly includesLodging: boolean;
  readonly itinerary: readonly ItineraryStep[];
  readonly cancellationPolicy: string;
  readonly photos: readonly string[];
  readonly status: PlanStatus;
  readonly averageRating: number;
  readonly reviewsCount: number;
  readonly agency: Agency | null;
  readonly dates: readonly PlanDate[];

  constructor(d: PlanData) {
    this.id = d.id;
    this.agencyId = d.agencyId;
    this.title = d.title;
    this.destination = d.destination;
    this.category = d.category;
    this.summary = d.summary ?? '';
    this.description = d.description ?? '';
    this.durationText = d.durationText ?? '1 día';
    this.durationHours = d.durationHours ?? 12;
    this.meetingPoint = d.meetingPoint ?? '';
    this.meetingPointCoordinates = d.meetingPointCoordinates ?? null;
    this.departureMinutes = d.departureMinutes ?? DEFAULT_DEPARTURE_MINUTES;
    this.priceCop = d.priceCop;
    this.includes = d.includes ?? [];
    this.includesTransport = d.includesTransport ?? false;
    this.includesFood = d.includesFood ?? false;
    this.includesLodging = d.includesLodging ?? false;
    this.itinerary = d.itinerary ?? [];
    this.cancellationPolicy = d.cancellationPolicy ?? '';
    this.photos = d.photos ?? [];
    this.status = d.status;
    this.averageRating = d.averageRating ?? 0;
    this.reviewsCount = d.reviewsCount ?? 0;
    this.agency = d.agency ?? null;
    this.dates = d.dates ?? [];
  }

  get mainPhoto(): string | null {
    return this.photos[0] ?? null;
  }

  /** Sin reseñas todavía: se muestra «Nueva» en vez de un 0.0 engañoso. */
  get isNew(): boolean {
    return this.reviewsCount === 0;
  }

  /**
   * Instante (UTC) en que parte [date]: el día de la fecha + hora de salida en hora de Bogotá.
   * Misma cuenta que el servidor (`(fecha + hora_salida) at time zone 'America/Bogota'`).
   */
  departureOf(date: PlanDate): Date {
    const day = date.date;
    return bogotaInstant(day.getFullYear(), day.getMonth() + 1, day.getDate(), 0, this.departureMinutes);
  }

  /** La salida de [date] ya ocurrió (o es justo ahora): ya no se puede reservar ni pagar. */
  hasDeparted(date: PlanDate, now: Date = new Date()): boolean {
    return !(this.departureOf(date).getTime() > now.getTime());
  }

  /**
   * Próximas fechas con cupos cuya salida aún no ocurre y que la agencia no canceló, de la más cercana
   * a la más lejana (reloj real).
   */
  get availableDates(): PlanDate[] {
    return this.availableDatesAt(new Date());
  }

  /** Como [availableDates] con el reloj en [now]: las de [upcomingDatesAt] que aún tienen cupos. */
  availableDatesAt(now: Date): PlanDate[] {
    return this.upcomingDatesAt(now).filter((d) => d.hasSpots);
  }

  /**
   * Las salidas que todavía se ofrecen con el reloj en [now], con o sin cupos: ni partidas (hora de
   * Bogotá) ni canceladas por la agencia, de la más cercana a la más lejana. Es lo que lista «Elige la
   * fecha» (las agotadas se ven sin poder elegirse) y lo que el checkout acepta.
   */
  upcomingDatesAt(now: Date): PlanDate[] {
    return this.dates
      .filter((d) => !d.isCancelled && !this.hasDeparted(d, now))
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  }

  /** Hay una salida reservable el día [day] (filtro de fecha del catálogo). */
  hasDepartureOn(day: Date, now: Date = new Date()): boolean {
    return this.availableDatesAt(now).some((d) => isSameDay(d.date, day));
  }

  static fromMap(map: Row): Plan {
    const agencyRow = map['agencies'];
    return new Plan({
      id: asString(map['id']),
      agencyId: asString(map['agency_id']),
      title: asString(map['titulo']),
      destination: asString(map['destino']),
      category:
        enumFromDb(valuesOf(ExperienceCategory), map['categoria'] as string | null) ?? ExperienceCategory.adventure,
      summary: asStringOr(map['resumen'], ''),
      description: asStringOr(map['descripcion'], ''),
      durationText: asStringOr(map['duracion_texto'], '1 día'),
      durationHours: asDoubleOr(map['duracion_horas'], 12),
      meetingPoint: asStringOr(map['punto_encuentro'], ''),
      meetingPointCoordinates: coordinatesFromPostgres(map['punto_encuentro_lat'], map['punto_encuentro_lng']),
      departureMinutes: departureMinutesFromPostgres(map['hora_salida'] as string | null | undefined),
      priceCop: asDouble(map['precio_cop']),
      includes: asStrings(map['incluye']),
      includesTransport: asBoolOr(map['incluye_transporte'], false),
      includesFood: asBoolOr(map['incluye_comida'], false),
      includesLodging: asBoolOr(map['incluye_hospedaje'], false),
      itinerary: listOf(map['itinerario'], ItineraryStep.fromMap),
      cancellationPolicy: asStringOr(map['politica_cancelacion'], ''),
      photos: asStrings(map['fotos']),
      status: enumFromDb(valuesOf(PlanStatus), map['estado'] as string | null) ?? PlanStatus.draft,
      averageRating: asDoubleOr(map['rating_promedio'], 0),
      reviewsCount: asIntOr(map['reviews_count'], 0),
      agency: isRow(agencyRow) ? Agency.fromMap(agencyRow) : null,
      dates: listOf(map['plan_dates'], PlanDate.fromMap),
    });
  }
}
