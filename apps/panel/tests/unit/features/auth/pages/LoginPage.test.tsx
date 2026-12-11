import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ ready: true, userId: null, email: null }));

import { signIn } from '@/features/auth/model/auth';
import LoginPage from '@/features/auth/pages/LoginPage';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

// La página vive en /login; `route()` dice a dónde navegó.
const renderPage = () => renderWithRoute(<LoginPage />, { route: '/login' });
const emailInput = () => screen.getByLabelText('Correo de la agencia') as HTMLInputElement;
const passwordInput = () => screen.getByLabelText('Contraseña') as HTMLInputElement;

describe('Login: cuentas demo (S4)', () => {
  it('en desarrollo ofrece las cuentas demo y rellena correo y contraseña al elegir una', async () => {
    vi.stubEnv('DEV', true);
    renderPage();
    expect(text(document.body)).toContain('demo1234');
    await fireEvent.click(screen.getByRole('button', { name: 'Agencia verificada' }));
    expect(emailInput().value).toBe('graffiti@demo.com');
    expect(passwordInput().value).toBe('demo1234');
    expect(screen.getByRole('button', { name: 'En verificación' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Admin' })).toBeTruthy();
  });

  it('fuera de desarrollo (build publicado) no hay cuentas demo ni la contraseña en ninguna parte', () => {
    vi.stubEnv('DEV', false);
    const { container } = renderPage();
    expect(screen.queryByRole('button', { name: 'Agencia verificada' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Admin' })).toBeNull();
    expect(container.innerHTML).not.toContain('demo1234');
    expect(container.innerHTML).not.toContain('@demo.com');
    expect(emailInput().value).toBe('');
    expect(passwordInput().value).toBe('');
  });
});

describe('Login', () => {
  it('no promete una comisión fija: cada agencia tiene la suya', () => {
    vi.stubEnv('DEV', false);
    const { container } = renderPage();
    expect(text(container)).not.toContain('12%');
  });

  it('los campos tienen etiqueta, un solo h1 y el botón de entrar', () => {
    vi.stubEnv('DEV', false);
    renderPage();
    expect(emailInput().type).toBe('email');
    expect(passwordInput().type).toBe('password');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeTruthy();
  });

  it('enlaza a la creación de cuenta de la agencia', () => {
    vi.stubEnv('DEV', false);
    renderPage();
    expect(screen.getByRole('link', { name: 'Créala aquí' }).getAttribute('href')).toBe('#/registro');
  });

  it('entra con el correo recortado y va al Starter', async () => {
    vi.stubEnv('DEV', false);
    vi.mocked(signIn).mockResolvedValue(undefined);
    const { route } = renderPage();
    await fireEvent.input(emailInput(), { target: { value: '  ana@agencia.co ' } });
    await fireEvent.input(passwordInput(), { target: { value: 'secreta' } });
    await fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await vi.waitFor(() => expect(route()).toBe('/starter'));
    expect(signIn).toHaveBeenCalledWith('ana@agencia.co', 'secreta');
  });

  it('si falla, avisa con una alerta y no navega', async () => {
    vi.stubEnv('DEV', false);
    vi.mocked(signIn).mockRejectedValue(new Error('Invalid login credentials'));
    const { route } = renderPage();
    await fireEvent.input(emailInput(), { target: { value: 'ana@agencia.co' } });
    await fireEvent.input(passwordInput(), { target: { value: 'mala' } });
    await fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    const alert = await screen.findByRole('alert');
    expect(text(alert)).toContain('Correo o contraseña incorrectos');
    expect(route()).toBe('/login');
  });
});
