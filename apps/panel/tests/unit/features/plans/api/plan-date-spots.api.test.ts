import { beforeEach, describe, expect, it, vi } from 'vitest';
import { updatePlanDateSpots } from '@/features/plans/api/plans.api';
import { SPOTS_BELOW_RESERVED_MESSAGE, SPOTS_CHANGED_MESSAGE } from '@/features/plans/model/plan-dates';

/** Supabase mínimo: registra el `update` con sus filtros y responde con las filas que el test indique. */
const recorded = vi.hoisted(() => ({
  calls: 0,
  table: '',
  update: null as unknown,
  eq: [] as [string, unknown][],
  select: '',
  response: { data: [{ id: 'f-1' }] as unknown, error: null as unknown },
}));

vi.mock('@/shared/api/supabase', () => {
  const query = {
    update: (row: unknown) => {
      recorded.update = row;
      return query;
    },
    eq: (column: string, value: unknown) => {
      recorded.eq.push([column, value]);
      return query;
    },
    select: (columns: string) => {
      recorded.select = columns;
      return Promise.resolve(recorded.response);
    },
  };
  return {
    supabase: {
      from: (table: string) => {
        recorded.calls++;
        recorded.table = table;
        return query;
      },
    },
  };
});

beforeEach(() => {
  recorded.calls = 0;
  recorded.table = '';
  recorded.update = null;
  recorded.eq = [];
  recorded.select = '';
  recorded.response = { data: [{ id: 'f-1' }], error: null };
});

/** 12 cupos de los que 7 están reservados: quedan 5 libres. */
const date = { id: 'f-1', cupo_total: 12, cupo_disponible: 5 };

describe('cambiar el cupo de una fecha', () => {
  it('escribe el cupo total y los libres (total − reservados) solo si nadie reservó mientras tanto', async () => {
    await updatePlanDateSpots(date, 20);
    expect(recorded.table).toBe('plan_dates');
    expect(recorded.update).toEqual({ cupo_total: 20, cupo_disponible: 13 });
    expect(recorded.eq).toEqual([
      ['id', 'f-1'],
      ['cupo_total', 12],
      ['cupo_disponible', 5],
    ]);
    expect(recorded.select).toBe('id');
  });

  it('también deja bajar el cupo hasta lo que ya está reservado (cero libres)', async () => {
    await updatePlanDateSpots(date, 7);
    expect(recorded.update).toEqual({ cupo_total: 7, cupo_disponible: 0 });
  });

  it('si la fecha cambió (nadie actualizó filas) falla con un mensaje que pide recargar y no deja nada a medias', async () => {
    recorded.response = { data: [], error: null };
    await expect(updatePlanDateSpots(date, 20)).rejects.toThrow(SPOTS_CHANGED_MESSAGE);
    expect(SPOTS_CHANGED_MESSAGE).toBe('Los cupos de esta fecha ya no son los que cargaste: alguien reservó o el cambio ya se había guardado. Recarga la lista para ver los actuales.');
  });

  it('un cupo menor que lo reservado se rechaza sin tocar la base', async () => {
    await expect(updatePlanDateSpots(date, 6)).rejects.toThrow(SPOTS_BELOW_RESERVED_MESSAGE);
    expect(recorded.calls).toBe(0);
    expect(SPOTS_BELOW_RESERVED_MESSAGE).toBe('El cupo no puede ser menor que las personas que ya reservaron.');
  });

  it('sin reservas, el cupo libre queda igual al total', async () => {
    await updatePlanDateSpots({ id: 'f-2', cupo_total: 10, cupo_disponible: 10 }, 4);
    expect(recorded.update).toEqual({ cupo_total: 4, cupo_disponible: 4 });
  });

  it('en una fecha llena, subir el cupo abre solo la diferencia', async () => {
    await updatePlanDateSpots({ id: 'f-3', cupo_total: 8, cupo_disponible: 0 }, 10);
    expect(recorded.update).toEqual({ cupo_total: 10, cupo_disponible: 2 });
  });

  it.each([0, 41, 7.5])('un cupo fuera de 1 a 40 o con decimales (%s) se rechaza con un mensaje claro y sin tocar la base', async (spots) => {
    await expect(updatePlanDateSpots({ id: 'f-4', cupo_total: 10, cupo_disponible: 10 }, spots)).rejects.toThrow('El cupo va de 1 a 40.');
    expect(recorded.calls).toBe(0);
  });

  it('una fecha que ya trae más de 40 cupos conserva su tope', async () => {
    await updatePlanDateSpots({ id: 'f-5', cupo_total: 45, cupo_disponible: 45 }, 44);
    expect(recorded.update).toEqual({ cupo_total: 44, cupo_disponible: 44 });
    await expect(updatePlanDateSpots({ id: 'f-5', cupo_total: 45, cupo_disponible: 45 }, 46)).rejects.toThrow('El cupo va de 1 a 45.');
  });

  it('un error de la base se lanza tal cual', async () => {
    const failure = new Error('FECHA_CANCELADA');
    recorded.response = { data: null, error: failure };
    await expect(updatePlanDateSpots(date, 20)).rejects.toBe(failure);
  });
});
