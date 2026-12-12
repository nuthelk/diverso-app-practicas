import { describe, expect, it } from 'vitest';
import { isRntVerified, planPreview } from '@/features/plans/model/plan-preview';
import { emptyDraft } from '@/features/plans/model/plan';
import { agency } from '@tests/fixtures';

const NOW = new Date('2026-12-03T17:00:00Z');

describe('vista previa del plan («Así lo verá el viajero»)', () => {
  it('un borrador vacío no inventa nada: sin título, lugar, precio ni portada', () => {
    expect(planPreview({ ...emptyDraft(), durationText: '' })).toEqual({ title: '', place: '', price: null, summary: '', cover: null });
  });

  it('toma título, «destino · duración», precio, resumen y la primera foto del formulario', () => {
    const draft = {
      ...emptyDraft(),
      title: '  Jardín: pueblo, café y cascadas ',
      destination: 'Jardín',
      durationText: '1 día',
      priceCop: 189000,
      summary: 'Un día entre café y cascadas',
      photos: ['https://picsum.photos/a.webp', 'https://picsum.photos/b.webp'],
    };
    expect(planPreview(draft)).toEqual({
      title: 'Jardín: pueblo, café y cascadas',
      place: 'Jardín · 1 día',
      price: 189000,
      summary: 'Un día entre café y cascadas',
      cover: 'https://picsum.photos/a.webp',
    });
  });

  it('con solo el destino, el lugar es el destino; con solo la duración, la duración', () => {
    expect(planPreview({ ...emptyDraft(), destination: 'Jardín', durationText: '' }).place).toBe('Jardín');
    expect(planPreview({ ...emptyDraft(), destination: ' ', durationText: '2 días' }).place).toBe('2 días');
  });

  it('un precio 0 o vacío no se muestra', () => {
    expect(planPreview({ ...emptyDraft(), priceCop: 0 }).price).toBeNull();
    expect(planPreview({ ...emptyDraft(), priceCop: null as unknown as number }).price).toBeNull();
  });
});

describe('«Verificada RNT»', () => {
  it('solo con la agencia verificada y el RNT vigente (o por vencer)', () => {
    expect(isRntVerified(agency({ estado_verificacion: 'verificado', rnt_vigente_hasta: '2027-03-31' }), NOW)).toBe(true);
    expect(isRntVerified(agency({ estado_verificacion: 'verificado', rnt_vigente_hasta: '2026-12-20' }), NOW)).toBe(true);
  });

  it('no con el RNT vencido o sin vigencia, ni con la agencia pendiente o rechazada', () => {
    expect(isRntVerified(agency({ estado_verificacion: 'verificado', rnt_vigente_hasta: '2026-11-30' }), NOW)).toBe(false);
    expect(isRntVerified(agency({ estado_verificacion: 'verificado', rnt_vigente_hasta: null }), NOW)).toBe(false);
    expect(isRntVerified(agency({ estado_verificacion: 'pendiente', rnt_vigente_hasta: '2027-03-31' }), NOW)).toBe(false);
    expect(isRntVerified(agency({ estado_verificacion: 'rechazado', rnt_vigente_hasta: '2027-03-31' }), NOW)).toBe(false);
  });

  it('sin agencia cargada no hay sello', () => {
    expect(isRntVerified(null, NOW)).toBe(false);
  });
});
