import { supabase } from '@/shared/api/supabase';
import { createStore, useStore } from '@/shared/lib/store';

/** Estado de sesión global + helpers de auth. */
export const auth = createStore({
  ready: false,
  userId: null as string | null,
  email: null as string | null,
});

supabase.auth.onAuthStateChange((_event, session) => {
  auth.set({
    userId: session?.user?.id ?? null,
    email: (session?.user?.email as string | undefined) ?? null,
    ready: true,
  });
});

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

/** Cómo terminó el registro: con sesión abierta, esperando la confirmación del correo, o con el correo ya registrado. */
export type SignUpResult = 'signed-in' | 'confirm-email' | 'email-taken';

/**
 * Crea la cuenta de una agencia. `nombre` y `rol` son los metadatos que lee `handle_new_user` para armar el perfil.
 * Lanza el error de Supabase si falla por otra razón (sin conexión, límite de envíos…).
 */
export async function signUp(name: string, email: string, password: string): Promise<SignUpResult> {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { nombre: name, rol: 'agencia' } },
  });
  if (error) {
    if (error.code === 'user_already_exists' || error.code === 'email_exists') return 'email-taken';
    throw error;
  }
  // Con la confirmación de correo activa Supabase no delata los correos existentes: responde sin error y con un usuario sin identidades.
  if (data.user?.identities?.length === 0) return 'email-taken';
  return data.session ? 'signed-in' : 'confirm-email';
}

/**
 * Cierra la sesión. No navega: el modelo no conoce el router. Quien la llama desde la interfaz usa
 * `useSignOut()`, que además lleva a /login (también el guard del layout raíz manda ahí a quien quede sin sesión).
 */
export async function signOut() {
  await supabase.auth.signOut();
}

export interface ProfileInfo {
  rol: 'viajero' | 'agencia' | 'admin';
}

export async function currentProfile(): Promise<ProfileInfo> {
  const uid = auth.get().userId;
  if (!uid) throw new Error('sin sesión');
  const { data, error } = await supabase.from('profiles').select('rol').eq('id', uid).single();
  if (error) throw error;
  return data as ProfileInfo;
}

/** La sesión actual (`ready`, `userId`, `email`), para dibujar según haya o no sesión. */
export function useAuth() {
  return useStore(auth);
}
