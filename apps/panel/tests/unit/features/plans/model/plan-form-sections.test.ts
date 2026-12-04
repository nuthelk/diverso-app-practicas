import { describe, expect, it } from 'vitest';
import { cop } from '@/shared/lib/format';
import { emptyDraft, type PlanDraft } from '@/features/plans/model/plan';
import type { ItineraryStep } from '@/features/plans/model/itinerary';
import {
  PLAN_SECTIONS,
  pickActiveSection,
  planSection,
  progressText,
  readyCount,
  sectionStatuses,
  sectionTitleId,
  type PlanSectionKey,
  type SectionStatus,
} from '@/features/plans/model/plan-form-sections';

/** Un borrador con lo esencial completo (el resto como un plan nuevo). */
const complete = (partial: Partial<PlanDraft> = {}): PlanDraft => ({
  ...emptyDraft(),
  title: 'Guatapé y la Piedra',
  destination: 'Guatapé',
  priceCop: 150000,
  durationText: '1 día',
  departureTime: '06:00',
  ...partial,
});

const step = (key: string, day: number, time: string, activity = 'Actividad', extra: Partial<ItineraryStep> = {}): ItineraryStep => ({
  key,
  day,
  time,
  activity,
  ...extra,
});

/** El estado de una sección: [estado, detalle]. */
function status(
  key: PlanSectionKey,
  draft: PlanDraft,
  { photosBlockedReason = '', dayCount = 1 }: { photosBlockedReason?: string; dayCount?: number } = {},
): [SectionStatus['state'], string] {
  const found = sectionStatuses({ draft, photosBlockedReason, dayCount }).find((s) => s.key === key)!;
  return [found.state, found.detail];
}

describe('PLAN_SECTIONS · las seis secciones del formulario', () => {
  it('van en el orden del formulario, cada una con su ancla y su título', () => {
    expect(PLAN_SECTIONS.map((s) => [s.id, s.title])).toEqual([
      ['plan-essentials', 'Lo esencial'],
      ['plan-photos', 'Fotos'],
      ['plan-experience', 'La experiencia'],
      ['plan-itinerary', 'Itinerario'],
      ['plan-meeting-point', 'Punto de encuentro'],
      ['plan-cancellation', 'Cancelación y reembolsos'],
    ]);
  });

  it('planSection da la sección por su clave, y sectionTitleId el id de su título', () => {
    expect(planSection('meetingPoint')).toMatchObject({ id: 'plan-meeting-point', title: 'Punto de encuentro' });
    expect(sectionTitleId('plan-meeting-point')).toBe('plan-meeting-point-title');
  });

  it('sectionStatuses devuelve una por sección, en el mismo orden', () => {
    const statuses = sectionStatuses({ draft: emptyDraft(), photosBlockedReason: '', dayCount: 1 });
    expect(statuses.map((s) => s.key)).toEqual(PLAN_SECTIONS.map((s) => s.key));
    expect(statuses.map((s) => s.title)).toEqual(PLAN_SECTIONS.map((s) => s.title));
  });
});

describe('Lo esencial', () => {
  it('lista con título, destino, precio, duración y hora de salida: muestra el precio y la duración', () => {
    expect(status('essentials', complete())).toEqual(['ready', `${cop(150000)} · 1 día`]);
  });

  it.each([
    [{ title: '  ' }, 'Falta: título'],
    [{ destination: '' }, 'Falta: destino'],
    [{ priceCop: 0 }, 'Falta: precio'],
    [{ priceCop: null as unknown as number }, 'Falta: precio'],
    [{ durationText: '' }, 'Falta: duración'],
    [{ departureTime: '' }, 'Falta: hora de salida'],
    [{ departureTime: '25:99' }, 'Revisa la hora de salida'],
  ])('si falta algo pide atención y dice qué (%o)', (partial, detail) => {
    expect(status('essentials', complete(partial))).toEqual(['attention', detail]);
  });

  it('dice lo primero que falta, en el orden del formulario', () => {
    expect(status('essentials', emptyDraft())).toEqual(['attention', 'Falta: título']);
    expect(status('essentials', complete({ destination: '', priceCop: 0 }))).toEqual(['attention', 'Falta: destino']);
  });
});

