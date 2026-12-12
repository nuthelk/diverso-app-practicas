import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ userId: 'u-1' }));

import { signOut } from '@/features/auth/model/auth';
import TravelerAccountNotice from '@/features/auth/components/TravelerAccountNotice';

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Aviso de cuenta de viajero', () => {
  it('explica que el panel es solo para agencias y qué hacer', () => {
    renderWithRoute(<TravelerAccountNotice />, { route: '/starter' });
    expect(screen.getByRole('heading', { level: 1, name: 'Esta es una cuenta de viajero' })).toBeTruthy();
    const main = screen.getByRole('main');
    expect(text(main)).toContain('El panel es solo para agencias');
    expect(text(main)).toContain('crea una cuenta nueva con otro correo');
  });

  it('«Cerrar sesión» cierra la sesión y lleva al login', async () => {
    const { route } = renderWithRoute(<TravelerAccountNotice />, { route: '/starter' });
    await fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(signOut).toHaveBeenCalled();
    await vi.waitFor(() => expect(route()).toBe('/login'));
  });
});
