import {
  AgencySummary,
  ExperienceCategory,
  Plan,
  PlanDate,
  PlanStatus,
  type CatalogRepository,
  type CatalogFilters,
  type Public,
  PublicReview,
  RatingDistribution,
  type ReviewRepository,
} from '@/core';

import type { Gate } from './gate';

/**
 * `CatalogRepository` sin Supabase para pruebas del catálogo, el comparador, la ficha y las
 * agencias (`catalogo_falso.dart`). Registra cada consulta y puede fallar o quedar en espera.
 */
export class FakeCatalogRepository implements Public<CatalogRepository> {
  plans: Plan[];
  availableDestinations: string[];
  readonly details: Map<string, Plan>;
  publicAgencies: AgencySummary[];
  readonly plansByAgency: Map<string, Plan[]>;

  /** Si no es null, todas las consultas lo lanzan. */
  failure: unknown = null;
  /** Si no es null, las consultas esperan a que se complete (respuestas tardías). */
  gate: Gate | null = null;

  /** Un registro por cada llamada a `search`, en orden. */
  readonly searches: CatalogFilters[] = [];
  destinationQueries = 0;
  readonly requestedPlanIds: string[] = [];
  agencyQueries = 0;
  readonly requestedAgencyIds: string[] = [];

  constructor({
    plans = [],
    availableDestinations = [],
    details = {},
    publicAgencies = [],
    plansByAgency = {},
  }: {
    plans?: Plan[];
    availableDestinations?: string[];
    details?: Record<string, Plan>;
    publicAgencies?: AgencySummary[];
    plansByAgency?: Record<string, Plan[]>;
  } = {}) {
    this.plans = plans;
    this.availableDestinations = availableDestinations;
    this.details = new Map(Object.entries(details));
    this.publicAgencies = publicAgencies;
    this.plansByAgency = new Map(Object.entries(plansByAgency));
  }

  private async awaitGate(): Promise<void> {
    if (this.gate) await this.gate.promise;
    if (this.failure !== null) throw this.failure;
  }

  async search(filters: CatalogFilters = {}): Promise<Plan[]> {
    this.searches.push(filters);
    await this.awaitGate();
    return this.plans;
  }

  async destinations(): Promise<string[]> {
    this.destinationQueries++;
    await this.awaitGate();
    return this.availableDestinations;
  }

  async planDetail(planId: string): Promise<Plan> {
    this.requestedPlanIds.push(planId);
    await this.awaitGate();
    const plan = this.details.get(planId);
    if (!plan) throw new Error(`Plan ${planId} no existe en el doble`);
    return plan;
  }

  async agencies(): Promise<AgencySummary[]> {
    this.agencyQueries++;
    await this.awaitGate();
    return this.publicAgencies;
  }

  /** Null si la agencia no está en `publicAgencies` (no existe o no está habilitada). */
  async agencyWithPlans(agencyId: string): Promise<{ agency: AgencySummary; plans: Plan[] } | null> {
    this.requestedAgencyIds.push(agencyId);
    await this.awaitGate();
    const agency = this.publicAgencies.find((a) => a.id === agencyId);
    return agency ? { agency, plans: this.plansByAgency.get(agencyId) ?? [] } : null;
  }
}

/** Una consulta de `byAgency` tal como llegó al doble. */
export interface AgencyReviewsQuery {
  agencyId: string;
  planId: string | null;
  limit: number;
  offset: number;
}

/**
 * `ReviewRepository` sin Supabase: `byPlan` devuelve las reseñas dadas; `byAgency` filtra por plan y
 * pagina (`offset`/`limit`) las de cada agencia, como `resenas_publicas`; `ratingDistribution`
 * devuelve la dada o la cuenta de las reseñas de la agencia. Registra cada consulta y puede fallar
 * (`failure`) o quedar en espera (`gate`).
 */
