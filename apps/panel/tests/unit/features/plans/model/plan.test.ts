import { describe, expect, it } from 'vitest';
import {
  addPhoto,
  addInclude,
  CATEGORIES,
  emptyDraft,
  priceError,
  categoryLabel,
  upcomingDates,
  plansSummary,
  departureOf,
  hasDeparted,
  isCancelled,
  canCancelDeparture,
} from '@/features/plans/model/plan';
import { inTimeZone, planDate, TODAY, plan } from '@tests/fixtures';

describe('salidaDe / yaSalio (hora de Bogotá, UTC−5 fijo)', () => {
  const p = (time: string) => ({ ...plan('Guatapé', []), hora_salida: time });
  const f = planDate({ fecha: '2026-11-02' });
  // 21:00 en Bogotá del 2-nov = 02:00 UTC del 3-nov: un navegador adelantado ya ve el 3-nov.
  const now = new Date(Date.UTC(2026, 10, 3, 2, 0, 0));

  it('la salida es fecha + hora_salida en Bogotá, expresada como instante UTC', () => {
    expect(departureOf(p('09:00:00'), f).toISOString()).toBe('2026-11-02T14:00:00.000Z');
    expect(departureOf(p('22:30:00'), f).toISOString()).toBe('2026-11-03T03:30:00.000Z');
  });

  it('una salida de las 09:00 ya salió a las 21:00; la de las 22:00 todavía no', () => {
    expect(hasDeparted(p('09:00:00'), f, now)).toBe(true);
    expect(hasDeparted(p('22:00:00'), f, now)).toBe(false);
  });

  it('justo a la hora exacta ya salió; un minuto antes no (misma regla que el servidor y el viajero)', () => {
    const exact = new Date(Date.UTC(2026, 10, 2, 14, 0, 0));
    expect(hasDeparted(p('09:00:00'), f, exact)).toBe(true);
    expect(hasDeparted(p('09:00:00'), f, new Date(exact.getTime() - 60_000))).toBe(false);
  });

  it('las fechas de mañana en adelante no han salido', () => {
    expect(hasDeparted(p('00:00:00'), planDate({ fecha: '2026-11-03' }), now)).toBe(false);
  });
});

describe('fechasFuturas', () => {
  const p = plan('Guatapé', [
    planDate({ fecha: '2026-11-10', cupo_disponible: 3 }),
    planDate({ fecha: '2026-10-24', cupo_disponible: 5 }), // ayer
    planDate({ fecha: '2026-10-25', cupo_disponible: 4 }), // hoy
    planDate({ fecha: '2026-10-30', cupo_disponible: 0 }), // sin cupos
    planDate({ fecha: '2026-10-28', cupo_disponible: 1 }),
  ]);
  const dates = (now: Date) => upcomingDates(p, now).map((d) => d.fecha);
  // La salida de los planes de prueba es a las 06:00 de Bogotá.
  const EARLY_MORNING = new Date(Date.UTC(2026, 9, 25, 10, 0, 0)); // 05:00 en Bogotá del 25-oct
  const NOON = new Date(Date.UTC(2026, 9, 25, 17, 0, 0)); // 12:00 en Bogotá del 25-oct

  it('filtra pasadas y sin cupo, y ordena por fecha', () => {
    expect(dates(EARLY_MORNING)).toEqual(['2026-10-25', '2026-10-28', '2026-11-10']);
  });

  it('la salida de hoy cuenta mientras no haya partido y deja de contar al partir (06:00 en Bogotá)', () => {
    expect(dates(new Date(EARLY_MORNING.getTime() + 59 * 60_000))).toContain('2026-10-25'); // 05:59
    expect(dates(new Date(Date.UTC(2026, 9, 25, 11, 0, 0)))).not.toContain('2026-10-25'); // 06:00 justo
    expect(dates(NOON)).toEqual(['2026-10-28', '2026-11-10']);
  });

  it('no depende de la zona horaria del navegador', () => {
    for (const zone of ['America/Bogota', 'Asia/Tokyo', 'Pacific/Kiritimati', 'America/Los_Angeles']) {
      expect(inTimeZone(zone, () => dates(NOON)), zone).toEqual(['2026-10-28', '2026-11-10']);
      expect(inTimeZone(zone, () => dates(EARLY_MORNING)), zone).toEqual(['2026-10-25', '2026-10-28', '2026-11-10']);
    }
  });

  it('una salida cancelada no se vende aunque sus cupos hayan vuelto', () => {
    const withCancelled = plan('Guatapé', [
      planDate({ fecha: '2026-11-10', cupo_disponible: 3 }),
      planDate({ fecha: '2026-11-14', cupo_disponible: 10, cancelada_at: '2026-10-20T15:00:00+00:00', motivo_cancelacion: 'Río crecido.' }),
    ]);
    expect(upcomingDates(withCancelled, NOON).map((d) => d.fecha)).toEqual(['2026-11-10']);
  });
});

