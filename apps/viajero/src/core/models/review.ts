import { asInt, asIntOr, asTrimmedOrNull, type Row, asString, asStringOr, asStringOrNull } from './row';
import { parseDate } from '../utils/dates';

export interface ReviewReplyData {
  text: string;
  createdAt: Date;
  editedAt?: Date | null;
}

/**
 * Respuesta pública de la agencia a una reseña (tabla `review_replies`: una por reseña, `review_id`
 * es su PK). El viajero solo la lee: la escribe la agencia desde el panel.
 */
export class ReviewReply {
  readonly text: string;
  readonly createdAt: Date;
  /** Cuándo la agencia editó el texto (`editada_at`); null si nunca lo editó. */
  readonly editedAt: Date | null;

  constructor(d: ReviewReplyData) {
    this.text = d.text;
    this.createdAt = d.createdAt;
    this.editedAt = d.editedAt ?? null;
  }

  /**
   * La respuesta que `resenas_publicas` trae aplanada en la fila de la reseña (`respuesta_texto`,
   * `respuesta_created_at`, `respuesta_editada_at`: las tres null si la agencia no respondió). Sin
   * texto (vacío o en blanco) no hay respuesta que mostrar.
   */
  static fromColumns(row: Row): ReviewReply | null {
    const text = asTrimmedOrNull(row['respuesta_texto']);
    const createdAt = row['respuesta_created_at'];
    if (text === null || typeof createdAt !== 'string') return null;
    const editedAt = row['respuesta_editada_at'];
    return new ReviewReply({
      text,
      createdAt: parseDate(createdAt),
      editedAt: typeof editedAt === 'string' ? parseDate(editedAt) : null,
    });
  }
}

export interface PublicReviewData {
  id: string;
  planId: string;
  planTitle: string;
  planPhotoUrl?: string | null;
  rating: number;
  createdAt: Date;
  comment?: string | null;
  authorName?: string | null;
  reply?: ReviewReply | null;
}

/**
 * Una reseña publicada tal como la lista la función `resenas_publicas` (por agencia o por plan, más
 * recientes primero; solo planes publicados de agencias habilitadas): la reseña, el plan al que
 * pertenece (título y primera foto), el nombre corto del autor y la respuesta de la agencia. Es un
 * modelo de LECTURA: la reseña se escribe con `ReviewRepository.create` sobre la tabla `reviews`.
 */
export class PublicReview {
  readonly id: string;
  readonly planId: string;
  readonly planTitle: string;
  /**
   * La primera foto del plan (`plans.fotos[1]`), tal como se guardó: la misma URL que usa
   * `Plan.mainPhoto` y la portada de la agencia. Null si el plan no tiene fotos.
   */
  readonly planPhotoUrl: string | null;
  /** De 1 a 5. */
  readonly rating: number;
  /** El comentario recortado; null si no escribió (o lo dejó en blanco). */
  readonly comment: string | null;
  readonly createdAt: Date;
  /**
   * El nombre corto del autor («Laura V.»; «Viajero» si borró su cuenta), que arma el servidor
   * (`nombre_corto_viajero`) sin exponer el perfil. Null si no llega: la tarjeta dice «Viajero».
   */
  readonly authorName: string | null;
  /** La respuesta de la agencia, o null si todavía no respondió. */
  readonly reply: ReviewReply | null;

  constructor(d: PublicReviewData) {
    this.id = d.id;
    this.planId = d.planId;
    this.planTitle = d.planTitle;
    this.planPhotoUrl = d.planPhotoUrl ?? null;
    this.rating = d.rating;
    this.comment = d.comment ?? null;
    this.createdAt = d.createdAt;
    this.authorName = d.authorName ?? null;
    this.reply = d.reply ?? null;
  }

  /** Una fila de `resenas_publicas`. */
  static fromMap(map: Row): PublicReview {
    return new PublicReview({
      id: asString(map['id']),
      planId: asString(map['plan_id']),
      planTitle: asStringOr(map['plan_titulo'], ''),
      // Igual que `plans.fotos` en `Plan.fromMap` y `portada_url` en `AgencySummary.fromMap`: la URL
      // guardada, sin transformar.
      planPhotoUrl: asStringOrNull(map['plan_foto']),
      rating: asInt(map['calificacion']),
      comment: asTrimmedOrNull(map['comentario']),
      createdAt: parseDate(asString(map['created_at'])),
      authorName: asTrimmedOrNull(map['nombre_corto']),
      reply: ReviewReply.fromColumns(map),
    });
  }
}

/** Los puntajes posibles, de mayor a menor (el orden de las barras). */
export const REVIEW_STARS = [5, 4, 3, 2, 1] as const;

/** Cuántas reseñas tienen [stars] estrellas. */
export interface RatingBucket {
  readonly stars: number;
  readonly count: number;
}

/**
 * Cuántas reseñas de cada puntaje tiene una agencia (`distribucion_resenas_agencia`: una fila por
 * puntaje, de 5 a 1, con su total). Siempre trae los cinco puntajes: uno que no llega cuenta 0.
 */
export class RatingDistribution {
  /** De 5 a 1 estrellas. */
  readonly buckets: readonly RatingBucket[];
  /** Todas las reseñas contadas. */
  readonly total: number;

  constructor(counts: Readonly<Partial<Record<number, number>>>) {
    this.buckets = Object.freeze(REVIEW_STARS.map((stars) => Object.freeze({ stars, count: counts[stars] ?? 0 })));
    this.total = this.buckets.reduce((sum, b) => sum + b.count, 0);
  }

  /** Cuántas reseñas tienen [stars] estrellas. */
  count(stars: number): number {
    return this.buckets.find((b) => b.stars === stars)?.count ?? 0;
  }

  /** La fracción (de 0 a 1) de las reseñas que tienen [stars] estrellas; 0 sin reseñas. */
  share(stars: number): number {
    return this.total === 0 ? 0 : this.count(stars) / this.total;
  }

  /** Las filas `{ calificacion, total }` de `distribucion_resenas_agencia` (en cualquier orden). */
  static fromRows(rows: readonly Row[]): RatingDistribution {
    const counts: Record<number, number> = {};
    for (const row of rows) {
      const stars = asInt(row['calificacion']);
      if ((REVIEW_STARS as readonly number[]).includes(stars)) counts[stars] = asIntOr(row['total'], 0);
    }
    return new RatingDistribution(counts);
  }
}
