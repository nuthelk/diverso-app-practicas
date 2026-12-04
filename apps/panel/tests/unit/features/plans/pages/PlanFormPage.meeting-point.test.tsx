import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { agency, plan, text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/agencies/api/agencies.api', () => ({ myAgency: vi.fn() }));
vi.mock('@/features/plans/api/plans.api', () => ({ myPlans: vi.fn(), createPlan: vi.fn(), updatePlan: vi.fn() }));
vi.mock('@/shared/api/nominatim', () => ({ reverseGeocode: vi.fn() }));
// Leaflet no se dibuja en jsdom: el mapa (que se carga diferido) se reemplaza por uno que «hace clic» con botones.
vi.mock('@/features/plans/components/plan-form/MeetingPointMap', () => ({
  default: ({
    coordinates,
    onPick,
  }: {
    coordinates: { latitude: number; longitude: number } | null;
    onPick: (c: { latitude: number; longitude: number }) => void;
  }) => (
    <div data-testid="fake-map" data-coordinates={coordinates ? `${coordinates.latitude},${coordinates.longitude}` : ''}>
      <button type="button" onClick={() => onPick({ latitude: 6.233841, longitude: -75.159812 })}>
        Clic en Guatapé
      </button>
      <button type="button" onClick={() => onPick({ latitude: 6.218, longitude: -75.24 })}>
        Clic en El Peñol
      </button>
      <button type="button" onClick={() => onPick({ latitude: 95, longitude: 0 })}>
        Clic fuera del mundo
      </button>
    </div>
  ),
}));

import { myAgency } from '@/features/agencies/api/agencies.api';
import { createPlan, myPlans, updatePlan } from '@/features/plans/api/plans.api';
import { reverseGeocode } from '@/shared/api/nominatim';
import type { Plan } from '@/features/plans/model/plan';
import PlanFormPage from '@/features/plans/pages/PlanFormPage';

const myAgencyMock = vi.mocked(myAgency);
const myPlansMock = vi.mocked(myPlans);
const createMock = vi.mocked(createPlan);
const updateMock = vi.mocked(updatePlan);
const reverseMock = vi.mocked(reverseGeocode);

const GUATAPE_ADDRESS = 'Parque Principal, Calle 31, Guatapé, Antioquia';
const PENOL_ADDRESS = 'Vía a El Peñol, El Peñol, Antioquia';

beforeEach(() => {
  myAgencyMock.mockResolvedValue(agency({ id: 'ag-7' }));
  createMock.mockResolvedValue('plan-1');
  updateMock.mockResolvedValue();
  reverseMock.mockImplementation(async (point) => (point.latitude === 6.218 ? PENOL_ADDRESS : GUATAPE_ADDRESS));
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const renderForm = (planId?: string) =>
  renderWithRoute(<PlanFormPage planId={planId} />, { route: planId ? `/planes/editar/${planId}` : '/planes/nuevo' });

async function renderEdit(partial: Partial<Plan>) {
  myPlansMock.mockResolvedValue([{ ...plan('Guatapé', []), id: 'p-1', agency_id: 'ag-7', ...partial }]);
  const r = renderForm('p-1');
  await screen.findByText('Editar plan');
  return r;
}

function fillBasics(container: HTMLElement) {
  const required = [...container.querySelectorAll('input[required]')] as HTMLInputElement[];
  fireEvent.input(required[0], { target: { value: 'Guatapé' } });
  fireEvent.input(required[1], { target: { value: 'Guatapé' } });
  fireEvent.input(required[2], { target: { value: '150000' } });
}

const section = () => screen.getByRole('region', { name: 'Encuentro, cancelación y fotos' });
const meetingPoint = () => screen.getByLabelText('Punto de encuentro') as HTMLInputElement;
const saveButton = () => screen.getByRole('button', { name: 'Guardar' }) as HTMLButtonElement;

async function openMap(name: RegExp = /^(Ubicar|Cambiar) en el mapa$/) {
  await act(async () => {
    fireEvent.click(within(section()).getByRole('button', { name }));
  });
  return screen.findByTestId('fake-map');
}

async function clickMap(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
}

describe('Encuentro · hora de salida', () => {
  const departure = () => screen.getByLabelText('Hora de salida *') as HTMLInputElement;

  it('la etiqueta es «Hora de salida *» y «Hora de Colombia» va como ayuda bajo el campo', () => {
    renderForm();
    const input = departure();
    expect(input.type).toBe('text'); // el campo propio, no el selector nativo
    expect(input.className).toContain('figure');
    expect(within(section()).getByRole('button', { name: 'Elegir hora' })).toBeTruthy();
    const help = document.getElementById(input.getAttribute('aria-describedby')!.split(' ')[0])!;
    expect(text(help)).toBe('Hora de Colombia');
    expect(text(section())).not.toContain('(hora de Colombia)');
  });

  it('se elige con la lista del panel (hora y minutos) y se guarda', async () => {
    const { container } = renderForm();
    fillBasics(container);
    fireEvent.click(within(section()).getByRole('button', { name: 'Elegir hora' }));
    fireEvent.click(within(screen.getByRole('listbox', { name: 'Hora' })).getByRole('option', { name: '07' }));
    fireEvent.click(within(screen.getByRole('listbox', { name: 'Minutos' })).getByRole('option', { name: '45' }));
    expect(departure().value).toBe('07:45');
    expect(document.activeElement).toBe(departure());
    await act(async () => {
      fireEvent.submit(container.querySelector('form')!);
    });
    await vi.waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][1]).toMatchObject({ departureTime: '07:45' });
  });

  it('una hora mal escrita avisa junto al campo y no deja guardar; el resumen lleva al campo', async () => {
    const { container } = renderForm();
    fillBasics(container);
    await act(async () => departure().focus());
    fireEvent.change(departure(), { target: { value: '25:99' } });
    await act(async () => meetingPoint().focus());
    expect(text(section())).toContain('Escribe una hora válida (HH:MM).');
    expect(departure().getAttribute('aria-invalid')).toBe('true');

    await act(async () => {
      fireEvent.submit(container.querySelector('form')!);
    });
    const group = await vi.waitFor(() => screen.getByRole('group', { name: 'Revisa estos puntos para poder guardar' }));
    const item = within(group).getByRole('button', { name: 'Indica la hora de salida en formato HH:MM (hora de Colombia).' });
    expect(createMock).not.toHaveBeenCalled();
    fireEvent.click(item);
    expect(document.activeElement).toBe(departure());
  });
});

describe('Encuentro · el mapa se carga solo al pedirlo', () => {
  const sources = import.meta.glob('/src/features/plans/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<
    string,
    string
  >;

  it('Leaflet solo lo importa el componente del mapa, y ese componente se importa de forma diferida', () => {
    const importers = Object.keys(sources).filter((path) => /from 'leaflet'/.test(sources[path]));
    expect(importers).toEqual(['/src/features/plans/components/plan-form/MeetingPointMap.tsx']);
    const staticImports = Object.keys(sources).filter((path) => /import [^;]*from '\.\/MeetingPointMap'/.test(sources[path]));
    expect(staticImports).toEqual([]);
    expect(Object.values(sources).some((s) => s.includes("import('./MeetingPointMap')"))).toBe(true);
  });

  it('el formulario abre sin mapa; «Ubicar en el mapa» lo muestra con la atribución de OpenStreetMap', async () => {
    renderForm();
    expect(screen.queryByTestId('fake-map')).toBeNull();
    expect(text(section())).toContain('Sin ubicación en el mapa.');
    await openMap(/^Ubicar en el mapa$/);
    const credit = within(section()).getByRole('link', { name: 'OpenStreetMap contributors' });
    expect(credit.getAttribute('href')).toBe('https://www.openstreetmap.org/copyright');
    expect(text(credit.parentElement)).toContain('© OpenStreetMap contributors');
    await act(async () => {
      fireEvent.click(within(section()).getByRole('button', { name: 'Cerrar el mapa' }));
    });
    expect(screen.queryByTestId('fake-map')).toBeNull();
  });

  it('sin pin el mapa arranca sin coordenadas; con pin guardado, en el pin', async () => {
    await renderEdit({ punto_encuentro_lat: 6.233841, punto_encuentro_lng: -75.159812 });
    expect(text(section())).toContain('Ubicación en el mapa: 6.23384, -75.15981');
    const map = await openMap(/^Cambiar en el mapa$/);
    expect(map.getAttribute('data-coordinates')).toBe('6.233841,-75.159812');
  });
});

describe('Encuentro · marcar el punto', () => {
  it('un clic marca el punto, pide la dirección una vez y la escribe si el campo está vacío', async () => {
    renderForm();
    await openMap();
    await clickMap('Clic en Guatapé');
    expect(reverseMock).toHaveBeenCalledTimes(1);
    expect(reverseMock.mock.calls[0][0]).toEqual({ latitude: 6.233841, longitude: -75.159812 });
    await vi.waitFor(() => expect(meetingPoint().value).toBe(GUATAPE_ADDRESS));
    expect(text(section())).toContain('Ubicación en el mapa: 6.23384, -75.15981');
    expect(text(section())).toContain('Revisa la dirección');
  });

  it('si la dirección la puso el mapa, un punto nuevo la actualiza; si la agencia la cambió, ya no', async () => {
    renderForm();
    await openMap();
    await clickMap('Clic en Guatapé');
    await vi.waitFor(() => expect(meetingPoint().value).toBe(GUATAPE_ADDRESS));
    await clickMap('Clic en El Peñol');
    await vi.waitFor(() => expect(meetingPoint().value).toBe(PENOL_ADDRESS));

    fireEvent.change(meetingPoint(), { target: { value: `${PENOL_ADDRESS} (frente a la iglesia)` } });
    await clickMap('Clic en Guatapé');
    await vi.waitFor(() => expect(text(section())).toContain(`El mapa encontró: ${GUATAPE_ADDRESS}`));
    expect(meetingPoint().value).toBe(`${PENOL_ADDRESS} (frente a la iglesia)`);
  });

  it('nunca pisa lo que escribió la agencia: la sugiere y se puede usar con un botón', async () => {
    renderForm();
    fireEvent.change(meetingPoint(), { target: { value: 'Frente a la iglesia' } });
    await openMap();
    await clickMap('Clic en Guatapé');
    await vi.waitFor(() => expect(text(section())).toContain(`El mapa encontró: ${GUATAPE_ADDRESS}`));
    expect(meetingPoint().value).toBe('Frente a la iglesia');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Usar esta dirección' }));
    });
    expect(meetingPoint().value).toBe(GUATAPE_ADDRESS);
    expect(screen.queryByRole('button', { name: 'Usar esta dirección' })).toBeNull();
  });

  it('si Nominatim falla, lo dice sin bloquear: el punto queda marcado y el plan se guarda', async () => {
    reverseMock.mockRejectedValue(new Error('Nominatim respondió 429'));
    const { container } = renderForm();
    fillBasics(container);
    await openMap();
    await clickMap('Clic en Guatapé');
    await vi.waitFor(() => expect(text(section())).toContain('No pudimos obtener la dirección. Escríbela a mano.'));
    expect(meetingPoint().value).toBe('');
    expect(saveButton().disabled).toBe(false);
    await act(async () => {
      fireEvent.submit(container.querySelector('form')!);
    });
    await vi.waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][1].meetingPointCoordinates).toEqual({ latitude: 6.233841, longitude: -75.159812 });
  });

  it('un punto sin dirección (null) también pide escribirla a mano', async () => {
    reverseMock.mockResolvedValue(null);
    renderForm();
    await openMap();
    await clickMap('Clic en Guatapé');
    await vi.waitFor(() => expect(text(section())).toContain('No pudimos obtener la dirección. Escríbela a mano.'));
  });

  it('la respuesta de un punto anterior no pisa la del último (se cancela)', async () => {
    let resolveFirst!: (address: string) => void;
    const signals: (AbortSignal | undefined)[] = [];
    reverseMock.mockImplementationOnce((_point, options) => {
      signals.push(options?.signal);
      return new Promise((resolve) => (resolveFirst = resolve));
    });
    reverseMock.mockImplementationOnce(async (_point, options) => {
      signals.push(options?.signal);
      return PENOL_ADDRESS;
    });
    renderForm();
    await openMap();
    await clickMap('Clic en Guatapé');
    await clickMap('Clic en El Peñol');
    await vi.waitFor(() => expect(meetingPoint().value).toBe(PENOL_ADDRESS));
    expect(signals[0]?.aborted).toBe(true);
    await act(async () => resolveFirst(GUATAPE_ADDRESS));
    expect(meetingPoint().value).toBe(PENOL_ADDRESS);
  });

  it('«Quitar ubicación» borra las dos coordenadas y se guarda sin pin', async () => {
    const { container } = await renderEdit({ punto_encuentro: 'Parque', punto_encuentro_lat: 6.233841, punto_encuentro_lng: -75.159812 });
    await act(async () => {
      fireEvent.click(within(section()).getByRole('button', { name: 'Quitar ubicación' }));
    });
    expect(text(section())).toContain('Sin ubicación en el mapa.');
    expect(meetingPoint().value).toBe('Parque'); // la dirección escrita se queda
    await act(async () => {
      fireEvent.submit(container.querySelector('form')!);
    });
    await vi.waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock.mock.calls[0][0]).toMatchObject({ meetingPoint: 'Parque', meetingPointCoordinates: null });
  });

  it('un pin fuera de rango no se manda a la base: el resumen pide volver a marcarlo', async () => {
    const { container } = renderForm();
    fillBasics(container);
    await openMap();
    await clickMap('Clic fuera del mundo');
    await act(async () => {
      fireEvent.submit(container.querySelector('form')!);
    });
    const group = await screen.findByRole('group', { name: 'Revisa estos puntos para poder guardar' });
    const item = within(group).getByRole('button', { name: 'La ubicación del mapa no es válida. Vuelve a marcarla.' });
    expect(createMock).not.toHaveBeenCalled();
    fireEvent.click(item);
    expect(document.activeElement).toBe(within(section()).getByRole('button', { name: 'Cerrar el mapa' }));
  });
});
