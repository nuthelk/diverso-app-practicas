import { describe, expect, it } from 'vitest';
import { EXAMPLE_PLANS } from '@/lib/example-plans';

describe('EXAMPLE_PLANS', () => {
  it('son los tres planes de ejemplo del brief', () => {
    expect(EXAMPLE_PLANS.map((p) => [p.id, p.pricePerPerson, p.seats])).toEqual([
      ['A', 189000, 20],
      ['B', 145000, 3],
      ['C', 165000, 8],
    ]);
  });
});
