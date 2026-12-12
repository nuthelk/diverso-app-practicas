import { describe, expect, it } from 'vitest';
import { departureChips, filterPlans, planCounts } from '@/features/plans/model/plan-list';
import { plan, planDate } from '@tests/fixtures';
import type { Plan } from '@/features/plans/model/plan';

/** 3-dic-2026 al mediodía en Bogotá; las salidas son a las 06:00. */
const NOW = new Date('2026-12-03T17:00:00Z');

const guatape: Plan = { ...plan('Guatapé y Piedra del Peñol', []), id: 'p-1', destino: 'Guatapé', estado: 'publicado' };
const jardin: Plan = { ...plan('Jardín: pueblo, café y cascadas', []), id: 'p-2', destino: 'Jardín', estado: 'publicado' };
const parapente: Plan = { ...plan('Parapente San Félix', []), id: 'p-3', destino: 'Bello', estado: 'borrador' };
const PLANS = [guatape, jardin, parapente];

describe('conteo por estado', () => {
  it('cuenta todos, publicados y sin publicar', () => {
    expect(planCounts(PLANS)).toEqual({ all: 3, published: 2, draft: 1 });
  });

  it('sin planes todo es cero', () => {
    expect(planCounts([])).toEqual({ all: 0, published: 0, draft: 0 });
  });
});

describe('filtrar planes', () => {
  it('«Todos» sin búsqueda devuelve la lista completa, en el mismo orden', () => {
    expect(filterPlans(PLANS, 'all', '')).toEqual(PLANS);
  });

  it('por estado: publicados o sin publicar (borrador)', () => {
    expect(filterPlans(PLANS, 'published', '').map((p) => p.id)).toEqual(['p-1', 'p-2']);
    expect(filterPlans(PLANS, 'draft', '').map((p) => p.id)).toEqual(['p-3']);
  });

  it('busca en el título y en el destino, sin importar mayúsculas ni tildes', () => {
    expect(filterPlans(PLANS, 'all', 'JARDIN').map((p) => p.id)).toEqual(['p-2']);
    expect(filterPlans(PLANS, 'all', 'penol').map((p) => p.id)).toEqual(['p-1']);
    expect(filterPlans(PLANS, 'all', 'bello').map((p) => p.id)).toEqual(['p-3']);
  });

  it('ignora los espacios de los extremos de la búsqueda', () => {
    expect(filterPlans(PLANS, 'all', '  parapente ').map((p) => p.id)).toEqual(['p-3']);
  });

  it('el estado y la búsqueda se combinan', () => {
    expect(filterPlans(PLANS, 'published', 'parapente')).toEqual([]);
    expect(filterPlans(PLANS, 'draft', 'parapente').map((p) => p.id)).toEqual(['p-3']);
  });
});

describe('próximas salidas de la tarjeta', () => {
  it('sin salidas próximas no hay chips ni «más»', () => {
    expect(departureChips(guatape, NOW)).toEqual({ chips: [], more: 0 });
  });

  it('las dos primeras en orden, con vendidos y cupo; el resto se cuenta como «más»', () => {
    const p = {
      ...guatape,
      plan_dates: [
        planDate({ fecha: '2026-12-19', cupo_total: 12, cupo_disponible: 9 }),
        planDate({ fecha: '2026-12-12', cupo_total: 12, cupo_disponible: 3 }),
        planDate({ fecha: '2026-12-26', cupo_total: 12, cupo_disponible: 12 }),
        planDate({ fecha: '2027-01-02', cupo_total: 12, cupo_disponible: 12 }),
      ],
    };
    expect(departureChips(p, NOW)).toEqual({
      chips: [
        { id: 'fecha-2026-12-12', label: 'sáb 12', sold: 9, capacity: 12, full: false },
        { id: 'fecha-2026-12-19', label: 'sáb 19', sold: 3, capacity: 12, full: false },
      ],
      more: 2,
    });
  });

  it('una salida llena sigue entre las próximas y se marca llena', () => {
    const p = { ...guatape, plan_dates: [planDate({ fecha: '2026-12-13', cupo_total: 13, cupo_disponible: 0 })] };
    expect(departureChips(p, NOW).chips).toEqual([{ id: 'fecha-2026-12-13', label: 'dom 13', sold: 13, capacity: 13, full: true }]);
  });

  it('no cuenta las canceladas ni las que ya salieron', () => {
    const p = {
      ...guatape,
      plan_dates: [
        planDate({ fecha: '2026-11-28' }),
        planDate({ fecha: '2026-12-12', cancelada_at: '2026-11-30T15:00:00+00:00', motivo_cancelacion: 'El río está crecido y no es seguro.' }),
        planDate({ fecha: '2026-12-19' }),
      ],
    };
    const { chips, more } = departureChips(p, NOW);
    expect(chips.map((c) => c.id)).toEqual(['fecha-2026-12-19']);
    expect(more).toBe(0);
  });
});
