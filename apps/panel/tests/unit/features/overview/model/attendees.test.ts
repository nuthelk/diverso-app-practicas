import { describe, expect, it } from 'vitest';
import {
  spotsText,
  bookingsByDate,
  type Attendee,
} from '@/features/overview/model/attendees';

const row = (partial: Partial<Attendee> & Pick<Attendee, 'booking_id'>): Attendee => ({
  plan_date_id: 'pd-1',
  codigo: `DV-${partial.booking_id}`,
  nombre_corto: 'Laura V.',
  pax: 2,
  estado: 'confirmada',
  ...partial,
});

describe('reservasPorFecha', () => {
  it('agrupa las reservas por la fecha del plan', () => {
    const groups = bookingsByDate([
      row({ booking_id: 'a', plan_date_id: 'pd-1', nombre_corto: 'Laura V.', pax: 2 }),
      row({ booking_id: 'b', plan_date_id: 'pd-2', nombre_corto: 'Natalia B.', pax: 2 }),
      row({ booking_id: 'c', plan_date_id: 'pd-1', nombre_corto: 'Andrés M.', pax: 3 }),
    ]);
    expect([...groups.keys()]).toEqual(['pd-1', 'pd-2']);
    expect(groups.get('pd-1')!.map((r) => [r.name, r.pax, r.text])).toEqual([
      ['Laura V.', 2, '2 personas'],
      ['Andrés M.', 3, '3 personas'],
    ]);
  });

  it('distingue pendientes de pago de confirmadas y deja las confirmadas primero', () => {
    const [first, second, third] = bookingsByDate([
      row({ booking_id: 'a', nombre_corto: 'Pendiente P.', estado: 'pendiente_pago' }),
      row({ booking_id: 'b', nombre_corto: 'Confirmada C.' }),
      row({ booking_id: 'c', nombre_corto: 'Otra O.' }),
    ]).get('pd-1')!;
    expect([first.name, first.pending]).toEqual(['Confirmada C.', false]);
    expect([second.name, second.pending]).toEqual(['Otra O.', false]);
    expect([third.name, third.pending]).toEqual(['Pendiente P.', true]);
  });

  it('una persona va en singular', () => {
    expect(bookingsByDate([row({ booking_id: 'a', pax: 1 })]).get('pd-1')![0].text).toBe('1 persona');
  });

  it('sin filas no hay grupos', () => {
    expect(bookingsByDate([]).size).toBe(0);
  });
});

describe('cuposDeSalida', () => {
  it('«5 de 24 cupos reservados · 19 libres»', () => {
    expect(spotsText({ booked: 5, total: 24, free: 19 })).toBe('5 de 24 cupos reservados · 19 libres');
  });

  it('singulares', () => {
    expect(spotsText({ booked: 1, total: 2, free: 1 })).toBe('1 de 2 cupos reservados · 1 libre');
  });
});
