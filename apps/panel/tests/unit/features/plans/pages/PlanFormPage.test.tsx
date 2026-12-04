import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { agency, plan, text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/agencies/api/agencies.api', () => ({
  myAgency: vi.fn(),
}));
vi.mock('@/features/plans/api/plans.api', () => ({
  myPlans: vi.fn(),
  createPlan: vi.fn(),
  updatePlan: vi.fn(),
}));

import { updatePlan, createPlan, myPlans } from '@/features/plans/api/plans.api';
import { myAgency } from '@/features/agencies/api/agencies.api';
import PlanFormPage from '@/features/plans/pages/PlanFormPage';

const myAgencyMock = vi.mocked(myAgency);
const myPlansMock = vi.mocked(myPlans);
const createMock = vi.mocked(createPlan);
const updateMock = vi.mocked(updatePlan);

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

/**
 * Dibuja el formulario (nuevo o, con `planId`, el de editar) dentro de un router en memoria, en su ruta real.
 * Reemplaza a `render(PlanFormPage, { planId })` con `goto` simulado: `ruta()` dice a dónde navegó.
 */
const renderForm = (planId?: string) =>
  renderWithRoute(<PlanFormPage planId={planId} />, { route: planId ? `/planes/editar/${planId}` : '/planes/nuevo' });

const FREE_HOURS = /^Cancelación gratuita hasta/;
const PARTIAL_HOURS = /^Reembolso parcial hasta/;
const PARTIAL_PERCENT = /^Porcentaje de reembolso parcial/;

/** El texto de la política que verá el viajero (va en su recuadro, junto a los campos). */
const travelerText = () => text(screen.getByTestId('policy-text'));
const essentials = () => screen.getByRole('region', { name: 'Lo esencial' });
const departure = () => screen.getByLabelText('Hora de salida *') as HTMLInputElement;

async function fillBasics(container: HTMLElement) {
  const required = [...container.querySelectorAll('input[required]')] as HTMLInputElement[];
  // orden del formulario: título, destino, precio, duración, hora de salida, horas gratuitas
  await fireEvent.input(required[0], { target: { value: 'Guatapé' } });
  await fireEvent.input(required[1], { target: { value: 'Guatapé' } });
  await fireEvent.input(required[2], { target: { value: '150000' } });
}