describe('Fotos', () => {
  it('sin fotos es opcional (las fotos no son obligatorias)', () => {
    expect(status('photos', complete())).toEqual(['neutral', 'Opcional']);
  });

  it('con al menos una foto está lista y cuenta cuántas lleva', () => {
    expect(status('photos', complete({ photos: ['a', 'b'] }))).toEqual(['ready', '2 de 5 fotos']);
  });

  it('mientras sube o con una subida fallida pide atención con el mismo motivo que bloquea el guardado', () => {
    expect(status('photos', complete({ photos: ['a'] }), { photosBlockedReason: 'Espera a que terminen de subir las fotos.' })).toEqual([
      'attention',
      'Espera a que terminen de subir las fotos.',
    ]);
  });
});

describe('La experiencia', () => {
  it('sin resumen ni descripción es opcional', () => {
    expect(status('experience', complete({ summary: ' ', description: '' }))).toEqual(['neutral', 'Opcional']);
  });

  it.each([
    [{ summary: 'Un día en el agua' }, 'Con resumen'],
    [{ description: 'Salimos de Medellín…' }, 'Con descripción'],
    [{ summary: 'Un día en el agua', description: 'Salimos…' }, 'Con resumen y descripción'],
  ])('con resumen o descripción está lista (%o)', (partial, detail) => {
    expect(status('experience', complete(partial))).toEqual(['ready', detail]);
  });
});

describe('Itinerario', () => {
  it('sin pasos es neutral (un itinerario vacío se puede guardar)', () => {
    expect(status('itinerary', complete())).toEqual(['neutral', 'Sin pasos todavía']);
  });

  it('con pasos completos está lista y cuenta los pasos', () => {
    expect(status('itinerary', complete({ itinerary: [step('a', 1, '07:00')] }))).toEqual(['ready', '1 paso']);
    expect(status('itinerary', complete({ itinerary: [step('a', 1, '07:00'), step('b', 1, '09:00')] }))).toEqual(['ready', '2 pasos']);
  });

  it.each([
    [[step('a', 1, '07:00'), step('b', 1, '', 'Almuerzo')], 'Falta la hora de un paso'],
    [[step('a', 1, '', '')], 'Falta la hora de un paso'],
    [[step('a', 1, '25:99', 'Almuerzo')], 'Falta la hora de un paso'],
    [[step('a', 1, '07:00', ' ')], 'Falta la actividad de un paso'],
    [[step('a', 1, '', 'Desayuno', { unreadableTime: '8' })], 'Elige de nuevo la hora de un paso'],
  ])('un paso incompleto o con la hora ilegible pide atención (%#)', (itinerary, detail) => {
    expect(status('itinerary', complete({ itinerary }))).toEqual(['attention', detail]);
  });

  it('un paso en un día que el plan ya no tiene pide atención antes que lo demás', () => {
    const itinerary = [step('a', 1, '', ''), step('b', 3, '07:00')];
    expect(status('itinerary', complete({ itinerary }), { dayCount: 2 })).toEqual([
      'attention',
      'Hay pasos en días que el plan ya no tiene',
    ]);
  });
});

