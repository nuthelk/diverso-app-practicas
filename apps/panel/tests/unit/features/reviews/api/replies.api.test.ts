import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Lo que el panel le manda a Supabase (sin red) y lo que responde. */
const rec = vi.hoisted(() => ({
  calls: [] as [string, ...unknown[]][],
  /** Respuesta de cada `.in(…)` de `review_replies`, según los ids pedidos. */
  replies: (_ids: string[]): { data: unknown; error: unknown } => ({ data: [], error: null }),
  rpcResponse: { data: null as unknown, error: null as unknown },
}));

vi.mock('@/shared/api/supabase', () => ({
  supabase: {
    from: (table: string) => {
      rec.calls.push(['from', table]);
      return {
        select: (columns: string) => {
          rec.calls.push(['select', columns]);
          return {
            in: (column: string, ids: string[]) => {
              rec.calls.push(['in', column, ids]);
              return Promise.resolve(rec.replies(ids));
            },
          };
        },
      };
    },
    rpc: (name: string, args: unknown) => {
      rec.calls.push(['rpc', name, args]);
      return Promise.resolve(rec.rpcResponse);
    },
  },
}));

import { replyToReview, reviewReplies } from '@/features/reviews/api/replies.api';

beforeEach(() => {
  rec.calls = [];
  rec.replies = () => ({ data: [], error: null });
  rec.rpcResponse = { data: null, error: null };
});

const row = (reviewId: string, partial: Record<string, unknown> = {}) => ({
  review_id: reviewId,
  texto: `Gracias (${reviewId})`,
  created_at: '2026-11-02T15:00:00+00:00',
  editada_at: null,
  ...partial,
});

describe('respuestas de las reseñas en pantalla', () => {
  it('las pide a review_replies por ids, en una consulta, y las devuelve por reseña con nombres del modelo', async () => {
    rec.replies = () => ({ data: [row('r-2', { editada_at: '2026-11-03T10:00:00+00:00' })], error: null });
    const replies = await reviewReplies(['r-1', 'r-2']);
    expect(rec.calls).toEqual([
      ['from', 'review_replies'],
      ['select', 'review_id, texto, created_at, editada_at'],
      ['in', 'review_id', ['r-1', 'r-2']],
    ]);
    expect(replies).toEqual(
      new Map([
        ['r-2', { text: 'Gracias (r-2)', createdAt: '2026-11-02T15:00:00+00:00', editedAt: '2026-11-03T10:00:00+00:00' }],
      ]),
    );
  });

  it('sin reseñas no consulta nada', async () => {
    expect(await reviewReplies([])).toEqual(new Map());
    expect(rec.calls).toEqual([]);
  });

  it('muchas reseñas van de a 100 ids (no se acerca al largo máximo de una URL) y se juntan', async () => {
    const ids = Array.from({ length: 150 }, (_, i) => `r-${i}`);
    rec.replies = (chunk) => ({ data: chunk.slice(0, 1).map((id) => row(id)), error: null });
    const replies = await reviewReplies(ids);
    const asked = rec.calls.filter((c) => c[0] === 'in').map((c) => (c[2] as string[]).length);
    expect(asked).toEqual([100, 50]);
    expect([...replies.keys()]).toEqual(['r-0', 'r-100']);
  });

  it('un error se propaga', async () => {
    const error = { message: 'permission denied for table review_replies' };
    rec.replies = () => ({ data: null, error });
    await expect(reviewReplies(['r-1'])).rejects.toBe(error);
  });
});

describe('responder una reseña', () => {
  it('llama a responder_resena con el texto recortado y devuelve la respuesta guardada', async () => {
    rec.rpcResponse = { data: row('r-1', { texto: 'Gracias por venir', agency_id: 'ag-1' }), error: null };
    expect(await replyToReview('r-1', '  Gracias por venir \n')).toEqual({
      text: 'Gracias por venir',
      createdAt: '2026-11-02T15:00:00+00:00',
      editedAt: null,
    });
    expect(rec.calls).toEqual([['rpc', 'responder_resena', { p_review_id: 'r-1', p_texto: 'Gracias por venir' }]]);
  });

  it('acepta la fila también dentro de una lista (si la función devuelve `setof`/`table`)', async () => {
    rec.rpcResponse = { data: [row('r-1', { editada_at: '2026-11-04T10:00:00+00:00' })], error: null };
    expect((await replyToReview('r-1', 'Hola')).editedAt).toBe('2026-11-04T10:00:00+00:00');
  });

  it('el error del servidor se propaga tal cual (el mensaje lo traduce quien lo muestra)', async () => {
    const error = { message: 'NO_ES_TU_RESENA', code: 'P0001' };
    rec.rpcResponse = { data: null, error };
    await expect(replyToReview('r-1', 'Hola')).rejects.toBe(error);
  });

  it('sin fila de vuelta es un error del servidor (reintentar es seguro: la función no duplica)', async () => {
    rec.rpcResponse = { data: null, error: null };
    await expect(replyToReview('r-1', 'Hola')).rejects.toThrow('ERROR_INTERNO');
  });
});