describe('PlanForm · política de cancelación', () => {
  it('un plan nuevo arranca con 48 h gratis, sin tramo parcial y salida 06:00', async () => {
    renderForm();
    expect((screen.getByLabelText(FREE_HOURS) as HTMLInputElement).value).toBe('48');
    expect((screen.getByLabelText(PARTIAL_HOURS) as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText(PARTIAL_PERCENT) as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText(/^Hora de salida/) as HTMLInputElement).value).toBe('06:00');
    expect(travelerText()).toBe('Cancelación gratuita hasta 48 horas antes. Menos de 48 horas: sin reembolso.');
    const preview = screen.getByRole('group', { name: 'Lo que verá el viajero' });
    expect(preview.contains(screen.getByTestId('policy-text'))).toBe(true);
    expect(screen.getByRole('region', { name: 'Cancelación y reembolsos' }).contains(preview)).toBe(true);
    expect(screen.queryByLabelText('Política de cancelación', { selector: 'textarea' })).toBeNull(); // ya no se escribe a mano
  });

  it('el texto se regenera al cambiar los números', async () => {
    renderForm();
    await fireEvent.input(screen.getByLabelText(PARTIAL_HOURS), { target: { value: '24' } });
    await fireEvent.input(screen.getByLabelText(PARTIAL_PERCENT), { target: { value: '50' } });
    expect(travelerText()).toBe(
      'Cancelación gratuita hasta 48 horas antes. Entre 48 y 24 horas: reembolso del 50 %. Menos de 24 horas: sin reembolso.',
    );
    await fireEvent.input(screen.getByLabelText(FREE_HOURS), { target: { value: '72' } });
    expect(travelerText()).toContain('Cancelación gratuita hasta 72 horas antes. Entre 72 y 24 horas');
  });

  it('con una política incompleta el texto pide completarla', async () => {
    renderForm();
    await fireEvent.input(screen.getByLabelText(PARTIAL_HOURS), { target: { value: '24' } });
    expect(travelerText()).toContain('Completa la política de cancelación');
  });

  it('no guarda si la ventana parcial no es menor que la gratuita', async () => {
    myAgencyMock.mockResolvedValue(agency());
    const { container } = renderForm();
    await fireEvent.input(screen.getByLabelText(PARTIAL_HOURS), { target: { value: '48' } });
    await fireEvent.input(screen.getByLabelText(PARTIAL_PERCENT), { target: { value: '50' } });
    await fireEvent.submit(container.querySelector('form')!);
    await vi.waitFor(() => expect(text(container)).toContain('La ventana parcial debe ser menor que la de cancelación gratuita.'));
    expect(createMock).not.toHaveBeenCalled();
  });

  it('no guarda con un porcentaje fuera de 1–99 ni con la ventana gratuita en 0', async () => {
    const { container } = renderForm();
    await fireEvent.input(screen.getByLabelText(PARTIAL_HOURS), { target: { value: '24' } });
    await fireEvent.input(screen.getByLabelText(PARTIAL_PERCENT), { target: { value: '100' } });
    await fireEvent.submit(container.querySelector('form')!);
    await vi.waitFor(() => expect(text(container)).toContain('entre 1 y 99'));
    expect(createMock).not.toHaveBeenCalled();

    await fireEvent.input(screen.getByLabelText(FREE_HOURS), { target: { value: '0' } });
    await fireEvent.submit(container.querySelector('form')!);
    await vi.waitFor(() => expect(text(container)).toContain('mayor a 0'));
    expect(createMock).not.toHaveBeenCalled();
  });

  it('no guarda con notas que son una regla de reembolso y muestra el motivo junto al campo', async () => {
    myAgencyMock.mockResolvedValue(agency({ id: 'ag-7' }));
    createMock.mockResolvedValue('plan-1');
    const { container } = renderForm();
    await fillBasics(container);
    const notesInput = screen.getByLabelText(/^Notas de la política \(opcional\)/) as HTMLTextAreaElement;
    await fireEvent.input(notesInput, { target: { value: 'Reembolso del 100 % hasta 1 hora antes.' } });
    expect(notesInput.getAttribute('aria-invalid')).not.toBe('true'); // el error aparece al intentar guardar, como los demás
    await fireEvent.submit(container.querySelector('form')!);

    const message = 'Las notas no pueden contener reglas de reembolso; usa los campos de horas y porcentaje.';
    await vi.waitFor(() => expect(text(container)).toContain(message));
    expect(screen.getAllByRole('alert').map((a) => text(a))).toContain(message);
    expect(notesInput.getAttribute('aria-invalid')).toBe('true');
    expect(travelerText()).toContain('Completa la política de cancelación');
    expect(createMock).not.toHaveBeenCalled();

    // Quitar la regla de las notas desbloquea el guardado
    await fireEvent.input(notesInput, { target: { value: 'Avisar restricciones alimentarias.' } });
    expect(notesInput.getAttribute('aria-invalid')).not.toBe('true');
    await fireEvent.submit(container.querySelector('form')!);
    await vi.waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][1]).toMatchObject({ policyNotes: 'Avisar restricciones alimentarias.' });
  });

  it('guarda los números y el texto juntos (el texto sale de los números)', async () => {
    myAgencyMock.mockResolvedValue(agency({ id: 'ag-7' }));
    createMock.mockResolvedValue('plan-1');
    const { container, route } = renderForm();
    await fillBasics(container);
    await fireEvent.input(screen.getByLabelText(FREE_HOURS), { target: { value: '72' } });
    await fireEvent.input(screen.getByLabelText(PARTIAL_HOURS), { target: { value: '24' } });
    await fireEvent.input(screen.getByLabelText(PARTIAL_PERCENT), { target: { value: '40' } });
    await fireEvent.input(screen.getByLabelText(/^Hora de salida/), { target: { value: '07:30' } });
    await fireEvent.submit(container.querySelector('form')!);

    await vi.waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    const [agencyId, draft] = createMock.mock.calls[0];
    expect(agencyId).toBe('ag-7');
    expect(draft).toMatchObject({
      freeCancellationHours: 72,
      partialRefundHours: 24,
      partialRefundPercent: 40,
      departureTime: '07:30',
    });
    await vi.waitFor(() => expect(route()).toBe('/planes')); // antes: expect(goto).toHaveBeenCalledWith('#/planes')
  });

  it('un plan existente carga sus valores actuales y no los pisa si no se tocan', async () => {
    myAgencyMock.mockResolvedValue(agency());
    myPlansMock.mockResolvedValue([
      {
        ...plan('Guatapé', []),
        id: 'p-1',
        politica_cancelacion: 'Cancelación gratuita hasta 72 horas antes. Entre 72 y 24 horas: reembolso del 40 %. Menos de 24 horas: sin reembolso.',
        horas_cancelacion_gratuita: 72,
        horas_reembolso_parcial: 24,
        porcentaje_reembolso_parcial: 40,
        hora_salida: '07:30:00',
      },
    ]);
    updateMock.mockResolvedValue();
    const { container } = renderForm('p-1');
    await screen.findByText('Editar plan');
    expect((screen.getByLabelText(FREE_HOURS) as HTMLInputElement).value).toBe('72');
    expect((screen.getByLabelText(PARTIAL_HOURS) as HTMLInputElement).value).toBe('24');
    expect((screen.getByLabelText(PARTIAL_PERCENT) as HTMLInputElement).value).toBe('40');
    expect((screen.getByLabelText(/^Hora de salida/) as HTMLInputElement).value).toBe('07:30');
    expect(travelerText()).toContain('Entre 72 y 24 horas: reembolso del 40 %');

    await fireEvent.submit(container.querySelector('form')!);
    await vi.waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock.mock.calls[0][0]).toMatchObject({
      id: 'p-1',
      freeCancellationHours: 72,
      partialRefundHours: 24,
      partialRefundPercent: 40,
      departureTime: '07:30',
    });
  });

  it('las notas de la política se escriben aparte y aparecen en la vista previa del viajero', async () => {
    renderForm();
    const notesInput = screen.getByLabelText(/^Notas de la política \(opcional\)/) as HTMLTextAreaElement;
    expect(notesInput.value).toBe('');
    await fireEvent.input(notesInput, { target: { value: 'Avisar restricciones alimentarias.' } });
    expect(travelerText()).toBe(
      'Cancelación gratuita hasta 48 horas antes. Menos de 48 horas: sin reembolso. Avisar restricciones alimentarias.',
    );
    await fireEvent.input(notesInput, { target: { value: '' } });
    expect(travelerText()).toBe('Cancelación gratuita hasta 48 horas antes. Menos de 48 horas: sin reembolso.');
  });

  it('un plan existente carga sus notas y las guarda sin perderlas', async () => {
    myAgencyMock.mockResolvedValue(agency());
    myPlansMock.mockResolvedValue([
      {
        ...plan('Street food', []),
        id: 'p-3',
        horas_cancelacion_gratuita: 24,
        politica_notas: 'Avisar restricciones alimentarias.',
        politica_cancelacion: 'Cancelación gratuita hasta 24 horas antes. Menos de 24 horas: sin reembolso. Avisar restricciones alimentarias.',
      },
    ]);
    updateMock.mockResolvedValue();
    const { container } = renderForm('p-3');
    await screen.findByText('Editar plan');
    expect((screen.getByLabelText(/^Notas de la política/) as HTMLTextAreaElement).value).toBe('Avisar restricciones alimentarias.');
    expect(travelerText()).toContain('Menos de 24 horas: sin reembolso. Avisar restricciones alimentarias.');
    await fireEvent.submit(container.querySelector('form')!);
    await vi.waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock.mock.calls[0][0]).toMatchObject({ policyNotes: 'Avisar restricciones alimentarias.' });
  });

  it('un plan sin tramo parcial puede quitarlo vaciando los dos campos', async () => {
    myAgencyMock.mockResolvedValue(agency());
    myPlansMock.mockResolvedValue([
      { ...plan('Guatapé', []), id: 'p-2', horas_reembolso_parcial: 24, porcentaje_reembolso_parcial: 50 },
    ]);
    updateMock.mockResolvedValue();
    const { container } = renderForm('p-2');
    await screen.findByText('Editar plan');
    await fireEvent.input(screen.getByLabelText(PARTIAL_HOURS), { target: { value: '' } });
    await fireEvent.input(screen.getByLabelText(PARTIAL_PERCENT), { target: { value: '' } });
    expect(travelerText()).toContain('Menos de 48 horas: sin reembolso.');
    await fireEvent.submit(container.querySelector('form')!);
    await vi.waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    const d = updateMock.mock.calls[0][0];
    expect(d.partialRefundHours ?? null).toBeNull();
    expect(d.partialRefundPercent ?? null).toBeNull();
  });
});

