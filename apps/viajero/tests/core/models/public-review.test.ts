import { PublicReview, RatingDistribution, ReviewReply, utcDate } from '@/core';

/**
 * Las reseñas tal como las lista `resenas_publicas` (una fila plana por reseña, con su plan y la
 * respuesta de la agencia en columnas) y la distribución de puntajes de `distribucion_resenas_agencia`.
 * El mapeo fila ↔ modelo vive solo aquí: el resto de la app ve los nombres en inglés.
 */

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 'r-1',
  plan_id: 'p-1',
  plan_titulo: 'Guatapé y El Peñol',
  plan_foto: 'https://fotos.test/penol.jpg',
  calificacion: 5,
  comentario: 'El guía fue lo mejor.',
  nombre_corto: 'Laura V.',
  created_at: '2026-11-27T15:00:00+00:00',
  respuesta_texto: null,
  respuesta_created_at: null,
  respuesta_editada_at: null,
  ...overrides,
});

describe('PublicReview.fromMap', () => {
  test('lee la reseña, su plan (título y foto tal cual) y el nombre corto del autor', () => {
    const review = PublicReview.fromMap(row());

    expect(review).toBeInstanceOf(PublicReview);
    expect(review).toMatchObject({
      id: 'r-1',
      planId: 'p-1',
      planTitle: 'Guatapé y El Peñol',
      planPhotoUrl: 'https://fotos.test/penol.jpg',
      rating: 5,
      comment: 'El guía fue lo mejor.',
      authorName: 'Laura V.',
      reply: null,
    });
    expect(review.createdAt).toEqual(utcDate(2026, 11, 27, 15));
  });

  test('sin comentario: null (también si llega vacío o en blanco); el que llega se recorta', () => {
    expect(PublicReview.fromMap(row({ comentario: null })).comment).toBeNull();
    expect(PublicReview.fromMap(row({ comentario: '   ' })).comment).toBeNull();
    expect(PublicReview.fromMap(row({ comentario: '  Muy bueno  ' })).comment).toBe('Muy bueno');
  });

  test('sin foto del plan: null (la tarjeta pinta el reemplazo)', () => {
    expect(PublicReview.fromMap(row({ plan_foto: null })).planPhotoUrl).toBeNull();
    expect(PublicReview.fromMap(row({ plan_foto: undefined })).planPhotoUrl).toBeNull();
  });

  test('la foto del plan es la primera de `plans.fotos` tal como se guardó, igual que `Plan.mainPhoto`', () => {
    const stored = 'https://xyz.supabase.co/storage/v1/object/public/planes/a1/foto 1.jpg';
    expect(PublicReview.fromMap(row({ plan_foto: stored })).planPhotoUrl).toBe(stored);
  });

  test('autor sin nombre corto (o en blanco): null (la tarjeta dice «Viajero»)', () => {
    expect(PublicReview.fromMap(row({ nombre_corto: null })).authorName).toBeNull();
    expect(PublicReview.fromMap(row({ nombre_corto: '  ' })).authorName).toBeNull();
    expect(PublicReview.fromMap(row({ nombre_corto: 'Viajero' })).authorName).toBe('Viajero');
  });

  test('la calificación llega como número de Postgres (puede venir como texto o con decimales)', () => {
    expect(PublicReview.fromMap(row({ calificacion: '4' })).rating).toBe(4);
    expect(PublicReview.fromMap(row({ calificacion: 3.0 })).rating).toBe(3);
  });

  test('sin plan_titulo (no debería pasar): texto vacío, no undefined', () => {
    expect(PublicReview.fromMap(row({ plan_titulo: null })).planTitle).toBe('');
  });

  describe('respuesta de la agencia (columnas `respuesta_*`)', () => {
    test('sin respuesta: las tres columnas null → reply null', () => {
      expect(PublicReview.fromMap(row()).reply).toBeNull();
    });

    test('con respuesta: texto recortado y fecha, sin marca de edición', () => {
      const review = PublicReview.fromMap(
        row({ respuesta_texto: '  Gracias, Laura.  ', respuesta_created_at: '2026-11-28T09:00:00+00:00' }),
      );
      expect(review.reply).toBeInstanceOf(ReviewReply);
      expect(review.reply).toEqual({ text: 'Gracias, Laura.', createdAt: utcDate(2026, 11, 28, 9), editedAt: null });
    });

    test('editada: editedAt con la fecha de la edición', () => {
      const review = PublicReview.fromMap(
        row({
          respuesta_texto: 'Gracias',
          respuesta_created_at: '2026-11-28T09:00:00+00:00',
          respuesta_editada_at: '2026-11-29T10:30:00+00:00',
        }),
      );
      expect(review.reply?.editedAt).toEqual(utcDate(2026, 11, 29, 10, 30));
    });

    test('texto vacío o en blanco no es una respuesta que mostrar', () => {
      expect(PublicReview.fromMap(row({ respuesta_texto: '   ', respuesta_created_at: '2026-11-28T09:00:00+00:00' })).reply).toBeNull();
    });

    test('una respuesta larga (1000 caracteres) llega entera, con sus saltos de línea', () => {
      const long = `${'a'.repeat(500)}\n${'b'.repeat(499)}`;
      const review = PublicReview.fromMap(row({ respuesta_texto: long, respuesta_created_at: '2026-11-28T09:00:00+00:00' }));
      expect(review.reply?.text).toBe(long);
    });
  });
});

