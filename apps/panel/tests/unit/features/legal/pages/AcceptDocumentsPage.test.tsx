import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ userId: 'u-1' }));
vi.mock('@/features/legal/api/legal.api', () => ({
  pendingConsents: vi.fn(),
  recordConsent: vi.fn(),
}));

import { signOut } from '@/features/auth/model/auth';
import { pendingConsents, recordConsent } from '@/features/legal/api/legal.api';
import AcceptDocumentsPage from '@/features/legal/pages/AcceptDocumentsPage';

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

// La página vive en /consentimiento; `route()` dice a dónde navegó (reemplaza a `expect(goto)…`).
const renderPage = () => renderWithRoute(<AcceptDocumentsPage />, { route: '/consentimiento' });

const acceptAll = async () => {
  await fireEvent.click(screen.getByRole('checkbox', { name: /tratamiento de mis datos/ }));
  await fireEvent.click(screen.getByRole('checkbox', { name: /Acepto los/ }));
};
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Aceptar y continuar' }));

describe('Aceptar documentos', () => {
  it('cada autorización enlaza su documento en una pestaña nueva y lo avisa', () => {
    renderPage();
    const policy = screen.getByRole('link', { name: /política de tratamiento de datos/ });
    const terms = screen.getByRole('link', { name: /términos y condiciones/ });
    expect(policy.getAttribute('href')).toBe('#/legal/privacidad');
    expect(terms.getAttribute('href')).toBe('#/legal/terminos-agencias');
    for (const link of [policy, terms]) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(text(link)).toContain('se abre en una pestaña nueva');
    }
  });

  it('las casillas no vienen marcadas y el botón de continuar no está deshabilitado', () => {
    renderPage();
    expect((screen.getByRole('checkbox', { name: /tratamiento de mis datos/ }) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByRole('checkbox', { name: /Acepto los/ }) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByRole('button', { name: 'Aceptar y continuar' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('continuar sin marcar no guarda y dice qué falta', async () => {
    renderPage();
    await submit();
    expect(pendingConsents).not.toHaveBeenCalled();
    expect(recordConsent).not.toHaveBeenCalled();
    expect(screen.getByRole('checkbox', { name: /tratamiento de mis datos/ }).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('checkbox', { name: /Acepto los/ }).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
  });

  it('marcadas las dos, registra cada consentimiento pendiente y vuelve al Starter', async () => {
    vi.mocked(pendingConsents).mockResolvedValue(['tratamiento_datos', 'terminos_agencia']);
    vi.mocked(recordConsent).mockResolvedValue(undefined);
    const { route } = renderPage();
    await acceptAll();
    await submit();
    await vi.waitFor(() => expect(route()).toBe('/starter'));
    expect(recordConsent).toHaveBeenCalledTimes(2);
    expect(recordConsent).toHaveBeenCalledWith('tratamiento_datos');
    expect(recordConsent).toHaveBeenCalledWith('terminos_agencia');
  });

  it('si falla el guardado muestra el mensaje y no navega', async () => {
    vi.mocked(pendingConsents).mockRejectedValue(new Error('Failed to fetch'));
    const { route } = renderPage();
    await acceptAll();
    await submit();
    expect(await screen.findByText(/No hay conexión con el servidor/)).toBeTruthy();
    expect(route()).toBe('/consentimiento');
  });

  it('Salir cierra la sesión', async () => {
    renderPage();
    await fireEvent.click(screen.getByRole('button', { name: 'Salir' }));
    expect(signOut).toHaveBeenCalled();
  });
});
