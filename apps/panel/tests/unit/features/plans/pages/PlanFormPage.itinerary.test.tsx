import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { agency, plan, text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/agencies/api/agencies.api', () => ({ myAgency: vi.fn() }));
vi.mock('@/features/plans/api/plans.api', () => ({ myPlans: vi.fn(), createPlan: vi.fn(), updatePlan: vi.fn() }));

import { myAgency } from '@/features/agencies/api/agencies.api';
import { createPlan, myPlans, updatePlan } from '@/features/plans/api/plans.api';
import type { Plan } from '@/features/plans/model/plan';
import PlanFormPage from '@/features/plans/pages/PlanFormPage';

const myAgencyMock = vi.mocked(myAgency);
const myPlansMock = vi.mocked(myPlans);
const createMock = vi.mocked(createPlan);
const updateMock = vi.mocked(updatePlan);

beforeEach(() => {
  myAgencyMock.mockResolvedValue(agency({ id: 'ag-7' }));
  createMock.mockResolvedValue('plan-1');
  updateMock.mockResolvedValue();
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

const itinerary = () => screen.getByRole('region', { name: 'Itinerario' });
const timeInput = (n: number) => screen.getByLabelText(`Hora del paso ${n}`) as HTMLInputElement;
const activityInput = (n: number) => screen.getByLabelText(`Actividad del paso ${n}`) as HTMLInputElement;
const dayButton = (n: number) => screen.getByRole('button', { name: new RegExp(`^Día del paso ${n} `) });
const dayHeadings = () => within(itinerary()).queryAllByRole('heading', { level: 3 }).map((h) => text(h));
const saveButton = () => screen.getByRole('button', { name: 'Guardar plan' }) as HTMLButtonElement;
const addStepButton = () => screen.getByRole('button', { name: 'Agregar paso' });
/** «Paso en el día N» (planes de varios días): su nombre accesible dice qué hace. */
const dayAddButton = (day: number) => screen.getByRole('button', { name: `Agregar paso en el día ${day}` });
const steps = () =>
  [...itinerary().querySelectorAll<HTMLInputElement>('input[data-step-control="time"]')].map((time, i) => [
    time.value,
    activityInput(i + 1).value,
  ]);
/** El reloj de la hora del paso `n` (abre la lista de horas y minutos). */
const clockButton = (n: number) => within(timeInput(n).parentElement!).getByRole('button', { name: 'Elegir hora' });
const hourList = () => screen.getByRole('listbox', { name: 'Hora' });
const minuteList = () => screen.getByRole('listbox', { name: 'Minutos' });

/** Cambia la cantidad de la duración (la unidad arranca en días). */
const setDays = (n: number) => fireEvent.input(screen.getByLabelText('Cantidad de la duración'), { target: { value: String(n) } });

/** Mueve el foco como la persona (jsdom dispara blur/focusout con el destino). */
const focus = (el: HTMLElement) => act(() => el.focus());

/** Escribe la hora de un paso estando en el campo, sin salir de él. */
function typeTime(n: number, value: string) {
  fireEvent.change(timeInput(n), { target: { value } });
}

async function chooseDay(n: number, day: number) {
  fireEvent.click(dayButton(n));
  await act(async () => {
    fireEvent.click(screen.getByRole('option', { name: `Día ${day}` }));
  });
}

/** Agrega un paso (con «Agregar paso» o con el botón de un día) y lo llena: la hora, luego la actividad. */
async function addFilledStep(time: string, activity: string, button: () => HTMLElement = addStepButton) {
  await act(async () => {
    fireEvent.click(button());
  });
  const input = document.activeElement as HTMLInputElement; // el foco queda en la hora del paso nuevo
  fireEvent.change(input, { target: { value: time } });
  const label = input.getAttribute('aria-label')!;
  const n = Number(/\d+$/.exec(label)![0]);
  await focus(activityInput(n));
  const activity$ = document.activeElement as HTMLInputElement;
  fireEvent.change(activity$, { target: { value: activity } });
}

describe('Itinerario · la hora de cada paso', () => {
  it('es el campo de hora propio (24 h, no el selector nativo) con el estilo de «Hora de salida», y el paso nuevo recibe el foco', async () => {
    renderForm();
    await act(async () => {
      fireEvent.click(addStepButton());
    });
    const input = timeInput(1);
    expect(input.type).toBe('text');
    expect(input.className).toContain('field');
    expect(input.className).toContain('figure');
    expect(clockButton(1)).toBeTruthy();
    expect(document.activeElement).toBe(input);
  });

  it('elegir la hora en la lista ordena al elegir los minutos (no al elegir la hora) y el foco vuelve a la hora del mismo paso', async () => {
    renderForm();
    await addFilledStep('09:00', 'Almuerzo');
    await act(async () => {
      fireEvent.click(addStepButton());
    });
    fireEvent.click(clockButton(2));
    await act(async () => {
      fireEvent.click(within(hourList()).getByRole('option', { name: '07' }));
    });
    expect(steps()).toEqual([
      ['09:00', 'Almuerzo'],
      ['07:00', ''],
    ]); // la lista sigue abierta: todavía no se reordena

    await act(async () => {
      fireEvent.click(within(minuteList()).getByRole('option', { name: '30' }));
    });
    expect(screen.queryByRole('dialog', { name: 'Elegir hora' })).toBeNull();
    expect(steps()).toEqual([
      ['07:30', ''],
      ['09:00', 'Almuerzo'],
    ]);
    await vi.waitFor(() => expect(document.activeElement).toBe(timeInput(1)));
  });

  it('cambiar solo los minutos en la lista también reordena (con la hora recién elegida)', async () => {
    renderForm();
    await addFilledStep('09:10', 'Café');
    await addFilledStep('09:20', 'Caminata');
    fireEvent.click(clockButton(2));
    await act(async () => {
      fireEvent.click(within(minuteList()).getByRole('option', { name: '05' }));
    });
    expect(steps()).toEqual([
      ['09:05', 'Caminata'],
      ['09:10', 'Café'],
    ]);
    await vi.waitFor(() => expect(document.activeElement).toBe(timeInput(1)));
  });

  it('una hora mal escrita avisa junto al paso, no reordena y no se guarda', async () => {
    const { container } = renderForm();
    fillBasics(container);
    await addFilledStep('07:00', 'Salida');
    await addFilledStep('09:00', 'Almuerzo');
    await focus(timeInput(2));
    typeTime(2, '2599');
    await focus(activityInput(2));
    expect(steps()).toEqual([
      ['07:00', 'Salida'],
      ['25:99', 'Almuerzo'],
    ]);
    expect(text(itinerary())).toContain('Escribe una hora válida (HH:MM).');
    expect(timeInput(2).getAttribute('aria-invalid')).toBe('true');

    await act(async () => {
      fireEvent.submit(container.querySelector('form')!);
    });
    const group = await vi.waitFor(() => screen.getByRole('group', { name: 'Revisa estos puntos para poder guardar' }));
    expect(within(group).getAllByRole('button').map((b) => text(b))).toEqual(['Elige la hora del paso 2.']);
    expect(createMock).not.toHaveBeenCalled();
    fireEvent.click(within(group).getByRole('button', { name: 'Elige la hora del paso 2.' }));
    expect(document.activeElement).toBe(timeInput(2));
  });

  it('los pasos se ordenan por hora al terminar de editarla, no mientras se escribe, y el foco sigue en el mismo paso', async () => {
    renderForm();
    await addFilledStep('09:00', 'Almuerzo');
    await act(async () => {
      fireEvent.click(addStepButton());
    });
    await focus(timeInput(2));
    typeTime(2, '07:00');
    expect(steps()).toEqual([
      ['09:00', 'Almuerzo'],
      ['07:00', ''],
    ]); // mientras está en el campo, la fila no salta

    await focus(activityInput(2)); // sale de la hora hacia la actividad del mismo paso
    expect(steps()).toEqual([
      ['07:00', ''],
      ['09:00', 'Almuerzo'],
    ]);
    await vi.waitFor(() => expect(document.activeElement).toBe(activityInput(1)));
    fireEvent.change(document.activeElement!, { target: { value: 'Salida' } });
    expect(steps()).toEqual([
      ['07:00', 'Salida'],
      ['09:00', 'Almuerzo'],
    ]);
  });

  it('si el paso editado baja en la lista, el foco baja con él', async () => {
    renderForm();
    await addFilledStep('07:00', 'Salida');
    await addFilledStep('09:00', 'Almuerzo');
    await focus(timeInput(1));
    typeTime(1, '10:00');
    await focus(activityInput(1));
    expect(steps()).toEqual([
      ['09:00', 'Almuerzo'],
      ['10:00', 'Salida'],
    ]);
    await vi.waitFor(() => expect(document.activeElement).toBe(activityInput(2)));
  });

  it('al agregar un paso también se ordenan los demás, y el nuevo va al final', async () => {
    renderForm();
    await addFilledStep('09:00', 'Almuerzo');
    await act(async () => {
      fireEvent.click(addStepButton());
    });
    typeTime(2, '07:00'); // sin salir del campo: todavía desordenado
    await act(async () => {
      fireEvent.click(addStepButton());
    });
    expect(steps()).toEqual([
      ['07:00', ''],
      ['09:00', 'Almuerzo'],
      ['', ''],
    ]);
    expect(document.activeElement).toBe(timeInput(3));
  });

  it('quitar un paso deja el foco en «Agregar paso»', async () => {
    renderForm();
    await addFilledStep('07:00', 'Salida');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Quitar paso 1' }));
    });
    expect(screen.queryByLabelText('Hora del paso 1')).toBeNull();
    await vi.waitFor(() => expect(document.activeElement).toBe(addStepButton()));
  });
});

describe('Itinerario · planes de varios días', () => {
  it('un plan de un día no muestra días; con más de uno, cada paso elige su día y se agrupan bajo «Día N»', async () => {
    renderForm();
    await addFilledStep('07:00', 'Salida');
    expect(screen.queryByRole('button', { name: /^Día del paso/ })).toBeNull();
    expect(dayHeadings()).toEqual([]);

    setDays(2);
    expect(text(dayButton(1))).toContain('Día 1');
    expect(dayHeadings()).toEqual(['Día 1', 'Día 2']); // cada día del plan tiene su grupo, aunque esté vacío
    fireEvent.click(dayButton(1));
    expect(screen.getAllByRole('option').map((o) => text(o))).toEqual(['Día 1', 'Día 2']);
  });

  it('con varios días, cada día tiene su «Paso en el día N» en vez de «Agregar paso»', () => {
    renderForm();
    expect(addStepButton()).toBeTruthy();
    setDays(3);
    expect(screen.queryByRole('button', { name: 'Agregar paso' })).toBeNull();
    for (const day of [1, 2, 3]) {
      const button = dayAddButton(day);
      expect(text(button)).toBe(`Paso en el día ${day}`);
      const group = within(itinerary()).getByRole('group', { name: `Día ${day}` });
      expect(group.contains(button)).toBe(true);
    }
  });

  it('«Paso en el día N» agrega el paso en ese día y le pasa el foco a su hora', async () => {
    renderForm();
    setDays(3);
    await addFilledStep('07:00', 'Salida', () => dayAddButton(1));
    await act(async () => {
      fireEvent.click(dayAddButton(3));
    });
    expect(dayHeadings()).toEqual(['Día 1', 'Día 2', 'Día 3']);
    expect(text(dayButton(2))).toContain('Día 3');
    const dayThree = within(itinerary()).getByRole('group', { name: 'Día 3' });
    expect(dayThree.contains(timeInput(2))).toBe(true);
    expect(document.activeElement).toBe(timeInput(2));
  });

  it('con varios días, quitar un paso deja el foco en el «Paso en el día N» de su día', async () => {
    renderForm();
    setDays(2);
    await addFilledStep('07:00', 'Salida', () => dayAddButton(2));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Quitar paso 1' }));
    });
    await vi.waitFor(() => expect(document.activeElement).toBe(dayAddButton(2)));
  });

  it('cambiar el día mueve el paso a su grupo, en orden, y el foco queda en su selector de día', async () => {
    renderForm();
    setDays(2);
    await addFilledStep('07:00', 'Salida', () => dayAddButton(1));
    await addFilledStep('08:00', 'Desayuno', () => dayAddButton(1));
    await chooseDay(1, 2);
    expect(dayHeadings()).toEqual(['Día 1', 'Día 2']);
    expect(steps()).toEqual([
      ['08:00', 'Desayuno'],
      ['07:00', 'Salida'],
    ]);
    expect(text(dayButton(2))).toContain('Día 2');
    await vi.waitFor(() => expect(document.activeElement).toBe(dayButton(2)));
  });

  it('si la duración baja, los pasos de días que ya no existen se marcan y no se puede guardar hasta moverlos', async () => {
    const { container } = renderForm();
    fillBasics(container);
    setDays(2);
    await addFilledStep('07:00', 'Salida', () => dayAddButton(1));
    await chooseDay(1, 2);
    expect(saveButton().disabled).toBe(false);

    setDays(1);
    expect(text(itinerary())).toContain('Este paso está en un día que el plan ya no tiene.');
    expect(screen.queryByRole('button', { name: 'Agregar paso en el día 2' })).toBeNull(); // a ese día ya no se agrega
    expect(saveButton().disabled).toBe(true);
    const reason = document.getElementById(saveButton().getAttribute('aria-describedby')!)!;
    expect(text(reason)).toBe('Hay pasos del itinerario en días que el plan ya no tiene.');
    fireEvent.submit(container.querySelector('form')!); // Enter en un campo tampoco guarda
    expect(createMock).not.toHaveBeenCalled();

    // El selector ofrece el día del plan y el suyo, para sacarlo de ahí
    fireEvent.click(dayButton(1));
    expect(screen.getAllByRole('option').map((o) => text(o))).toEqual(['Día 1', 'Día 2']);
    await act(async () => {
      fireEvent.click(screen.getByRole('option', { name: 'Día 1' }));
    });
    expect(text(itinerary())).not.toContain('Este paso está en un día');
    expect(saveButton().disabled).toBe(false);
  });

  it('se guarda con el día de cada paso, en orden', async () => {
    const { container } = renderForm();
    fillBasics(container);
    setDays(2);
    await addFilledStep('18:00', 'Fogata', () => dayAddButton(1));
    await addFilledStep('07:00', 'Salida', () => dayAddButton(1));
    await chooseDay(2, 2); // «Fogata» pasa al día 2
    await act(async () => {
      fireEvent.submit(container.querySelector('form')!);
    });
    await vi.waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    const draft = createMock.mock.calls[0][1];
    expect(draft.durationText).toBe('2 días');
    expect(draft.itinerary.map(({ day, time, activity }) => [day, time, activity])).toEqual([
      [1, '07:00', 'Salida'],
      [2, '18:00', 'Fogata'],
    ]);
  });
});