describe('Lo esencial · hora de salida', () => {
  it('está en «Lo esencial» junto al precio y la duración, con «Hora de Colombia.» como ayuda bajo el campo', () => {
    renderForm();
    const input = departure();
    expect(essentials().contains(input)).toBe(true);
    expect(input.type).toBe('text'); // el campo propio, no el selector nativo
    expect(input.className).toContain('figure');
    expect(within(essentials()).getByRole('button', { name: 'Elegir hora' })).toBeTruthy();
    const help = document.getElementById(input.getAttribute('aria-describedby')!.split(' ')[0])!;
    expect(text(help)).toBe('Hora de Colombia.');
    expect(screen.queryByRole('region', { name: 'Punto de encuentro' })!.contains(input)).toBe(false);
  });

  it('se elige con la lista del panel (hora y minutos) y se guarda', async () => {
    myAgencyMock.mockResolvedValue(agency({ id: 'ag-7' }));
    createMock.mockResolvedValue('plan-1');
    const { container } = renderForm();
    await fillBasics(container);
    fireEvent.click(within(essentials()).getByRole('button', { name: 'Elegir hora' }));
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

  it('una hora mal escrita avisa junto al campo y no deja guardar; el resumen la lista después del precio y lleva al campo', async () => {
    const { container } = renderForm();
    await act(async () => departure().focus());
    fireEvent.change(departure(), { target: { value: '25:99' } });
    await act(async () => screen.getByLabelText(/^Precio final/).focus());
    expect(text(essentials())).toContain('Escribe una hora válida (HH:MM).');
    expect(departure().getAttribute('aria-invalid')).toBe('true');
    fireEvent.input(screen.getByLabelText(PARTIAL_HOURS), { target: { value: '48' } });
    fireEvent.input(screen.getByLabelText(PARTIAL_PERCENT), { target: { value: '50' } });

    await act(async () => {
      fireEvent.submit(container.querySelector('form')!);
    });
    const group = await vi.waitFor(() => screen.getByRole('group', { name: 'Revisa estos puntos para poder guardar' }));
    expect(within(group).getAllByRole('button').map((b) => text(b))).toEqual([
      'El precio debe ser mayor a 0.',
      'Indica la hora de salida en formato HH:MM (hora de Colombia).',
      'La ventana parcial debe ser menor que la de cancelación gratuita.',
    ]);
    expect(createMock).not.toHaveBeenCalled();
    fireEvent.click(within(group).getByRole('button', { name: 'Indica la hora de salida en formato HH:MM (hora de Colombia).' }));
    expect(document.activeElement).toBe(departure());
  });
});

describe('PlanForm · resumen de errores', () => {
  const summary = () => screen.queryByRole('group', { name: 'Revisa estos puntos para poder guardar' });

  it('antes de intentar guardar no hay resumen de errores', () => {
    renderForm();
    expect(summary()).toBeNull();
  });

  it('al fallar la validación lista cada punto, lleva el foco al resumen y no guarda', async () => {
    const { container } = renderForm();
    await fireEvent.input(screen.getByLabelText(PARTIAL_HOURS), { target: { value: '48' } });
    await fireEvent.input(screen.getByLabelText(PARTIAL_PERCENT), { target: { value: '50' } });
    await fireEvent.submit(container.querySelector('form')!);

    const group = await vi.waitFor(() => summary()!);
    expect(group).toBeTruthy();
    await vi.waitFor(() => expect(document.activeElement).toBe(group));
    const items = within(group).getAllByRole('button').map((b) => text(b));
    expect(items).toEqual([
      'El precio debe ser mayor a 0.',
      'La ventana parcial debe ser menor que la de cancelación gratuita.',
    ]);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('cada punto del resumen lleva el foco a su campo', async () => {
    const { container } = renderForm();
    await fireEvent.input(screen.getByLabelText(PARTIAL_HOURS), { target: { value: '48' } });
    await fireEvent.input(screen.getByLabelText(PARTIAL_PERCENT), { target: { value: '50' } });
    await fireEvent.submit(container.querySelector('form')!);
    const group = await vi.waitFor(() => summary()!);

    await fireEvent.click(within(group).getByRole('button', { name: 'El precio debe ser mayor a 0.' }));
    expect(document.activeElement).toBe(screen.getByLabelText(/^Precio final/));

    await fireEvent.click(within(group).getByRole('button', { name: /^La ventana parcial/ }));
    expect(document.activeElement).toBe(screen.getByLabelText(PARTIAL_HOURS));
  });

  it('el campo con error también lo muestra junto a sí, lo marca inválido y lo conecta con su mensaje', async () => {
    const { container } = renderForm();
    await fireEvent.submit(container.querySelector('form')!);
    await vi.waitFor(() => expect(summary()).toBeTruthy());
    const priceInput = screen.getByLabelText(/^Precio final/);
    expect(priceInput.getAttribute('aria-invalid')).toBe('true');
    const message = document.getElementById(priceInput.getAttribute('aria-describedby')!.split(' ').at(-1)!)!;
    expect(text(message)).toBe('El precio debe ser mayor a 0.');
    expect(message.getAttribute('role')).toBe('alert');
  });

  it('el resumen se vacía solo cuando se corrigen los puntos', async () => {
    const { container } = renderForm();
    await fireEvent.submit(container.querySelector('form')!);
    await vi.waitFor(() => expect(summary()).toBeTruthy());
    await fireEvent.input(screen.getByLabelText(/^Precio final/), { target: { value: '150000' } });
    await vi.waitFor(() => expect(summary()).toBeNull());
  });

  it('un error del servidor al guardar se ve arriba, en el resumen, y conserva lo escrito', async () => {
    myAgencyMock.mockResolvedValue(agency());
    createMock.mockRejectedValue(new Error('Failed to fetch'));
    const { container, route } = renderForm();
    await fillBasics(container);
    await fireEvent.submit(container.querySelector('form')!);
    const group = await screen.findByRole('group', { name: 'No pudimos guardar el plan' });
    expect(text(group)).toContain('No hay conexión con el servidor');
    expect(text(group)).toContain('Lo que escribiste sigue aquí');
    await vi.waitFor(() => expect(document.activeElement).toBe(group));
    expect((screen.getByLabelText(/^Precio final/) as HTMLInputElement).value).toBe('150000');
    expect(route()).toBe('/planes/nuevo'); // antes: expect(goto).not.toHaveBeenCalled()
  });
});

describe('PlanForm · lenguaje y accesibilidad de los campos', () => {
  it('el precio se explica en lenguaje llano, sin remitir al «Anexo 4»', () => {
    const { container } = renderForm();
    const t = text(container);
    expect(t).not.toContain('Anexo');
    const priceInput = screen.getByLabelText(/^Precio final/);
    const help = document.getElementById(priceInput.getAttribute('aria-describedby')!)!;
    expect(text(help)).toBe('Es el precio final: lo que ve el viajero es lo que paga, sin cargos ocultos.');
  });

  it('las categorías son chips de un grupo de radios con nombre, por su nombre y sin emojis', () => {
    renderForm();
    const group = within(essentials()).getByRole('group', { name: 'Categoría' });
    const radios = within(group).getAllByRole('radio') as HTMLInputElement[];
    expect(radios.map((r) => text(r.closest('label')))).toEqual(['Aventura', 'Naturaleza', 'Cultura', 'Gastronomía', 'Relax', 'Urbano']);
    expect(radios.every((r) => r.closest('label')!.classList.contains('chip'))).toBe(true);
    // Radios nativos con el mismo nombre: el navegador los recorre con las flechas y el grupo es una sola parada del Tab.
    expect(new Set(radios.map((r) => r.name)).size).toBe(1);
    expect(radios.filter((r) => r.checked).map((r) => r.value)).toEqual(['aventura']);
    expect(screen.queryByRole('button', { name: /^Categoría/ })).toBeNull(); // ya no es una lista desplegable
  });

  it('elegir otra categoría la marca y se guarda', async () => {
    myAgencyMock.mockResolvedValue(agency({ id: 'ag-7' }));
    createMock.mockResolvedValue('plan-1');
    const { container } = renderForm();
    await fillBasics(container);
    fireEvent.click(screen.getByRole('radio', { name: 'Cultura' }));
    expect((screen.getByRole('radio', { name: 'Cultura' }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole('radio', { name: 'Aventura' }) as HTMLInputElement).checked).toBe(false);
    await fireEvent.submit(container.querySelector('form')!);
    await vi.waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][1]).toMatchObject({ category: 'cultura' });
  });

  it('un plan existente abre con su categoría marcada', async () => {
    myAgencyMock.mockResolvedValue(agency());
    myPlansMock.mockResolvedValue([{ ...plan('Guatapé', []), id: 'p-1', categoria: 'gastronomia' }]);
    renderForm('p-1');
    await screen.findByText('Editar plan');
    expect((screen.getByRole('radio', { name: 'Gastronomía' }) as HTMLInputElement).checked).toBe(true);
  });

  it('la duración tiene cantidad y unidad con nombre accesible', () => {
    renderForm();
    expect(screen.getByLabelText('Cantidad de la duración')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Unidad de la duración/ })).toBeTruthy();
  });

  it('los pasos del itinerario tienen nombre accesible', async () => {
    renderForm();
    await fireEvent.click(screen.getByRole('button', { name: 'Agregar paso' }));
    expect(screen.getByLabelText('Hora del paso 1')).toBeTruthy();
    expect(screen.getByLabelText('Actividad del paso 1')).toBeTruthy();
  });

  it('un plan nuevo avisa que se guarda como borrador y volver dice a dónde', () => {
    renderForm();
    expect(text(document.body)).toContain('Se guarda como borrador');
    expect(screen.getByRole('link', { name: 'Volver a planes' }).getAttribute('href')).toBe('#/planes');
  });

  it('mientras carga el plan a editar muestra marcadores de carga', () => {
    myAgencyMock.mockReturnValue(new Promise(() => {}));
    renderForm('p-1');
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeTruthy();
  });

  it('si el plan a editar no se puede cargar no abre un formulario vacío que crearía otro plan', async () => {
    myAgencyMock.mockRejectedValue(new Error('Failed to fetch'));
    const { container } = renderForm('p-1');
    await screen.findByText('No pudimos abrir el plan');
    expect(text(container)).toContain('No hay conexión con el servidor');
    expect(container.querySelector('form')).toBeNull();
    expect(screen.getByRole('link', { name: 'Volver a planes' }).getAttribute('href')).toBe('#/planes');
  });

  it('si el plan a editar ya no existe lo dice en vez de abrir un formulario vacío', async () => {
    myAgencyMock.mockResolvedValue(agency());
    myPlansMock.mockResolvedValue([]);
    const { container } = renderForm('p-9');
    await screen.findByText('No pudimos abrir el plan');
    expect(text(container)).toContain('No encontramos este plan');
    expect(container.querySelector('form')).toBeNull();
  });
});
