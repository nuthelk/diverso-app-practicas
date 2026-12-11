import { describe, expect, it } from 'vitest';
import { yourPlans } from '@/features/overview/model/your-plans';
import type { Departure } from '@/features/overview/model/departures';
import { plan, planDate } from '@tests/fixtures';

/** Martes 3-nov-2026, 12:00 en Bogotá. */
const TUESDAY = new Date(Date.UTC(2026, 10, 3, 17, 0, 0));

let n = 0;
const departure = (planId: string, booked: number, cancelled = false): Departure => ({
  id: `s${n++}`,
  planId,
  date: '2026-11-05',
  time: '06:30',
  title: planId,
  place: 'Antioquia',
  booked,
  total: 24,
  free: 24 - booked,
  percent: Math.round((booked / 24) * 100),
  departed: false,
  today: false,
  pending: 0,
  sold: 0,
  cancelled,
});

const withId = (title: string, dates: ReturnType<typeof planDate>[], partial: Partial<ReturnType<typeof plan>> = {}) => ({
  ...plan(title, dates),
  id: title,
  ...partial,
});

describe('tusPlanes · una fila por plan de la agencia', () => {
  it('lo que muestra la tabla de cada plan: lugar, duración, precio, foto y si está publicado', () => {
    const rows = yourPlans(
      [withId('Guatapé', [], { destino: 'Guatapé', duracion_texto: 'Día completo', precio_cop: 165000, fotos: ['a/1.jpg', 'a/2.jpg'] })],
      [],
      TUESDAY,
    );
    expect(rows).toEqual([
      {
        id: 'Guatapé',
        title: 'Guatapé',
        place: 'Guatapé',
        duration: 'Día completo',
        price: 165000,
        photo: 'a/1.jpg',
        published: true,
        next: null,
        travelers: 0,
        rating: { average: 4.5, count: 3 },
      },
    ]);
  });

  it('un borrador también aparece, sin publicar y sin foto si no la tiene', () => {
    const [row] = yourPlans([withId('Parapente', [], { estado: 'borrador', rating_promedio: 0, reviews_count: 0 })], [], TUESDAY);
    expect(row).toMatchObject({ published: false, photo: null, rating: null });
  });

  it('los viajeros son los de las salidas del período; una salida cancelada no los suma', () => {
    const rows = yourPlans(
      [withId('rc', []), withId('sr', [])],
      [departure('rc', 5), departure('rc', 3), departure('rc', 9, true), departure('sr', 2)],
      TUESDAY,
    );
    expect(rows.map((r) => [r.id, r.travelers])).toEqual([
      ['rc', 8],
      ['sr', 2],
    ]);
  });

  it('el que más viajeros tiene primero; con los mismos, por título; sin viajeros al final', () => {
    const rows = yourPlans([withId('Bahía', []), withId('Alto', []), withId('Cima', []), withId('Zona', [])], [departure('Bahía', 4), departure('Alto', 4), departure('Zona', 9)], TUESDAY);
    expect(rows.map((r) => r.title)).toEqual(['Zona', 'Alto', 'Bahía', 'Cima']);
  });

  it('una calificación sin reseñas es «sin reseñas» (null), no un 0', () => {
    const [row] = yourPlans([withId('Nuevo', [], { rating_promedio: 0, reviews_count: 0 })], [], TUESDAY);
    expect(row.rating).toBeNull();
  });
});

describe('tusPlanes · próxima salida', () => {
  it('la primera salida que aún no parte, con sus cupos tomados, aunque esté llena', () => {
    const [row] = yourPlans(
      [
        withId('rc', [
          planDate({ id: 'a', fecha: '2026-11-03', cupo_total: 12, cupo_disponible: 2 }), // hoy 06:00: ya salió
          planDate({ id: 'c', fecha: '2026-11-13', cupo_total: 12, cupo_disponible: 0 }),
          planDate({ id: 'b', fecha: '2026-11-08', cupo_total: 13, cupo_disponible: 0 }),
        ]),
      ],
      [],
      TUESDAY,
    );
    expect(row.next).toEqual({ date: '2026-11-08', booked: 13, total: 13, free: 0 });
  });

  it('una salida cancelada no es la próxima', () => {
    const [row] = yourPlans(
      [
        withId('rc', [
          planDate({ id: 'x', fecha: '2026-11-05', cupo_total: 10, cupo_disponible: 10, cancelada_at: '2026-11-01T15:00:00+00:00' }),
          planDate({ id: 'y', fecha: '2026-11-09', cupo_total: 10, cupo_disponible: 6 }),
        ]),
      ],
      [],
      TUESDAY,
    );
    expect(row.next).toEqual({ date: '2026-11-09', booked: 4, total: 10, free: 6 });
  });

  it('sin salidas próximas (todas pasadas o canceladas, o ninguna) no hay próxima', () => {
    const rows = yourPlans(
      [withId('pasado', [planDate({ id: 'p', fecha: '2026-10-01' })]), withId('vacío', [])],
      [],
      TUESDAY,
    );
    expect(rows.map((r) => r.next)).toEqual([null, null]);
  });

  it('no depende de que la salida esté en el período elegido', () => {
    const [row] = yourPlans([withId('rc', [planDate({ id: 'z', fecha: '2026-12-20', cupo_total: 10, cupo_disponible: 5 })])], [], TUESDAY);
    expect(row.next).toMatchObject({ date: '2026-12-20', booked: 5 });
  });
});