describe('Itinerario · datos guardados antes', () => {
  it('«Día N - HH:MM» se lee como día y hora y se agrupa', async () => {
    await renderEdit({
      duracion_texto: '2 días / 1 noche',
      itinerario: [
        { hora: 'Día 1 - 07:30', actividad: 'Salida de Medellín' },
        { hora: 'Día 2 - 06:30', actividad: 'Amanecer en la Piedra' },
        { hora: 'Día 1 - 11:00', actividad: 'Malecón y almuerzo' },
      ],
    });
    expect(dayHeadings()).toEqual(['Día 1', 'Día 2']);
    expect(steps()).toEqual([
      ['07:30', 'Salida de Medellín'],
      ['11:00', 'Malecón y almuerzo'],
      ['06:30', 'Amanecer en la Piedra'],
    ]);
    expect(saveButton().disabled).toBe(false);
  });

  it('una hora que no se entiende queda vacía, lo avisa junto al paso y bloquea el guardado hasta elegir una', async () => {
    const { container } = await renderEdit({ itinerario: [{ hora: '8', actividad: 'Desayuno' }] });
    expect(timeInput(1).value).toBe('');
    expect(timeInput(1).getAttribute('aria-invalid')).toBe('true');
    const warning = 'No pudimos leer la hora guardada («8»). Elige la hora de nuevo.';
    expect(text(itinerary())).toContain(warning);
    const describedBy = timeInput(1).getAttribute('aria-describedby')!.split(' ');
    expect(describedBy.map((id) => text(document.getElementById(id)))).toContain(warning);
    expect(saveButton().disabled).toBe(true);
    expect(text(document.getElementById(saveButton().getAttribute('aria-describedby')!))).toBe(
      'Elige de nuevo la hora de los pasos del itinerario que no pudimos leer.',
    );

    await focus(timeInput(1));
    typeTime(1, '08:00');
    expect(text(itinerary())).not.toContain('No pudimos leer');
    expect(saveButton().disabled).toBe(false);
    await act(async () => {
      fireEvent.submit(container.querySelector('form')!);
    });
    await vi.waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    const saved = updateMock.mock.calls[0][0].itinerary[0];
    expect(saved).toMatchObject({ day: 1, time: '08:00', activity: 'Desayuno' });
    expect(saved).not.toHaveProperty('unreadableTime');
  });
});

