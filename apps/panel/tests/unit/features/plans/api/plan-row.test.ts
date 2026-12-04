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
      itinerary: [{ key: expect.any(String), day: 1, time: '07:00', activity: 'Salida' }],
      cancellationPolicy: '',
      policyNotes: '',
      freeCancellationHours: 48,
      partialRefundHours: 24,
      partialRefundPercent: 50,
      departureTime: '07:30',
      photos: ['https://x.co/a.jpg'],
      meetingPointCoordinates: null,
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
  const step = (day: number, time: string, activity: string) => ({ key: `k-${day}-${time}`, day, time, activity });

  it('se guarda con las claves de la columna (hora, actividad) y se lee con las del borrador', () => {
    const row = draftToRow({ ...emptyDraft(), itinerary: [step(1, '07:00', 'Salida')] });
    expect(row.itinerario).toEqual([{ hora: '07:00', actividad: 'Salida' }]);
    const d = planToDraft({ ...plan('Guatapé', []), itinerario: [{ hora: '08:00', actividad: 'Desayuno' }] });
    expect(d.itinerary).toEqual([{ key: expect.any(String), day: 1, time: '08:00', activity: 'Desayuno' }]);
  });

  it('un plan de varios días guarda el día de cada paso (`dia`); uno de un día no lo lleva', () => {
    const itinerary = [step(1, '07:00', 'Salida'), step(2, '06:30', 'Amanecer')];
    expect(draftToRow({ ...emptyDraft(), durationText: '2 días', itinerary }).itinerario).toEqual([
      { dia: 1, hora: '07:00', actividad: 'Salida' },
      { dia: 2, hora: '06:30', actividad: 'Amanecer' },
    ]);
    for (const durationText of ['1 día', '6 horas', '90 minutos']) {
      expect(draftToRow({ ...emptyDraft(), durationText, itinerary: [step(1, '07:00', 'Salida')] }).itinerario).toEqual([
        { hora: '07:00', actividad: 'Salida' },
      ]);
    }
  });

  it('se guarda en orden cronológico y sin espacios sobrantes en la actividad', () => {
    const itinerary = [step(2, '06:30', 'Amanecer'), step(1, '09:00', ' Malecón '), step(1, '07:00', 'Salida')];
    expect(draftToRow({ ...emptyDraft(), durationText: '2 días', itinerary }).itinerario).toEqual([
      { dia: 1, hora: '07:00', actividad: 'Salida' },
      { dia: 1, hora: '09:00', actividad: 'Malecón' },
      { dia: 2, hora: '06:30', actividad: 'Amanecer' },
    ]);
  });

  it('lee el formato nuevo con `dia` y el viejo con el día dentro de la hora, y los deja en orden', () => {
    const d = planToDraft({
      ...plan('Guatapé', []),
      duracion_texto: '2 días / 1 noche',
      itinerario: [
        { hora: 'Día 2 - 06:30', actividad: 'Amanecer en la Piedra' },
        { hora: 'Día 1 - 07:30', actividad: 'Salida de Medellín' },
        { dia: 1, hora: '11:00', actividad: 'Malecón' },
      ],
    });
    expect(d.itinerary.map(({ day, time, activity }) => [day, time, activity])).toEqual([
      [1, '07:30', 'Salida de Medellín'],
      [1, '11:00', 'Malecón'],
      [2, '06:30', 'Amanecer en la Piedra'],
    ]);
  });

  it('una hora que no se entiende queda vacía y se recuerda el texto para avisarlo', () => {
    const d = planToDraft({ ...plan('Guatapé', []), itinerario: [{ hora: '8', actividad: 'Desayuno' }] });
    expect(d.itinerary[0]).toMatchObject({ day: 1, time: '', activity: 'Desayuno', unreadableTime: '8' });
  });
});

describe('punto de encuentro en el mapa (punto_encuentro_lat / punto_encuentro_lng)', () => {
  it('se leen como coordenadas del borrador; sin pin (o a medias), null', () => {
    const withPin = planToDraft({ ...plan('Guatapé', []), punto_encuentro_lat: 6.233835, punto_encuentro_lng: -75.159812 });
    expect(withPin.meetingPointCoordinates).toEqual({ latitude: 6.233835, longitude: -75.159812 });
    expect(planToDraft(plan('Guatapé', [])).meetingPointCoordinates).toBeNull();
    expect(planToDraft({ ...plan('Guatapé', []), punto_encuentro_lat: 6.2, punto_encuentro_lng: null }).meetingPointCoordinates).toBeNull();
  });

  it('un numeric que llega como texto también se lee', () => {
    const p = { ...plan('Guatapé', []), punto_encuentro_lat: '6.233835', punto_encuentro_lng: '-75.159812' } as unknown as Parameters<
      typeof planToDraft
    >[0];
    expect(planToDraft(p).meetingPointCoordinates).toEqual({ latitude: 6.233835, longitude: -75.159812 });
  });

  it('se guardan redondeadas a 6 decimales, o las dos en null', () => {
    const row = draftToRow({ ...emptyDraft(), meetingPointCoordinates: { latitude: 6.2338349876, longitude: -75.1598123456 } });
    expect(row).toMatchObject({ punto_encuentro_lat: 6.233835, punto_encuentro_lng: -75.159812 });
    expect(draftToRow(emptyDraft())).toMatchObject({ punto_encuentro_lat: null, punto_encuentro_lng: null });
  });
});