describe('RatingDistribution', () => {
  const rows = [
    { calificacion: 5, total: 13 },
    { calificacion: 4, total: 4 },
    { calificacion: 3, total: 1 },
    { calificacion: 2, total: 0 },
    { calificacion: 1, total: 2 },
  ];

  test('las cinco filas de `distribucion_resenas_agencia` → cuántas de cada puntaje, de 5 a 1, y el total', () => {
    const d = RatingDistribution.fromRows(rows);

    expect(d.buckets).toEqual([
      { stars: 5, count: 13 },
      { stars: 4, count: 4 },
      { stars: 3, count: 1 },
      { stars: 2, count: 0 },
      { stars: 1, count: 2 },
    ]);
    expect(d.total).toBe(20);
    expect(d.count(5)).toBe(13);
    expect(d.count(2)).toBe(0);
  });

  test('las filas pueden llegar en otro orden y con los números como texto (bigint de Postgres)', () => {
    const d = RatingDistribution.fromRows([...rows].reverse().map((r) => ({ calificacion: String(r.calificacion), total: String(r.total) })));
    expect(d.buckets.map((b) => b.stars)).toEqual([5, 4, 3, 2, 1]);
    expect(d.total).toBe(20);
  });

  test('un puntaje que no llega cuenta 0; uno fuera de 1–5 se ignora', () => {
    const d = RatingDistribution.fromRows([
      { calificacion: 5, total: 2 },
      { calificacion: 9, total: 7 },
    ]);
    expect(d.buckets).toEqual([
      { stars: 5, count: 2 },
      { stars: 4, count: 0 },
      { stars: 3, count: 0 },
      { stars: 2, count: 0 },
      { stars: 1, count: 0 },
    ]);
    expect(d.total).toBe(2);
  });

  test('share: la fracción de cada puntaje (0 sin reseñas, nunca NaN)', () => {
    const d = RatingDistribution.fromRows(rows);
    expect(d.share(5)).toBeCloseTo(0.65);
    expect(d.share(2)).toBe(0);
    expect(RatingDistribution.fromRows([]).share(5)).toBe(0);
    expect(RatingDistribution.fromRows([]).total).toBe(0);
  });

  test('los buckets son de solo lectura', () => {
    expect(Object.isFrozen(RatingDistribution.fromRows(rows).buckets)).toBe(true);
  });
});
