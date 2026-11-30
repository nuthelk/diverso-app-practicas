import { describe, expect, it } from 'vitest';
import { draftToRow, planToDraft } from '@/features/plans/api/plan-row';
import { emptyDraft } from '@/features/plans/model/plan';
import { plan } from '@tests/fixtures';

describe('draftToRow', () => {
  const hours = (durationText: string) => draftToRow({ ...emptyDraft(), durationText }).duracion_horas;

  it('traduce el borrador a columnas snake_case', () => {
    const row = draftToRow({
      ...emptyDraft(),
      title: 'Guatapé',
      destination: 'Guatapé',
      priceCop: 165000,
      meetingPoint: 'Parque',
      cancellationPolicy: 'Cancelación gratis hasta 48 horas antes.',
    });
    expect(row).toMatchObject({
      titulo: 'Guatapé',
      precio_cop: 165000,
      punto_encuentro: 'Parque',
      politica_cancelacion: 'Cancelación gratis hasta 48 horas antes.',
      duracion_texto: '1 día',
      duracion_horas: 12,
      incluye_transporte: true,
    });
  });

  it.each([
    ['1 día', 12],
    ['2 días / 1 noche', 40],
    ['3 días', 36],
    ['4 horas', 4],
    ['2,5 horas', 2.5],
    ['90 minutos', 1.5],
    ['Medio día', 12],
    ['Todo el día', 12],
    ['Horas', 4],
    ['Minutos', 0.5],
  ])('duración «%s» → %s h', (text, expected) => {
    expect(hours(text)).toBe(expected);
  });
});

describe('draftDesdePlan', () => {
  it('traduce la fila del plan al borrador del formulario', () => {
    const p = {
      ...plan('Guatapé', []),
      id: 'p-1',
      categoria: 'cultura',
      precio_cop: 165000,
      duracion_texto: '2 días',
      punto_encuentro: 'Parque',
      incluye: ['Guía'],
      itinerario: [{ hora: '07:00', actividad: 'Salida' }],
      politica_notas: null as unknown as string,
      horas_reembolso_parcial: 24,
      porcentaje_reembolso_parcial: 50,
      hora_salida: '07:30:00',
      fotos: ['https://x.co/a.jpg'],
    };
    expect(planToDraft(p)).toEqual({
      id: 'p-1',
      title: 'Guatapé',
      destination: 'Antioquia',
      category: 'cultura',
      priceCop: 165000,
      summary: '',
      description: '',
      durationText: '2 días',
      meetingPoint: 'Parque',
      includes: ['Guía'],
      includesTransport: true,
      includesFood: false,
      includesLodging: false,
      itinerary: [{ time: '07:00', activity: 'Salida' }],
      cancellationPolicy: '',
      policyNotes: '',
      freeCancellationHours: 48,
      partialRefundHours: 24,
      partialRefundPercent: 50,
      departureTime: '07:30',
      photos: ['https://x.co/a.jpg'],
    });
  });

  it('copia las listas: editar el borrador no toca el plan', () => {
    const p = { ...plan('Guatapé', []), incluye: ['Guía'], itinerario: [{ hora: '07:00', actividad: 'Salida' }], fotos: ['https://x.co/a.jpg'] };
    const d = planToDraft(p);
    d.includes.push('Almuerzo');
    d.itinerary[0].activity = 'Otra';
    d.photos.push('https://x.co/b.jpg');
    expect(p.incluye).toEqual(['Guía']);
    expect(p.itinerario[0].actividad).toBe('Salida');
    expect(p.fotos).toEqual(['https://x.co/a.jpg']);
  });
});

describe('itinerario (columna jsonb)', () => {
  it('se guarda con las claves de la columna (hora, actividad) y se lee con las del borrador', () => {
    const row = draftToRow({ ...emptyDraft(), itinerary: [{ time: '07:00', activity: 'Salida' }] });
    expect(row.itinerario).toEqual([{ hora: '07:00', actividad: 'Salida' }]);
    const d = planToDraft({ ...plan('Guatapé', []), itinerario: [{ hora: '08:00', actividad: 'Desayuno' }] });
    expect(d.itinerary).toEqual([{ time: '08:00', activity: 'Desayuno' }]);
  });
});
