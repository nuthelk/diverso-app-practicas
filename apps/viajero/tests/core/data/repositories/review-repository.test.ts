import { ReviewRepository } from '@/core/data/repositories/review-repository';
import { DiversoError } from '@/core/errors/diverso-error';
import { PublicReview, RatingDistribution } from '@/core/models/review';
import { utcDate } from '@/core/utils/dates';

import { capture } from '../../../support/errors';
import { createFakeSupabase, postgrestErrorBody } from '../../../support/fake-supabase';

/** `ReviewRepository` no tiene test en Dart: se prueba contra el Supabase falso (HTTP). */
const row = (id: string, name: string | null, overrides: Record<string, unknown> = {}) => ({
  id,
  plan_id: 'p-1',
  plan_titulo: 'Guatapé y El Peñol',
  plan_foto: null,
  calificacion: 4,
  comentario: 'Muy bueno',
  nombre_corto: name,
  created_at: '2026-10-25T10:00:00+00:00',
  respuesta_texto: null,
  respuesta_created_at: null,
  respuesta_editada_at: null,
  ...overrides,
});

describe('byPlan (`resenas_publicas` con `p_plan_id`)', () => {
  test('pide las reseñas publicadas del plan, 20 por defecto, y lee el nombre corto del autor', async () => {
    const { client, requests } = createFakeSupabase(() => ({ body: [row('r1', 'Ana M.'), row('r2', 'Viajero')] }));
    const r = await new ReviewRepository({ client }).byPlan('p-1');

    expect(requests[0]!.method).toBe('POST');
    expect(requests[0]!.path).toBe('/rest/v1/rpc/resenas_publicas');
    expect(requests[0]!.body).toStrictEqual({ p_plan_id: 'p-1', p_limite: 20 });
    // Ya no por la tabla `reviews` (donde RLS de profiles dejaba el nombre en null).
    expect(r.every((x) => x instanceof PublicReview)).toBe(true);
    expect(r.map((x) => [x.id, x.authorName])).toEqual([
      ['r1', 'Ana M.'],
      ['r2', 'Viajero'],
    ]);
  });

  test('límite configurable y errores crudos (no se traducen, como en Dart)', async () => {
    const { client, requests } = createFakeSupabase(() => ({ status: 401, body: postgrestErrorBody('JWT expired', { code: 'PGRST301' }) }));
    const e = await capture(() => new ReviewRepository({ client }).byPlan('p-1', { limit: 4 }));
    expect(requests[0]!.body).toStrictEqual({ p_plan_id: 'p-1', p_limite: 4 });
    expect(e).not.toBeInstanceOf(DiversoError);
    expect(e).toMatchObject({ message: 'JWT expired' });
  });

  test('la respuesta de la agencia llega en las columnas `respuesta_*`', async () => {
    const { client } = createFakeSupabase(() => ({
      body: [
        row('r1', 'Ana M.', { respuesta_texto: 'Gracias, Ana.', respuesta_created_at: '2026-10-26T15:30:00+00:00' }),
        row('r2', 'Luis P.'),
      ],
    }));
    const [answered, plain] = await new ReviewRepository({ client }).byPlan('p-1');
    expect(answered!.reply).toEqual({ text: 'Gracias, Ana.', createdAt: utcDate(2026, 10, 26, 15, 30), editedAt: null });
    expect(plain!.reply).toBeNull();
  });
});

