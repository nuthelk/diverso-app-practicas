import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ userId: 'u-1', email: 'ana@agencia.co' }));
vi.mock('@/features/agencies/api/agencies.api', () => ({ registerAgency: vi.fn() }));
vi.mock('@/features/legal/api/legal.api', () => ({ recordConsent: vi.fn() }));

import { signOut } from '@/features/auth/model/auth';
import { registerAgency } from '@/features/agencies/api/agencies.api';
import { recordConsent } from '@/features/legal/api/legal.api';
import { chooseTheme } from '@/shared/lib/theme';
import OnboardingPage from '@/features/agencies/pages/OnboardingPage';

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  localStorage.clear();
  chooseTheme('light');
});

// La página vive en /onboarding; `route()` dice a dónde navegó.
const renderPage = () => renderWithRoute(<OnboardingPage />, { route: '/onboarding' });

const field = (name: string | RegExp) => screen.getByLabelText(name) as HTMLInputElement;
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Enviar a verificación' }));

async function fill(partial: Record<string, string> = {}) {
  const v = {
    name: '  Aventuras Antioquia ',
    rnt: '85421',
    registration: '02345678-9',
    phone: '3001234567',
    email: 'hola@aventuras.co',
    ...partial,
  };
  await fireEvent.input(field('Nombre de la agencia'), { target: { value: v.name } });
  await fireEvent.input(field(/^Número de RNT/), { target: { value: v.rnt } });
  await fireEvent.input(field('Matrícula mercantil'), { target: { value: v.registration } });
  await fireEvent.input(field('Teléfono'), { target: { value: v.phone } });
  await fireEvent.input(field('Correo de contacto'), { target: { value: v.email } });
}
const accept = async () => {
  await fireEvent.click(screen.getByRole('checkbox', { name: /tratamiento de mis datos/ }));
  await fireEvent.click(screen.getByRole('checkbox', { name: /Acepto los/ }));
};

