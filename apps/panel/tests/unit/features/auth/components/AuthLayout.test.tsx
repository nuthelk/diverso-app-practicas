import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { text } from '@tests/fixtures';
import AuthLayout from '@/features/auth/components/AuthLayout';
import { chooseTheme } from '@/shared/lib/theme';

afterEach(() => {
  cleanup();
  // Primero el tema y después la limpieza: si `chooseTheme` guarda la preferencia, no queda escrita para el test siguiente.
  chooseTheme('light');
  localStorage.clear();
});

const draw = () =>
  render(
    <AuthLayout panel={<aside aria-label="Panel de prueba">Contenido del panel</aside>}>
      <h1>Entra a tu panel</h1>
    </AuthLayout>,
  );

describe('AuthLayout', () => {
  it('pone la marca, el formulario y el pie con los términos', () => {
    const { container } = draw();
    expect(text(container)).toContain('DiversoPanel de agencias');
    expect(screen.getByRole('main').textContent).toContain('Entra a tu panel');
    expect(text(screen.getByRole('contentinfo'))).toContain('© Diverso · Turismo de Antioquia');
    expect(screen.getByRole('link', { name: 'Términos y privacidad' }).getAttribute('href')).toBe('#/legal/terminos-agencias');
  });

  it('dibuja el panel de marca que le pasa cada pantalla', () => {
    draw();
    expect(text(screen.getByLabelText('Panel de prueba'))).toBe('Contenido del panel');
  });

  it('«Saltar al contenido» lleva el foco al formulario', async () => {
    draw();
    await fireEvent.click(screen.getByRole('button', { name: 'Saltar al contenido' }));
    expect(document.activeElement).toBe(screen.getByRole('main'));
  });

  it('el botón del tema alterna entre claro y oscuro y su nombre dice a cuál cambia', async () => {
    draw();
    await fireEvent.click(screen.getByRole('button', { name: 'Cambiar a modo oscuro' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    await fireEvent.click(screen.getByRole('button', { name: 'Cambiar a modo claro' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(screen.getByRole('button', { name: 'Cambiar a modo oscuro' })).toBeTruthy();
  });
});
