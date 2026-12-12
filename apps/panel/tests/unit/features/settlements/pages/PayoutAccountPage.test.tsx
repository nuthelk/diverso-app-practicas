import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { agency, text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/agencies/api/agencies.api', () => ({
  myAgency: vi.fn(),
}));
vi.mock('@/features/settlements/api/settlements.api', () => ({
  myPayoutAccount: vi.fn(),
  savePayoutAccount: vi.fn(),
}));

import { savePayoutAccount, myPayoutAccount } from '@/features/settlements/api/settlements.api';
import { myAgency } from '@/features/agencies/api/agencies.api';
import PayoutAccountPage from '@/features/settlements/pages/PayoutAccountPage';

// La página vive en /cuenta-dispersiones; `route()` dice a dónde navegó.
let currentRoute: () => string;
const renderPage = () => {
  const r = renderWithRoute(<PayoutAccountPage />, { route: '/cuenta-dispersiones' });
  currentRoute = r.route;
  return r;
};

const myAgencyMock = vi.mocked(myAgency);
const accountMock = vi.mocked(myPayoutAccount);
const saveMock = vi.mocked(savePayoutAccount);

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

async function fillIn() {
  await fireEvent.input(screen.getByLabelText(/^Banco/), { target: { value: 'Bancolombia' } });
  await fireEvent.input(screen.getByLabelText(/^Número de cuenta/), { target: { value: '1234 5678 9043' } });
  await fireEvent.input(screen.getByLabelText(/^Titular/), { target: { value: 'EcoAndes SAS' } });
  await fireEvent.input(screen.getByLabelText(/^Número de documento/), { target: { value: '9001234567' } });
}

