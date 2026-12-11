import { afterEach, describe, expect, it, vi } from 'vitest';

const supabase = vi.hoisted(() => ({
  auth: { signUp: vi.fn(), onAuthStateChange: vi.fn() },
}));
vi.mock('@/shared/api/supabase', () => ({ supabase }));

import { signUp } from '@/features/auth/model/auth';

afterEach(() => supabase.auth.signUp.mockReset());

describe('signUp', () => {
  it('crea la cuenta con rol de agencia y el nombre en los metadatos', async () => {
    supabase.auth.signUp.mockResolvedValue({ data: { user: { identities: [{}] }, session: { access_token: 't' } }, error: null });
    expect(await signUp('Ana Gómez', 'ana@agencia.co', 'secreta1')).toBe('signed-in');
    expect(supabase.auth.signUp).toHaveBeenCalledWith({
      email: 'ana@agencia.co',
      password: 'secreta1',
      options: { data: { nombre: 'Ana Gómez', rol: 'agencia' } },
    });
  });

  it('sin sesión (confirmación de correo activa) pide confirmar el correo', async () => {
    supabase.auth.signUp.mockResolvedValue({ data: { user: { identities: [{}] }, session: null }, error: null });
    expect(await signUp('Ana', 'ana@agencia.co', 'secreta1')).toBe('confirm-email');
  });

  it.each(['user_already_exists', 'email_exists'])('el código %s es un correo ya registrado', async (code) => {
    supabase.auth.signUp.mockResolvedValue({ data: { user: null, session: null }, error: { code, status: 422, message: 'User already registered' } });
    expect(await signUp('Ana', 'ana@agencia.co', 'secreta1')).toBe('email-taken');
  });

  it('con confirmación activa, Supabase marca un correo ya registrado con un usuario sin identidades', async () => {
    supabase.auth.signUp.mockResolvedValue({ data: { user: { identities: [] }, session: null }, error: null });
    expect(await signUp('Ana', 'ana@agencia.co', 'secreta1')).toBe('email-taken');
  });

  it('cualquier otro error se lanza', async () => {
    const failure = { code: 'over_request_rate_limit', status: 429, message: 'rate limit' };
    supabase.auth.signUp.mockResolvedValue({ data: { user: null, session: null }, error: failure });
    await expect(signUp('Ana', 'ana@agencia.co', 'secreta1')).rejects.toBe(failure);
  });
});
