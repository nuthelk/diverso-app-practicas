import { asInt, asTrimmedOrNull, isRow, type Row, asString, asStringOrNull } from './row';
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
   * El `review_replies(texto, created_at, editada_at)` embebido en `reviews`. Como `review_id` es
   * PK y FK, PostgREST lo trata como uno a uno y manda un objeto o null; según cómo detecte la
   * relación supabase-js también puede darlo como lista ([] o [fila]): se aceptan las cuatro formas.
   * Sin texto (vacío o en blanco) no hay respuesta que mostrar.
   */
  static fromEmbedded(value: unknown): ReviewReply | null {
    const row: unknown = Array.isArray(value) ? value[0] : value;
    if (!isRow(row)) return null;
    const text = asTrimmedOrNull(row['texto']);
    if (text === null) return null;
    const editedAt = row['editada_at'];
    return new ReviewReply({
      text,
      createdAt: parseDate(asString(row['created_at'])),
      editedAt: typeof editedAt === 'string' ? parseDate(editedAt) : null,
    });
  }
}

export interface ReviewData {
  id: string;
  bookingId: string;
  planId: string;
  travelerId: string;
  rating: number;
  createdAt: Date;
  comment?: string | null;
  travelerName?: string | null;
  reply?: ReviewReply | null;
}

/** Tabla `reviews` (+ `profiles(nombre)` y `review_replies(...)` embebidos). */
export class Review {
  readonly id: string;
  readonly bookingId: string;
  readonly planId: string;
  readonly travelerId: string;
  readonly rating: number;
  readonly comment: string | null;
  readonly createdAt: Date;
  /**
   * Nombre del autor. Llega null en reseñas AJENAS porque RLS de `profiles` solo deja ver la fila
   * propia (se mantiene igual que en Flutter: la UI usa un texto de respaldo).
   */
  readonly travelerName: string | null;
  /** La respuesta de la agencia, o null si todavía no respondió. */
  readonly reply: ReviewReply | null;

  constructor(d: ReviewData) {
    this.id = d.id;
    this.bookingId = d.bookingId;
    this.planId = d.planId;
    this.travelerId = d.travelerId;
    this.rating = d.rating;
    this.comment = d.comment ?? null;
    this.createdAt = d.createdAt;
    this.travelerName = d.travelerName ?? null;
    this.reply = d.reply ?? null;
  }

  static fromMap(map: Row): Review {
    const profile = map['profiles'];
    return new Review({
      id: asString(map['id']),
      bookingId: asString(map['booking_id']),
      planId: asString(map['plan_id']),
      travelerId: asString(map['viajero_id']),
      rating: asInt(map['calificacion']),
      comment: asStringOrNull(map['comentario']),
      createdAt: parseDate(asString(map['created_at'])),
      travelerName: isRow(profile) ? asStringOrNull(profile['nombre']) : null,
      reply: ReviewReply.fromEmbedded(map['review_replies']),
    });
  }
}