export class FakeReviews implements Pick<Public<ReviewRepository>, 'byPlan' | 'byAgency' | 'ratingDistribution'> {
  reviews: PublicReview[];
  /** Las reseñas de cada agencia, más recientes primero. */
  readonly agencyReviews: Map<string, PublicReview[]>;
  readonly distributions: Map<string, RatingDistribution>;
  failure: unknown = null;
  /** Si no es null, la consulta espera a que se complete (respuesta tardía). */
  gate: Gate | null = null;
  readonly requestedPlanIds: string[] = [];
  readonly limits: number[] = [];
  readonly agencyQueries: AgencyReviewsQuery[] = [];
  readonly distributionQueries: string[] = [];

  constructor(
    reviews: PublicReview[] = [],
    {
      byAgency = {},
      distributions = {},
    }: { byAgency?: Record<string, PublicReview[]>; distributions?: Record<string, RatingDistribution> } = {},
  ) {
    this.reviews = reviews;
    this.agencyReviews = new Map(Object.entries(byAgency));
    this.distributions = new Map(Object.entries(distributions));
  }

  private async awaitGate(): Promise<void> {
    if (this.gate) await this.gate.promise;
    if (this.failure !== null) throw this.failure;
  }

  async byPlan(planId: string, { limit = 20 }: { limit?: number } = {}): Promise<PublicReview[]> {
    this.requestedPlanIds.push(planId);
    this.limits.push(limit);
    await this.awaitGate();
    return this.reviews;
  }

  async byAgency(
    agencyId: string,
    { planId = null, limit = 20, offset = 0 }: { planId?: string | null; limit?: number; offset?: number } = {},
  ): Promise<PublicReview[]> {
    this.agencyQueries.push({ agencyId, planId, limit, offset });
    await this.awaitGate();
    const all = this.agencyReviews.get(agencyId) ?? [];
    return all.filter((r) => planId === null || r.planId === planId).slice(offset, offset + limit);
  }

  async ratingDistribution(agencyId: string): Promise<RatingDistribution> {
    this.distributionQueries.push(agencyId);
    await this.awaitGate();
    const given = this.distributions.get(agencyId);
    if (given) return given;
    const counts: Record<number, number> = {};
    for (const r of this.agencyReviews.get(agencyId) ?? []) counts[r.rating] = (counts[r.rating] ?? 0) + 1;
    return new RatingDistribution(counts);
  }
}

/** Una reseña publicada de prueba (`resenas_publicas`): solo se pasa lo que importa en cada prueba. */
export function testReview({
  id = 'r-1',
  planId = 'plan-1',
  planTitle = 'Santa Fe termal',
  planPhotoUrl = null,
  rating = 5,
  comment = null,
  authorName = 'Laura V.',
  createdAt = new Date(2026, 9, 1),
  reply = null,
}: Partial<ConstructorParameters<typeof PublicReview>[0]> = {}): PublicReview {
  return new PublicReview({ id, planId, planTitle, planPhotoUrl, rating, comment, authorName, createdAt, reply });
}

/** Fecha de hoy + [days] a medianoche local (como `DateTime.now().add(days)` en los tests Dart). */
function inDays(days: number): Date {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
}

export function testPlan({
  id = 'plan-1',
  title = 'Santa Fe termal',
  dates = [],
  reviewsCount = 0,
}: { id?: string; title?: string; dates?: PlanDate[]; reviewsCount?: number } = {}): Plan {
  return new Plan({
    id,
    agencyId: 'ag-1',
    title,
    destination: 'Santa Fe de Antioquia',
    category: ExperienceCategory.culture,
    priceCop: 178000,
    status: PlanStatus.published,
    reviewsCount,
    dates,
  });
}

export function testPlanDate(id: string, { days = 3, spots = 10 }: { days?: number; spots?: number } = {}): PlanDate {
  return new PlanDate({ id, planId: 'plan-1', date: inDays(days), totalSpots: 20, availableSpots: spots });
}