describe('Onboarding: pantalla enfocada', () => {
  it('la barra propia muestra la marca, la cuenta y deja cerrar la sesión', async () => {
    const { container, route } = renderPage();
    expect(text(container)).toContain('DiversoPanel de agencias');
    expect(text(container)).toContain('ana@agencia.co');
    await fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(signOut).toHaveBeenCalled();
    await vi.waitFor(() => expect(route()).toBe('/login'));
  });

  it('la barra deja cambiar el tema', async () => {
    renderPage();
    await fireEvent.click(screen.getByRole('button', { name: 'Cambiar a modo oscuro' }));
    expect(screen.getByRole('button', { name: 'Cambiar a modo claro' })).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Cambiar a modo claro' }));
  });

  it('lista los tres pasos y marca el primero como el actual', () => {
    renderPage();
    const steps = within(screen.getByRole('list', { name: 'Pasos para vender en Diverso' })).getAllByRole('listitem');
    expect(steps.map((step) => text(step).replace(/^\d/, ''))).toEqual([
      'Registra tus datosNombre, RNT y matrícula mercantil de tu agencia.',
      'VerificamosRevisamos tu RNT y te avisamos por correo.',
      'Publica y vendeCrea planes con fechas y cupos, y recibe pagos.',
    ]);
    expect(steps.map((step) => step.getAttribute('aria-current'))).toEqual(['step', null, null]);
  });

  it('el formulario se divide en Datos legales, Contacto y Presentación, y cierra con la nota y el envío', () => {
    renderPage();
    const form = screen.getByRole('form', { name: 'Datos de la agencia' });
    expect(within(form).getAllByRole('heading', { level: 2 }).map((heading) => text(heading))).toEqual([
      'Datos legales',
      'Contacto',
      'Presentación',
    ]);
    expect(text(form)).toContain('Te avisaremos por correo cuando verifiquemos tu agencia.');
    expect(within(form).getByRole('button', { name: 'Enviar a verificación' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Registra tu agencia' })).toBeTruthy();
  });

  it('mientras envía el botón dice «Enviando…» y queda deshabilitado', async () => {
    vi.mocked(recordConsent).mockReturnValue(new Promise(() => {}));
    renderPage();
    await fill();
    await accept();
    await submit();
    const busy = (await screen.findByRole('button', { name: 'Enviando…' })) as HTMLButtonElement;
    expect(busy.disabled).toBe(true);
  });
});

describe('Onboarding', () => {
  it('cada campo tiene etiqueta; el RNT se explica en palabras y los opcionales lo dicen', () => {
    const { container } = renderPage();
    for (const n of ['Nombre de la agencia', 'Matrícula mercantil', 'Ciudad', 'Teléfono', 'Correo de contacto', /^WhatsApp/, /^Descripción/]) {
      expect(field(n)).toBeTruthy();
    }
    expect(text(container)).toContain('Registro Nacional de Turismo');
    expect(field(/^Número de RNT/).getAttribute('aria-describedby')).toBeTruthy();
    expect(field(/^WhatsApp/).labels?.[0]?.textContent).toContain('opcional');
    expect(text(container)).not.toContain('*');
  });

  it('avisa que sin agencia el resto del panel no está disponible', () => {
    const { container } = renderPage();
    expect(text(container)).toContain('Hasta que registres tu agencia');
  });

  it('el botón de enviar nunca queda deshabilitado en silencio', () => {
    renderPage();
    expect((screen.getByRole('button', { name: 'Enviar a verificación' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('enviar vacío no guarda: resume lo que falta, marca cada campo y enfoca el primero', async () => {
    renderPage();
    await submit();
    expect(registerAgency).not.toHaveBeenCalled();
    expect(recordConsent).not.toHaveBeenCalled();
    const summary = text(screen.getByText(/Para enviar falta completar/));
    for (const missing of [
      'el nombre de la agencia',
      'el número de RNT',
      'la matrícula mercantil',
      'el teléfono',
      'el correo de contacto',
      'la autorización de datos',
      'los términos y condiciones',
    ]) {
      expect(summary).toContain(missing);
    }
    expect(field('Nombre de la agencia').getAttribute('aria-invalid')).toBe('true');
    expect(field(/^Número de RNT/).getAttribute('aria-invalid')).toBe('true');
    await vi.waitFor(() => expect(document.activeElement).toBe(field('Nombre de la agencia')));
  });

  it('un RNT mal escrito se explica en el campo y deja de marcarse al corregirlo', async () => {
    renderPage();
    await fill({ rnt: 'abc' });
    await accept();
    await submit();
    expect(registerAgency).not.toHaveBeenCalled();
    expect(text(screen.getByText(/Para enviar falta completar/))).toContain('el número de RNT');
    expect(text(document.getElementById(field(/^Número de RNT/).getAttribute('aria-describedby')!.split(' ').pop()!))).toContain(
      'entre 4 y 8 dígitos',
    );
    await fireEvent.input(field(/^Número de RNT/), { target: { value: '85421' } });
    expect(field(/^Número de RNT/).getAttribute('aria-invalid')).toBeNull();
  });

  it('sin marcar las autorizaciones no guarda y las señala', async () => {
    renderPage();
    await fill();
    await submit();
    expect(registerAgency).not.toHaveBeenCalled();
    expect(screen.getByRole('checkbox', { name: /tratamiento de mis datos/ }).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('checkbox', { name: /Acepto los/ }).getAttribute('aria-invalid')).toBe('true');
  });

  it('con todo en orden registra primero las autorizaciones, luego la agencia con los datos recortados, y va al resumen', async () => {
    vi.mocked(recordConsent).mockResolvedValue(undefined);
    vi.mocked(registerAgency).mockResolvedValue(undefined);
    const { route } = renderPage();
    await fill();
    await accept();
    await submit();
    await vi.waitFor(() => expect(route()).toBe('/dashboard'));
    expect(recordConsent).toHaveBeenNthCalledWith(1, 'tratamiento_datos');
    expect(recordConsent).toHaveBeenNthCalledWith(2, 'terminos_agencia');
    expect(registerAgency).toHaveBeenCalledWith({
      name: 'Aventuras Antioquia',
      rntNumber: '85421',
      registration: '02345678-9',
      city: 'Medellín',
      phone: '3001234567',
      email: 'hola@aventuras.co',
      whatsapp: '',
      description: '',
    });
  });

  it('si el servidor falla muestra el mensaje traducido y no navega', async () => {
    vi.mocked(recordConsent).mockResolvedValue(undefined);
    vi.mocked(registerAgency).mockRejectedValue(new Error('agencies_numero_rnt_key'));
    const { route } = renderPage();
    await fill();
    await accept();
    await submit();
    const alert = await screen.findByText('Ya existe una agencia registrada con ese número de RNT.');
    expect(alert.closest('[role="alert"]')).toBeTruthy();
    expect(route()).toBe('/onboarding');
  });

  it('si la cuenta ya tiene una agencia, lo explica y ofrece ir al resumen', async () => {
    vi.mocked(recordConsent).mockResolvedValue(undefined);
    vi.mocked(registerAgency).mockRejectedValue(
      Object.assign(new Error('duplicate key value violates unique constraint "agencies_owner_user_id_key"'), { code: '23505' }),
    );
    const { route } = renderPage();
    await fill();
    await accept();
    await submit();
    const alert = await screen.findByText('Esta cuenta ya tiene una agencia registrada. Cada cuenta puede tener una sola.');
    expect(alert.closest('[role="alert"]')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ir al resumen' }).getAttribute('href')).toBe('#/dashboard');
    expect(route()).toBe('/onboarding');
  });

  it('con otro error no ofrece ir al resumen', async () => {
    vi.mocked(recordConsent).mockResolvedValue(undefined);
    vi.mocked(registerAgency).mockRejectedValue(new Error('agencies_numero_rnt_key'));
    renderPage();
    await fill();
    await accept();
    await submit();
    await screen.findByRole('alert');
    expect(screen.queryByRole('link', { name: 'Ir al resumen' })).toBeNull();
  });

  it('si la cuenta no es de agencia (RLS), dice que no puede registrar agencias', async () => {
    vi.mocked(recordConsent).mockResolvedValue(undefined);
    vi.mocked(registerAgency).mockRejectedValue(
      Object.assign(new Error('new row violates row-level security policy for table "agencies"'), { code: '42501' }),
    );
    const { route } = renderPage();
    await fill();
    await accept();
    await submit();
    expect(await screen.findByText('Esta cuenta no puede registrar agencias: solo las cuentas de agencia pueden hacerlo.')).toBeTruthy();
    expect(route()).toBe('/onboarding');
  });
});