describe('Punto de encuentro', () => {
  const pin = { latitude: 6.233841, longitude: -75.159812 };

  it('sin dirección ni ubicación es opcional', () => {
    expect(status('meetingPoint', complete({ meetingPoint: '  ' }))).toEqual(['neutral', 'Opcional']);
  });

  it.each([
    [{ meetingPoint: 'Parque principal' }, 'Con dirección'],
    [{ meetingPointCoordinates: pin }, 'Con ubicación en el mapa'],
    [{ meetingPoint: 'Parque principal', meetingPointCoordinates: pin }, 'Con dirección y ubicación en el mapa'],
  ])('con dirección o ubicación está lista (%o)', (partial, detail) => {
    expect(status('meetingPoint', complete(partial))).toEqual(['ready', detail]);
  });

  it('una ubicación fuera de rango pide atención (el guardado la rechaza)', () => {
    expect(status('meetingPoint', complete({ meetingPointCoordinates: { latitude: 95, longitude: 0 } }))).toEqual([
      'attention',
      'La ubicación del mapa no es válida. Vuelve a marcarla.',
    ]);
  });
});

describe('Cancelación y reembolsos', () => {
  it('con una política válida está lista y resume la cancelación gratuita', () => {
    expect(status('cancellation', complete())).toEqual(['ready', 'Gratis hasta 48 h antes']);
    expect(status('cancellation', complete({ freeCancellationHours: 1 }))).toEqual(['ready', 'Gratis hasta 1 h antes']);
  });

  it('la hora de salida no cuenta aquí (vive en «Lo esencial»)', () => {
    expect(status('cancellation', complete({ departureTime: '' }))[0]).toBe('ready');
  });

  it.each([
    [{ freeCancellationHours: 0 }, 'Revisa las horas de cancelación gratuita'],
    [{ partialRefundHours: 24 }, 'Revisa el reembolso parcial'],
    [{ partialRefundHours: 48, partialRefundPercent: 50 }, 'Revisa el reembolso parcial'],
    [{ partialRefundHours: 24, partialRefundPercent: 100 }, 'Revisa el reembolso parcial'],
    [{ policyNotes: 'Reembolso del 100 % hasta 1 hora antes.' }, 'Las notas no pueden tener reglas de reembolso'],
  ])('con un error de la política pide atención (%o)', (partial, detail) => {
    expect(status('cancellation', complete(partial))).toEqual(['attention', detail]);
  });

  it('dice el primer error, en el orden de los campos', () => {
    expect(status('cancellation', complete({ freeCancellationHours: 0, policyNotes: 'Reembolso total.' }))).toEqual([
      'attention',
      'Revisa las horas de cancelación gratuita',
    ]);
  });
});

describe('progreso', () => {
  it('cuenta las secciones listas de las seis', () => {
    const statuses = sectionStatuses({ draft: complete(), photosBlockedReason: '', dayCount: 1 });
    expect(readyCount(statuses)).toBe(2); // lo esencial y la cancelación
    expect(progressText(statuses)).toBe('2 de 6 listas');
  });

  it('un plan nuevo arranca con la cancelación lista (48 h por defecto)', () => {
    expect(progressText(sectionStatuses({ draft: emptyDraft(), photosBlockedReason: '', dayCount: 1 }))).toBe('1 de 6 listas');
  });
});

describe('pickActiveSection · la sección resaltada en el índice', () => {
  const LINE = 200;

  it('la última cuyo borde de arriba ya pasó la línea de lectura (aunque la anterior siga asomando arriba)', () => {
    const tops = [['a', -900], ['b', -40], ['c', 180], ['d', 620]] as const;
    expect(pickActiveSection(tops, LINE, false)).toBe('c');
  });

  it('una sección corta elegida en el índice queda arriba y la siguiente todavía no llega a la línea', () => {
    expect(pickActiveSection([['a', -300], ['b', 80], ['c', 276]], LINE, false)).toBe('b');
  });

  it('arriba de todo, antes de que alguna llegue a la línea, la primera', () => {
    expect(pickActiveSection([['a', 260], ['b', 700]], LINE, false)).toBe('a');
  });

  it('al llegar al final de la página, la última (puede ser muy corta para llegar a la línea)', () => {
    expect(pickActiveSection([['a', -900], ['b', 120], ['c', 520]], LINE, true)).toBe('c');
  });
});
