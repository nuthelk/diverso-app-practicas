import { describe, expect, it } from 'vitest';
import { DOCUMENTS } from '@/features/legal/model/legal';
import { match } from '@/app/params/doc';

describe('matcher doc', () => {
  it.each(Object.keys(DOCUMENTS))('acepta el documento %s', (id) => {
    expect(match(id)).toBe(true);
  });

  it.each(['', 'terminos', 'Privacidad', 'privacidad/', 'constructor', 'toString', '__proto__'])('rechaza %j', (param) => {
    expect(match(param)).toBe(false);
  });
});
