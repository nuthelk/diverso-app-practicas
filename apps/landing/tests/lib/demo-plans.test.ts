import { describe, expect, it } from 'vitest';
import { DEMO_PLANS } from '@/lib/demo-plans';

describe('DEMO_PLANS', () => {
  it('son los tres planes de la demostración', () => {
    expect(DEMO_PLANS.map((p) => [p.id, p.pricePerPerson, p.seats])).toEqual([
      ['A', 189000, 20],
      ['B', 145000, 3],
      ['C', 165000, 8],
    ]);
  });
});