describe('Itinerario · validación al guardar', () => {
  const summary = () => screen.queryByRole('group', { name: 'Revisa estos puntos para poder guardar' });

  it('un paso sin hora o sin actividad se lista en el resumen, se marca y su punto lleva al campo', async () => {
    const { container } = renderForm();
    fillBasics(container);
    await act(async () => {
      fireEvent.click(addStepButton());
    });
    await addFilledStep('09:00', '');
    await act(async () => {
      fireEvent.submit(container.querySelector('form')!);
    });
    const group = await vi.waitFor(() => summary()!);
    expect(within(group).getAllByRole('button').map((b) => text(b))).toEqual([
      'Escribe la actividad del paso 1.',
      'Completa la hora y la actividad del paso 2.',
    ]);
    expect(createMock).not.toHaveBeenCalled();
    expect(timeInput(2).getAttribute('aria-invalid')).toBe('true');
    expect(activityInput(1).getAttribute('aria-invalid')).toBe('true');
    expect(timeInput(1).getAttribute('aria-invalid')).not.toBe('true');
    expect(within(itinerary()).getAllByRole('alert').map((a) => text(a))).toEqual([
      'Escribe la actividad del paso 1.',
      'Completa la hora y la actividad del paso 2.',
    ]);

    fireEvent.click(within(group).getByRole('button', { name: 'Completa la hora y la actividad del paso 2.' }));
    expect(document.activeElement).toBe(timeInput(2));
    fireEvent.click(within(group).getByRole('button', { name: 'Escribe la actividad del paso 1.' }));
    expect(document.activeElement).toBe(activityInput(1));
  });

  it('el resumen sigue el orden del formulario: precio, itinerario y luego la política', async () => {
    const { container } = renderForm();
    fireEvent.input(screen.getByLabelText(/^Reembolso parcial hasta/), { target: { value: '48' } });
    fireEvent.input(screen.getByLabelText(/^Porcentaje de reembolso parcial/), { target: { value: '50' } });
    await act(async () => {
      fireEvent.click(addStepButton());
    });
    await act(async () => {
      fireEvent.submit(container.querySelector('form')!);
    });
    const group = await vi.waitFor(() => summary()!);
    expect(within(group).getAllByRole('button').map((b) => text(b))).toEqual([
      'El precio debe ser mayor a 0.',
      'Completa la hora y la actividad del paso 1.',
      'La ventana parcial debe ser menor que la de cancelación gratuita.',
    ]);
  });

  it('con los pasos completos guarda en orden cronológico', async () => {
    const { container } = renderForm();
    fillBasics(container);
    await addFilledStep('11:00', 'Malecón');
    await addFilledStep('07:00', 'Salida');
    await act(async () => {
      fireEvent.submit(container.querySelector('form')!);
    });
    await vi.waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][1].itinerary.map((s) => [s.day, s.time, s.activity])).toEqual([
      [1, '07:00', 'Salida'],
      [1, '11:00', 'Malecón'],
    ]);
  });
});