describe('Cuenta para dispersiones', () => {
  it('muestra el formulario con la privacidad de la cuenta y sin repetir el aviso de «Dispersión de prueba» del marco', async () => {
    myAgencyMock.mockResolvedValue(agency());
    accountMock.mockResolvedValue(null);
    const { container } = renderPage();
    await screen.findByRole('heading', { name: 'Cuenta para dispersiones' });
    const t = text(container);
    expect(t).not.toContain('Dispersión de prueba');
    expect(t).toContain('A esta cuenta enviamos el saldo de tus ventas.');
    expect(t).toContain('solo se muestran los 4 últimos dígitos');
    expect(screen.getByRole('region', { name: 'Datos de la cuenta' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Guardar cuenta' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Cancelar' }).getAttribute('href')).toBe('#/liquidaciones');
  });

  it('explica en tres pasos cómo se paga, con la comisión de la agencia, y avisa que es modo de prueba', async () => {
    myAgencyMock.mockResolvedValue(agency({ comision_pct: 15 }));
    accountMock.mockResolvedValue(null);
    renderPage();
    await screen.findByRole('heading', { name: 'Cuenta para dispersiones' });
    const how = screen.getByRole('region', { name: 'Cómo te pagamos' });
    const steps = within(how).getAllByRole('listitem');
    expect(steps.map((step) => text(step))).toEqual([
      '1 Vendes El viajero paga con Wompi: tarjeta, PSE, Nequi, Daviplata o Bancolombia.',
      '2 Liquidamos Cada semana sumamos tus ventas pagadas y descontamos la comisión del 15 %.',
      '3 Dispersamos Enviamos el saldo a esta cuenta.',
    ]);
    expect(text(screen.getByRole('note'))).toBe('Modo de prueba: las dispersiones no mueven dinero real.');
  });
  it('una leyenda dice que todos los campos son obligatorios, en vez de un asterisco por etiqueta', async () => {
    myAgencyMock.mockResolvedValue(agency());
    accountMock.mockResolvedValue(null);
    const { container } = renderPage();
    await screen.findByRole('heading', { name: 'Cuenta para dispersiones' });
    expect(text(container)).toContain('Todos los campos son obligatorios.');
    expect(text(container)).not.toContain('*');
    for (const label of [/^Banco/, /^Número de cuenta/, /^Titular/, /^Número de documento/]) {
      expect(screen.getByLabelText(label).getAttribute('aria-required')).toBe('true');
    }
  });

  it('los dos selectores tienen nombre accesible con su etiqueta visible y el valor elegido', async () => {
    myAgencyMock.mockResolvedValue(agency());
    accountMock.mockResolvedValue(null);
    renderPage();
    await screen.findByRole('heading', { name: 'Cuenta para dispersiones' });
    expect(screen.getByRole('button', { name: 'Tipo de cuenta Ahorros' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tipo de documento NIT' })).toBeTruthy();
    expect(screen.getByText('Tipo de cuenta').tagName).toBe('SPAN');
  });

  it('cada error queda ligado a su campo (aria-invalid y aria-describedby) y se anuncia como alerta', async () => {
    myAgencyMock.mockResolvedValue(agency());
    accountMock.mockResolvedValue(null);
    renderPage();
    await screen.findByRole('heading', { name: 'Cuenta para dispersiones' });
    const bankInput = screen.getByLabelText(/^Banco/);
    expect(bankInput.getAttribute('aria-invalid')).toBeNull();

    await fireEvent.click(screen.getByRole('button', { name: 'Guardar cuenta' }));
    expect(bankInput.getAttribute('aria-invalid')).toBe('true');
    const error = document.getElementById(bankInput.getAttribute('aria-describedby')!)!;
    expect(text(error)).toContain('Indica el banco');
    expect(error.getAttribute('role')).toBe('alert');
    expect(screen.getAllByRole('alert')).toHaveLength(4);
  });

  it('con datos inválidos muestra los errores y no guarda', async () => {
    myAgencyMock.mockResolvedValue(agency());
    accountMock.mockResolvedValue(null);
    const { container } = renderPage();
    await screen.findByRole('heading', { name: 'Cuenta para dispersiones' });
    await fireEvent.input(screen.getByLabelText(/^Número de cuenta/), { target: { value: '12ab' } });
    await fireEvent.click(screen.getByRole('button', { name: 'Guardar cuenta' }));

    const t = text(container);
    expect(t).toContain('Indica el banco');
    expect(t).toContain('El número de cuenta debe tener solo dígitos');
    expect(t).toContain('Escribe el nombre del titular');
    expect(t).toContain('El documento debe tener de 4 a 20 caracteres');
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('con datos válidos guarda para la agencia y vuelve a Liquidaciones', async () => {
    myAgencyMock.mockResolvedValue(agency({ id: 'ag-9' }));
    accountMock.mockResolvedValue(null);
    saveMock.mockResolvedValue();
    renderPage();
    await screen.findByRole('heading', { name: 'Cuenta para dispersiones' });
    await fillIn();
    await fireEvent.click(screen.getByRole('button', { name: 'Guardar cuenta' }));

    await vi.waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(saveMock).toHaveBeenCalledWith('ag-9', {
      bank: 'Bancolombia',
      accountType: 'ahorros',
      accountNumber: '1234 5678 9043', // la capa de datos la normaliza
      holder: 'EcoAndes SAS',
      documentType: 'NIT',
      documentNumber: '9001234567',
    });
    await vi.waitFor(() => expect(currentRoute()).toBe('/liquidaciones'));
  });

  it('una cuenta existente se carga para editarla', async () => {
    myAgencyMock.mockResolvedValue(agency());
    accountMock.mockResolvedValue({
      bank: 'Davivienda',
      accountType: 'corriente',
      accountNumber: '5566778899',
      holder: 'Graffiti SAS',
      documentType: 'CC',
      documentNumber: '1037000111',
    });
    renderPage();
    await screen.findByRole('button', { name: 'Actualizar cuenta' });
    expect((screen.getByLabelText(/^Banco/) as HTMLInputElement).value).toBe('Davivienda');
    expect((screen.getByLabelText(/^Número de cuenta/) as HTMLInputElement).value).toBe('5566778899');
    expect((screen.getByLabelText(/^Titular/) as HTMLInputElement).value).toBe('Graffiti SAS');
  });

  it('si el servidor rechaza, muestra el mensaje y se queda en el formulario', async () => {
    myAgencyMock.mockResolvedValue(agency());
    accountMock.mockResolvedValue(null);
    saveMock.mockRejectedValue(new Error('El número de cuenta debe tener de 6 a 20 dígitos.'));
    renderPage();
    await screen.findByRole('heading', { name: 'Cuenta para dispersiones' });
    await fillIn();
    await fireEvent.click(screen.getByRole('button', { name: 'Guardar cuenta' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('El número de cuenta debe tener de 6 a 20 dígitos.')).toBeTruthy();
    expect(currentRoute()).toBe('/cuenta-dispersiones'); // no navegó
  });

  it('sin agencia lo dice y no ofrece guardar', async () => {
    myAgencyMock.mockResolvedValue(null);
    renderPage();
    expect(await screen.findByText('Aún no tienes agencia')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Guardar cuenta' })).toBeNull();
    expect(accountMock).not.toHaveBeenCalled();
  });
});