describe('salida cancelada', () => {
  const p = plan('Guatapé', []); // sale a las 06:00 de Bogotá
  const NOW = new Date(Date.UTC(2026, 9, 25, 17, 0, 0)); // 12:00 en Bogotá del 25-oct
  const cancelled = { cancelada_at: '2026-10-20T15:00:00+00:00', motivo_cancelacion: 'El río está crecido.' };

  it('isCancelled: la fecha tiene `cancelada_at`', () => {
    expect(isCancelled(planDate({ fecha: '2026-11-10' }))).toBe(false);
    expect(isCancelled(planDate({ fecha: '2026-11-10', ...cancelled }))).toBe(true);
  });

  it('canCancelDeparture: una salida futura con personas reservadas', () => {
    expect(canCancelDeparture(p, planDate({ fecha: '2026-11-10', cupo_total: 12, cupo_disponible: 5 }), NOW)).toBe(true);
    expect(canCancelDeparture(p, planDate({ fecha: '2026-11-10', cupo_total: 12, cupo_disponible: 11 }), NOW)).toBe(true);
  });

  it('canCancelDeparture: sin reservas no (se elimina la fecha), ni si ya partió o ya está cancelada', () => {
    expect(canCancelDeparture(p, planDate({ fecha: '2026-11-10', cupo_total: 12, cupo_disponible: 12 }), NOW)).toBe(false);
    expect(canCancelDeparture(p, planDate({ fecha: '2026-10-25', cupo_total: 12, cupo_disponible: 5 }), NOW)).toBe(false); // partió a las 06:00
    expect(canCancelDeparture(p, planDate({ fecha: '2026-11-10', cupo_total: 12, cupo_disponible: 5, ...cancelled }), NOW)).toBe(false);
  });

  it('canCancelDeparture: la salida de hoy se puede cancelar hasta la hora de salida (Bogotá)', () => {
    const today = planDate({ fecha: '2026-10-25', cupo_total: 12, cupo_disponible: 5 });
    expect(canCancelDeparture(p, today, new Date(Date.UTC(2026, 9, 25, 10, 59, 0)))).toBe(true); // 05:59
    expect(canCancelDeparture(p, today, new Date(Date.UTC(2026, 9, 25, 11, 0, 0)))).toBe(false); // 06:00
  });
});

describe('draftVacio', () => {
  it('arranca con los valores por defecto del formulario', () => {
    expect(emptyDraft()).toMatchObject({
      id: null,
      title: '',
      category: 'aventura',
      priceCop: 0,
      durationText: '1 día',
      includesTransport: true,
      includesFood: false,
      includesLodging: false,
      includes: [],
      itinerary: [],
      photos: [],
    });
  });

  it('cada llamada devuelve arreglos independientes', () => {
    const a = emptyDraft();
    a.includes.push('Guía');
    expect(emptyDraft().includes).toEqual([]);
  });
});

describe('CATEGORIAS', () => {
  it('tiene las seis categorías con etiqueta y emoji', () => {
    expect(CATEGORIES.map((c) => c.value)).toEqual([
      'aventura',
      'naturaleza',
      'cultura',
      'gastronomia',
      'relax',
      'urbano',
    ]);
    for (const c of CATEGORIES) {
      expect(c.label).not.toBe('');
      expect(c.emoji).not.toBe('');
    }
  });
});

describe('agregarIncluye', () => {
  it('agrega el ítem sin espacios sobrantes', () => {
    expect(addInclude(['Guía'], '  Almuerzo ')).toEqual(['Guía', 'Almuerzo']);
  });

  it.each(['', '   ', 'Guía'])('rechaza «%s» (vacío o repetido): devuelve null', (text) => {
    expect(addInclude(['Guía'], text)).toBeNull();
  });
});

describe('agregarFoto', () => {
  it('agrega la URL sin espacios sobrantes', () => {
    expect(addPhoto([], ' https://x.co/a.jpg ')).toEqual(['https://x.co/a.jpg']);
  });

  it.each(['', 'ftp://x.co/a.jpg', 'x.co/a.jpg', 'https://x.co/a.jpg'])(
    'rechaza «%s» (no es http o está repetida): devuelve null',
    (url) => {
      expect(addPhoto(['https://x.co/a.jpg'], url)).toBeNull();
    },
  );
});

describe('resumenPlanes (línea de contexto de «Planes»)', () => {
  const withStatus = (status: 'publicado' | 'borrador') => ({ ...plan('X', []), estado: status });

  it('cuenta los planes y cuántos están publicados', () => {
    const plans = [withStatus('publicado'), withStatus('borrador'), withStatus('publicado')];
    expect(plansSummary(plans)).toBe('3 planes · 2 publicados');
  });

  it('singular con uno, plural con cero', () => {
    expect(plansSummary([withStatus('publicado')])).toBe('1 plan · 1 publicado');
    expect(plansSummary([withStatus('borrador'), withStatus('borrador')])).toBe('2 planes · 0 publicados');
  });
});

describe('etiquetaCategoria (la categoría como texto, sin emoji)', () => {
  it.each(CATEGORIES.map((c) => [c.value, c.label]))('«%s» se muestra como «%s»', (value, label) => {
    expect(categoryLabel(value)).toBe(label);
  });

  it('un valor que no está en la lista se muestra tal cual', () => {
    expect(categoryLabel('buceo')).toBe('buceo');
  });
});

describe('errorPrecio', () => {
  it('un precio mayor a 0 no tiene error', () => {
    expect(priceError(150000)).toBeUndefined();
  });

  it.each([0, -5, null, undefined, NaN])('%s no es un precio válido', (v) => {
    expect(priceError(v as number)).toBe('El precio debe ser mayor a 0.');
  });
});
