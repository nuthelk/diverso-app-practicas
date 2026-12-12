import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ ready: true, userId: null, email: null }));

import { auth, signUp } from '@/features/auth/model/auth';
import SignUpPage from '@/features/auth/pages/SignUpPage';

afterEach(() => {
  cleanup();
  auth.set({ userId: null });
  vi.resetAllMocks();
});

// La página vive en /registro; `route()` dice a dónde navegó.
const renderPage = () => renderWithRoute(<SignUpPage />, { route: '/registro' });
const nameInput = () => screen.getByLabelText('Tu nombre') as HTMLInputElement;
const emailInput = () => screen.getByLabelText('Correo de la agencia') as HTMLInputElement;
const passwordInput = () => screen.getByLabelText('Contraseña') as HTMLInputElement;
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));

async function fill(password = 'secreta1') {
  await fireEvent.input(nameInput(), { target: { value: '  Ana Gómez ' } });
  await fireEvent.input(emailInput(), { target: { value: '  ana@agencia.co ' } });
  await fireEvent.input(passwordInput(), { target: { value: password } });
}

describe('Registro: pantalla', () => {
  it('el panel de marca cuenta cómo empieza a vender una agencia en tres pasos', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 2, name: 'Así empiezas a vender' })).toBeTruthy();
    const steps = screen.getByRole('list', { name: 'Pasos para empezar a vender' });
    expect(within(steps).getAllByRole('listitem').map((step) => text(step))).toEqual([
      '1Registra tus datosNombre, RNT y matrícula mercantil de tu agencia.',
      '2VerificamosRevisamos tu RNT y te avisamos por correo.',
      '3Publica y vendeCrea planes con fechas y cupos, y recibe pagos.',
    ]);
  });

  it('la contraseña se puede mostrar y volver a ocultar', async () => {
    renderPage();
    const reveal = screen.getByRole('button', { name: 'Mostrar contraseña' });
    expect(reveal.getAttribute('aria-pressed')).toBe('false');
    await fireEvent.click(reveal);
    expect(passwordInput().type).toBe('text');
    expect(reveal.getAttribute('aria-pressed')).toBe('true');
    await fireEvent.click(reveal);
    expect(passwordInput().type).toBe('password');
  });
});

describe('Registro', () => {
  it('los campos tienen etiqueta, un solo h1 y el botón de crear la cuenta', () => {
    renderPage();
    expect(nameInput().type).toBe('text');
    expect(emailInput().type).toBe('email');
    expect(passwordInput().type).toBe('password');
    expect(passwordInput().getAttribute('aria-describedby')).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeTruthy();
  });

  it('crea la cuenta con el nombre y el correo recortados, y va al Starter si entra de inmediato', async () => {
    vi.mocked(signUp).mockResolvedValue('signed-in');
    const { route } = renderPage();
    await fill();
    await submit();
    await vi.waitFor(() => expect(route()).toBe('/starter'));
    expect(signUp).toHaveBeenCalledWith('Ana Gómez', 'ana@agencia.co', 'secreta1');
  });

  it('con una contraseña de menos de 6 caracteres lo dice, marca el campo y no llama al api', async () => {
    const { route } = renderPage();
    await fill('12345');
    await submit();
    const alert = await screen.findByRole('alert');
    expect(text(alert)).toContain('La contraseña debe tener al menos 6 caracteres.');
    expect(passwordInput().getAttribute('aria-invalid')).toBe('true');
    expect(signUp).not.toHaveBeenCalled();
    expect(route()).toBe('/registro');
  });

  it('sin nombre o sin correo tampoco llama al api', async () => {
    renderPage();
    await submit();
    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(2);
    expect(nameInput().getAttribute('aria-invalid')).toBe('true');
    expect(emailInput().getAttribute('aria-invalid')).toBe('true');
    expect(signUp).not.toHaveBeenCalled();
  });

  it('si Supabase pide confirmar el correo, avisa que lo revise y no navega', async () => {
    vi.mocked(signUp).mockResolvedValue('confirm-email');
    const { route, container } = renderPage();
    await fill();
    await submit();
    const status = await screen.findByRole('status');
    expect(text(status)).toContain('Revisa tu correo');
    expect(text(status)).toContain('ana@agencia.co');
    expect(route()).toBe('/registro');
    expect(screen.getByRole('link', { name: 'Volver a iniciar sesión' }).getAttribute('href')).toBe('#/login');
    expect(screen.queryByRole('button', { name: 'Crear cuenta' })).toBeNull();
  });

  it('si el correo ya existe lo dice y ofrece iniciar sesión', async () => {
    vi.mocked(signUp).mockResolvedValue('email-taken');
    const { route } = renderPage();
    await fill();
    await submit();
    const alert = await screen.findByRole('alert');
    expect(text(alert)).toContain('Ese correo ya tiene una cuenta');
    expect(screen.getAllByRole('link', { name: 'Inicia sesión' })[0]?.getAttribute('href')).toBe('#/login');
    expect(route()).toBe('/registro');
  });

  it('con cualquier otro error muestra un mensaje general, sin texto técnico', async () => {
    vi.mocked(signUp).mockRejectedValue(new Error('AuthRetryableFetchError: boom'));
    const { route, container } = renderPage();
    await fill();
    await submit();
    const alert = await screen.findByRole('alert');
    expect(text(alert)).toContain('No pudimos crear tu cuenta');
    expect(text(container)).not.toContain('boom');
    expect(route()).toBe('/registro');
  });

  it('mientras envía, el botón queda deshabilitado', async () => {
    vi.mocked(signUp).mockReturnValue(new Promise(() => {}));
    renderPage();
    await fill();
    await submit();
    const button = (await screen.findByRole('button', { name: 'Creando cuenta…' })) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it('enlaza de vuelta al login', () => {
    renderPage();
    expect(screen.getByRole('link', { name: 'Entra aquí' }).getAttribute('href')).toBe('#/login');
  });

  it('con una sesión abierta va al Starter, como el login', async () => {
    const { route } = renderPage();
    await act(async () => auth.set({ userId: 'u-1' }));
    await vi.waitFor(() => expect(route()).toBe('/starter'));
  });
});
