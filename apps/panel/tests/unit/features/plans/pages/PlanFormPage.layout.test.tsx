import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { agency, mockScreen, plan, text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/agencies/api/agencies.api', () => ({ myAgency: vi.fn() }));
vi.mock('@/features/plans/api/plans.api', () => ({ myPlans: vi.fn(), createPlan: vi.fn(), updatePlan: vi.fn() }));

import { myAgency } from '@/features/agencies/api/agencies.api';
import { myPlans } from '@/features/plans/api/plans.api';
import type { Plan } from '@/features/plans/model/plan';
import PlanFormPage from '@/features/plans/pages/PlanFormPage';

const myAgencyMock = vi.mocked(myAgency);
const myPlansMock = vi.mocked(myPlans);

/** IntersectionObserver falso (jsdom no lo trae): guarda cada observador para que el test diga qué se ve. */
class FakeObserver {
  static all: FakeObserver[] = [];
  readonly targets = new Set<Element>();
  constructor(
    readonly callback: IntersectionObserverCallback,
    readonly options: IntersectionObserverInit = {},
  ) {
    FakeObserver.all.push(this);
  }
  observe(target: Element) {
    this.targets.add(target);
  }
  unobserve(target: Element) {
    this.targets.delete(target);
  }
  disconnect() {
    this.targets.clear();
  }
  takeRecords() {
    return [];
  }
  /** Simula que esos elementos entran (true) o salen (false) de la zona observada. */
  emit(changes: [Element, boolean][]) {
    const entries = changes.map(([target, isIntersecting]) => ({ target, isIntersecting }) as IntersectionObserverEntry);
    act(() => this.callback(entries, this as unknown as IntersectionObserver));
  }
}

/** El observador de la línea de lectura (las secciones) y el del final de la página. */
const sectionsObserver = () => FakeObserver.all.findLast((o) => o.options.rootMargin)!;
const endObserver = () => FakeObserver.all.find((o) => !o.options.rootMargin)!;

const scrollIntoView = vi.fn();

beforeEach(() => {
  FakeObserver.all = [];
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  Element.prototype.scrollIntoView = scrollIntoView;
  myAgencyMock.mockResolvedValue(agency({ id: 'ag-7' }));
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
});

const renderForm = (planId?: string) =>
  renderWithRoute(<PlanFormPage planId={planId} />, { route: planId ? `/planes/editar/${planId}` : '/planes/nuevo' });

async function renderEdit(partial: Partial<Plan> = {}) {
  myPlansMock.mockResolvedValue([{ ...plan('Guatapé', []), id: 'p-1', agency_id: 'ag-7', ...partial }]);
  const r = renderForm('p-1');
  await screen.findByText('Editar plan');
  return r;
}

const TITLES = ['Lo esencial', 'Fotos', 'La experiencia', 'Itinerario', 'Punto de encuentro', 'Cancelación y reembolsos'];
const IDS = ['plan-essentials', 'plan-photos', 'plan-experience', 'plan-itinerary', 'plan-meeting-point', 'plan-cancellation'];

const index = () => screen.getByRole('navigation', { name: 'Secciones del plan' });
const indexLinks = () => within(index()).getAllByRole('link');
const indexLink = (title: string) => within(index()).getByRole('link', { name: new RegExp(`^${title}`) });
const current = () => indexLinks().filter((l) => l.getAttribute('aria-current') === 'true').map((l) => text(l.querySelector('[data-section-title]')));
const sectionEl = (title: string) => screen.getByRole('region', { name: title });
const saveButton = () => screen.getByRole('button', { name: 'Guardar' });

/** Pone el borde de arriba de cada sección (px desde arriba de la ventana): jsdom no mide nada. */
function place(tops: Record<string, number>) {
  for (const [title, top] of Object.entries(tops)) {
    sectionEl(title).getBoundingClientRect = () => ({ top, bottom: top + 300, height: 300, left: 0, right: 0, width: 0, x: 0, y: top }) as DOMRect;
  }
}

/** Las secciones con «Itinerario» pasando la línea de lectura y «Punto de encuentro» todavía debajo. */
const READING_ITINERARY = {
  'Lo esencial': -1400,
  Fotos: -1000,
  'La experiencia': -700,
  Itinerario: 120,
  'Punto de encuentro': 420,
  'Cancelación y reembolsos': 900,
};

describe('Formulario de plan · las secciones', () => {
  it('son seis tarjetas, en este orden, cada una con su ancla', () => {
    renderForm();
    const regions = screen.getAllByRole('region');
    expect(regions.map((r) => text(document.getElementById(r.getAttribute('aria-labelledby')!)))).toEqual(TITLES);
    expect(regions.map((r) => r.id)).toEqual(IDS);
  });

  it('ya no existe la sección combinada «Encuentro, cancelación y fotos»', () => {
    renderForm();
    expect(screen.queryByRole('region', { name: 'Encuentro, cancelación y fotos' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Resumen y descripción' })).toBeNull();
  });

  it('el título de cada sección recibe el foco (para llegar desde el índice) sin entrar al orden del Tab', () => {
    renderForm();
    for (const title of TITLES) {
      const heading = within(sectionEl(title)).getByRole('heading', { level: 2, name: title });
      expect(heading.getAttribute('tabindex')).toBe('-1');
    }
  });
});

describe('Formulario de plan · cabecera del índice', () => {
  it('un plan nuevo: «Nuevo plan», en borrador, volver a planes y la pista de que se guarda como borrador', () => {
    renderForm();
    const heading = screen.getByRole('heading', { level: 1, name: 'Nuevo plan' });
    expect(text(heading.parentElement)).toContain('Borrador');
    expect(screen.getByRole('link', { name: 'Volver a planes' }).getAttribute('href')).toBe('#/planes');
    expect(text(document.body)).toContain('Se guarda como borrador; lo publicas desde la lista de planes.');
  });

  it('al editar muestra el estado actual del plan y no la pista del borrador', async () => {
    await renderEdit({ estado: 'publicado' });
    const heading = screen.getByRole('heading', { level: 1, name: 'Editar plan' });
    expect(text(heading.parentElement)).toContain('Publicado');
    expect(text(document.body)).not.toContain('Se guarda como borrador');
  });

  it('un plan en borrador que se edita dice «Borrador»', async () => {
    await renderEdit({ estado: 'borrador' });
    expect(text(screen.getByRole('heading', { level: 1, name: 'Editar plan' }).parentElement)).toContain('Borrador');
  });
});

describe('Formulario de plan · índice de secciones', () => {
  it('enlaza las seis secciones, en orden, con su estado y su detalle', () => {
    renderForm();
    expect(indexLinks().map((l) => l.getAttribute('href'))).toEqual(IDS.map((id) => `#${id}`));
    expect(indexLinks().map((l) => text(l))).toEqual([
      'Lo esencial (por revisar) Falta: título',
      'Fotos Opcional',
      'La experiencia Opcional',
      'Itinerario Sin pasos todavía',
      'Punto de encuentro Opcional',
      'Cancelación y reembolsos (lista) Gratis hasta 48 h antes',
    ]);
  });

  it('cuenta las secciones listas con una barra de progreso con nombre', () => {
    renderForm();
    expect(text(index())).toContain('1 de 6 listas');
    const bar = within(index()).getByRole('progressbar', { name: 'Secciones listas' });
    expect(bar.getAttribute('aria-valuenow')).toBe('1');
    expect(bar.getAttribute('aria-valuemin')).toBe('0');
    expect(bar.getAttribute('aria-valuemax')).toBe('6');
    expect(bar.getAttribute('aria-valuetext')).toBe('1 de 6 listas');
  });

  it('el estado cambia mientras se escribe', () => {
    renderForm();
    fireEvent.input(screen.getByLabelText('Título del plan *'), { target: { value: 'Guatapé' } });
    expect(text(indexLink('Lo esencial'))).toContain('Falta: destino');
    fireEvent.input(screen.getByLabelText('Destino *'), { target: { value: 'Guatapé' } });
    fireEvent.input(screen.getByLabelText(/^Precio final/), { target: { value: '150000' } });
    expect(text(indexLink('Lo esencial'))).toMatch(/^Lo esencial \(lista\) .*150\.000 · 1 día$/);

    fireEvent.input(screen.getByLabelText('Resumen corto'), { target: { value: 'Un día en el embalse' } });
    expect(text(indexLink('La experiencia'))).toBe('La experiencia (lista) Con resumen');

    const bar = within(index()).getByRole('progressbar', { name: 'Secciones listas' });
    expect(bar.getAttribute('aria-valuenow')).toBe('3');
    expect(text(index())).toContain('3 de 6 listas');
  });

  it('un enlace lleva a su sección: la desplaza, enfoca su título, la marca como actual y no cambia la ruta', () => {
    const { route } = renderForm();
    fireEvent.click(indexLink('Itinerario'));
    expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: 'start' }));
    expect(scrollIntoView.mock.contexts.at(-1)).toBe(sectionEl('Itinerario'));
    expect(document.activeElement).toBe(within(sectionEl('Itinerario')).getByRole('heading', { level: 2 }));
    expect(current()).toEqual(['Itinerario']);
    expect(route()).toBe('/planes/nuevo');
  });

  it('al arrancar la sección actual es la primera', () => {
    renderForm();
    expect(current()).toEqual(['Lo esencial']);
  });
});

describe('Formulario de plan · el índice sigue el desplazamiento', () => {
  it('observa las seis secciones con una franja de 1 px en la línea de lectura, y el final de la página', () => {
    renderForm();
    expect([...sectionsObserver().targets].map((t) => t.id)).toEqual(IDS);
    expect(sectionsObserver().options.rootMargin).toBe(`-200px 0px -${window.innerHeight - 201}px 0px`);
    expect(endObserver().targets.size).toBe(1);
  });

  it('marca la última sección cuyo borde pasó la línea de lectura, aunque la anterior siga asomando arriba', () => {
    renderForm();
    place(READING_ITINERARY);
    sectionsObserver().emit([[sectionEl('Itinerario'), true]]);
    expect(current()).toEqual(['Itinerario']);

    place({ ...READING_ITINERARY, Itinerario: -100, 'Punto de encuentro': 190 });
    sectionsObserver().emit([[sectionEl('Punto de encuentro'), true]]);
    expect(current()).toEqual(['Punto de encuentro']);
  });

  it('arriba de todo, antes de que alguna sección llegue a la línea, marca la primera', () => {
    renderForm();
    place({ 'Lo esencial': 260, Fotos: 700, 'La experiencia': 1000, Itinerario: 1400, 'Punto de encuentro': 1600, 'Cancelación y reembolsos': 2000 });
    sectionsObserver().emit([[sectionEl('Lo esencial'), false]]);
    expect(current()).toEqual(['Lo esencial']);
  });

  it('al final de la página marca la última, aunque sea muy corta para llegar a la línea', () => {
    renderForm();
    place(READING_ITINERARY);
    endObserver().emit([[[...endObserver().targets][0]!, true]]);
    expect(current()).toEqual(['Cancelación y reembolsos']);
  });

  it('la sección elegida en el índice se mantiene mientras la página se desplaza hacia ella, hasta que la persona desplace', () => {
    renderForm();
    fireEvent.click(indexLink('Punto de encuentro'));
    place(READING_ITINERARY); // el desplazamiento suave pasa por el itinerario
    sectionsObserver().emit([[sectionEl('Itinerario'), true]]);
    expect(current()).toEqual(['Punto de encuentro']);

    fireEvent.wheel(window);
    sectionsObserver().emit([[sectionEl('Itinerario'), true]]);
    expect(current()).toEqual(['Itinerario']);
  });
});

describe('Formulario de plan · «Guardar» según el ancho', () => {
  it('en pantallas anchas va al pie del índice, después de la lista de secciones', () => {
    renderForm();
    expect(screen.getAllByRole('button', { name: 'Guardar' })).toHaveLength(1);
    expect(index().compareDocumentPosition(saveButton()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(saveButton().getAttribute('form')).toBe('plan-form');
  });

  it('en pantallas angostas va arriba, con el título, antes del índice (un solo botón)', () => {
    mockScreen(true);
    renderForm();
    expect(screen.getAllByRole('button', { name: 'Guardar' })).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(index().compareDocumentPosition(saveButton()) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(text(screen.getByRole('heading', { level: 1 }).parentElement)).toContain('Guardar');
    expect(saveButton().getAttribute('form')).toBe('plan-form');
  });
});
