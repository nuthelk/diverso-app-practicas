import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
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

describe('Login: pantalla', () => {
  it('el panel de marca promete lo que gana la agencia y muestra una salida de ejemplo', () => {
    vi.stubEnv('DEV', false);
    renderPage();
    expect(screen.getByRole('heading', { level: 2, name: 'Vende Antioquia al viajero correcto' })).toBeTruthy();
    for (const benefit of [
      'Sello «Verificada RNT» en tus planes',
      'Cupos por fecha en tiempo real, sin sobreventa',
      'Conciliación clara de tu comisión y del saldo a dispersar',
    ]) {
      expect(screen.getByText(benefit)).toBeTruthy();
    }
    const sample = screen.getByRole('group', { name: 'Ejemplo de una salida en el panel' });
    expect(text(sample)).toContain('Ejemplo');
    expect(text(sample)).toContain('Guatapé y Piedra del Peñol');
    expect(text(sample)).toContain('9 de 12 cupos');
    expect(within(sample).getByRole('meter', { name: '9 de 12 cupos vendidos' }).getAttribute('aria-valuenow')).toBe('9');
  });

  it('la contraseña se puede mostrar y volver a ocultar', async () => {
    vi.stubEnv('DEV', false);
    renderPage();
    const reveal = screen.getByRole('button', { name: 'Mostrar contraseña' });
    await fireEvent.click(reveal);
    expect(passwordInput().type).toBe('text');
    expect(reveal.getAttribute('aria-pressed')).toBe('true');
    await fireEvent.click(reveal);
    expect(passwordInput().type).toBe('password');
  });

  it('mientras entra, el botón dice «Entrando…» y queda deshabilitado', async () => {
    vi.stubEnv('DEV', false);
    vi.mocked(signIn).mockReturnValue(new Promise(() => {}));
    renderPage();
    await fireEvent.input(emailInput(), { target: { value: 'ana@agencia.co' } });
    await fireEvent.input(passwordInput(), { target: { value: 'secreta' } });
    await fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    const busy = (await screen.findByRole('button', { name: 'Entrando…' })) as HTMLButtonElement;
    expect(busy.disabled).toBe(true);
    expect(busy.getAttribute('aria-busy')).toBe('true');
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