describe('byAgency (`resenas_publicas` con `p_agency_id`)', () => {
  test('por defecto: las 20 más recientes desde el principio (p_desde 0), sin filtrar por plan', async () => {
    const { client, requests } = createFakeSupabase(() => ({ body: [row('r1', 'Ana M.', { plan_id: 'p-7', plan_titulo: 'Jardín' })] }));
    const [review] = await new ReviewRepository({ client }).byAgency('ag-1');

    expect(requests[0]!.path).toBe('/rest/v1/rpc/resenas_publicas');
    expect(requests[0]!.body).toStrictEqual({ p_agency_id: 'ag-1', p_limite: 20, p_desde: 0 });
    expect(review).toBeInstanceOf(PublicReview);
    expect(review).toMatchObject({ id: 'r1', planId: 'p-7', planTitle: 'Jardín' });
  });

  test('con plan, límite y desplazamiento (paginación)', async () => {
    const { client, requests } = createFakeSupabase();
    await new ReviewRepository({ client }).byAgency('ag-1', { planId: 'p-2', limit: 3, offset: 40 });
    expect(requests[0]!.body).toStrictEqual({ p_agency_id: 'ag-1', p_plan_id: 'p-2', p_limite: 3, p_desde: 40 });
  });

  test('planId null es «todas» (no manda p_plan_id)', async () => {
    const { client, requests } = createFakeSupabase();
    await new ReviewRepository({ client }).byAgency('ag-1', { planId: null });
    expect(requests[0]!.body).toStrictEqual({ p_agency_id: 'ag-1', p_limite: 20, p_desde: 0 });
  });

  test('sin reseñas: lista vacía; los errores salen crudos', async () => {
    const empty = createFakeSupabase(() => ({ body: [] }));
    expect(await new ReviewRepository({ client: empty.client }).byAgency('ag-1')).toEqual([]);

    const failing = createFakeSupabase(() => ({ status: 400, body: postgrestErrorBody('boom', { code: '22023' }) }));
    const e = await capture(() => new ReviewRepository({ client: failing.client }).byAgency('ag-1'));
    expect(e).not.toBeInstanceOf(DiversoError);
    expect(e).toMatchObject({ message: 'boom' });
  });
});

describe('ratingDistribution (`distribucion_resenas_agencia`)', () => {
  test('pide la distribución de la agencia y la lee de 5 a 1 con el total', async () => {
    const { client, requests } = createFakeSupabase(() => ({
      body: [
        { calificacion: 5, total: 13 },
        { calificacion: 4, total: 4 },
        { calificacion: 3, total: 1 },
        { calificacion: 2, total: 0 },
        { calificacion: 1, total: 2 },
      ],
    }));
    const d = await new ReviewRepository({ client }).ratingDistribution('ag-1');

    expect(requests[0]!.method).toBe('POST');
    expect(requests[0]!.path).toBe('/rest/v1/rpc/distribucion_resenas_agencia');
    expect(requests[0]!.body).toStrictEqual({ p_agency_id: 'ag-1' });
    expect(d).toBeInstanceOf(RatingDistribution);
    expect(d.buckets.map((b) => b.count)).toEqual([13, 4, 1, 0, 2]);
    expect(d.total).toBe(20);
  });

  test('errores crudos', async () => {
    const { client } = createFakeSupabase(() => ({ status: 401, body: postgrestErrorBody('JWT expired', { code: 'PGRST301' }) }));
    const e = await capture(() => new ReviewRepository({ client }).ratingDistribution('ag-1'));
    expect(e).not.toBeInstanceOf(DiversoError);
    expect(e).toMatchObject({ message: 'JWT expired' });
  });
});

describe('crear', () => {
  test('inserta booking_id, calificación y el comentario recortado', async () => {
    const { client, requests } = createFakeSupabase(() => ({ status: 201 }));
    await new ReviewRepository({ client }).create({ bookingId: 'b-1', rating: 5, comment: '  ¡Genial!  ' });
    expect(requests[0]!.method).toBe('POST');
    expect(requests[0]!.path).toBe('/rest/v1/reviews');
    expect(requests[0]!.body).toStrictEqual({ booking_id: 'b-1', calificacion: 5, comentario: '¡Genial!' });
  });

  test('comentario vacío o ausente se guarda como null', async () => {
    const { client, requests } = createFakeSupabase(() => ({ status: 201 }));
    const repo = new ReviewRepository({ client });
    await repo.create({ bookingId: 'b-1', rating: 3, comment: '   ' });
    await repo.create({ bookingId: 'b-2', rating: 3 });
    expect(requests.map((p) => (p.body as { comentario: unknown }).comentario)).toEqual([null, null]);
  });

  test('un rechazo de RLS sale como DiversoError', async () => {
    const { client } = createFakeSupabase(() => ({
      status: 403,
      body: postgrestErrorBody('new row violates row-level security policy for table "reviews"', { code: '42501' }),
    }));
    const e = await capture<DiversoError>(() =>
      new ReviewRepository({ client }).create({ bookingId: 'b-1', rating: 5 }),
    );
    expect(e).toBeInstanceOf(DiversoError);
    expect(e.code).toBe('ERROR_BD');
  });
});
