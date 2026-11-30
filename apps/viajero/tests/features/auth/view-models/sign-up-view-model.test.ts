import { act, renderHook } from '@testing-library/react-native';

import { signUpFieldErrors, useSignUpViewModel } from '@/features/auth/view-models/useSignUpViewModel';

import { FakeAuth } from '../../../support/fake-auth';
import { createGate } from '../../../support/gate';

/**
 * `useSignUpViewModel` (`/registro`, T17): crear la cuenta con autorización expresa (Ley 1581), el
 * mismo mensaje de error de siempre y protección contra el doble envío. Sale del modo registro que
 * tenía `useLoginViewModel`. No navega ni pausa el guard: con la sesión nueva el guard lleva a
 * «Completa tus datos».
 */

let auth: FakeAuth;
beforeEach(() => {
  auth = new FakeAuth({ userId: null });
});

async function setup() {
  const loadingStates: boolean[] = [];
  const r = await renderHook(() => {
    const vm = useSignUpViewModel({ auth });
    if (loadingStates[loadingStates.length - 1] !== vm.loading) loadingStates.push(vm.loading);
    return vm;
  });
  return { ...r, loadingStates };
}

type Vm = ReturnType<typeof useSignUpViewModel>;

const fields = { name: '  Ana María  ', email: ' ana@correo.test ', password: 'secreto' };
const submit = (vm: Vm, { valid = true }: { valid?: boolean } = {}) =>
  act(() => vm.submit({ isFormValid: valid, ...fields }));

async function acceptBoth(r: { current: Vm }) {
  await act(() => r.current.setAcceptsDataPolicy(true));
  await act(() => r.current.setAcceptsTerms(true));
}

test('estado inicial: sin casillas marcadas (nunca vienen marcadas), sin intento, sin cargar ni error', async () => {
  const { result } = await setup();
  expect(result.current).toMatchObject({
    acceptsDataPolicy: false,
    acceptsTerms: false,
    attempted: false,
    loading: false,
    error: null,
  });
});

test('sin las dos casillas no se envía nada, pero se marca el intento (las casillas se resaltan)', async () => {
  const { result } = await setup();
  await act(() => result.current.setAcceptsDataPolicy(true));
  await submit(result.current);
  expect(auth.signUps).toEqual([]);
  expect(result.current.attempted).toBe(true);
  expect(result.current.loading).toBe(false);
});

test('con el formulario inválido tampoco se envía', async () => {
  const { result } = await setup();
  await acceptBoth(result);
  await submit(result.current, { valid: false });
  expect(auth.signUps).toEqual([]);
});

test('con las dos casillas y el formulario válido crea la cuenta con nombre y correo recortados', async () => {
  const { result, loadingStates } = await setup();
  await acceptBoth(result);
  auth.gate = createGate();
  let pending!: Promise<void>;
  await act(async () => {
    pending = result.current.submit({ isFormValid: true, ...fields });
  });
  expect(result.current.loading).toBe(true);
  auth.gate.resolve();
  await act(() => pending);

  expect(auth.signUps).toEqual([
    { name: 'Ana María', email: 'ana@correo.test', password: 'secreto', acceptsDocuments: true },
  ]);
  expect(loadingStates).toEqual([false, true, false]);
  expect(result.current.error).toBeNull();
});

test('con la sesión abierta sigue cargando: el guard se lleva la pantalla cuando sabe a dónde (T21)', async () => {
  // Como supabase-js con la confirmación de correo apagada: la sesión nueva queda abierta al crear la cuenta.
  auth.signUpTraveler = async (data) => {
    auth.signUps.push({ ...data });
    auth.changeSession('nuevo-1');
  };
  const { result } = await setup();
  await acceptBoth(result);
  await submit(result.current);

  expect(auth.signUps).toHaveLength(1);
  expect(result.current.loading).toBe(true);
  expect(result.current.error).toBeNull();
  // Un segundo toque mientras espera al guard no vuelve a crear la cuenta.
  await submit(result.current);
  expect(auth.signUps).toHaveLength(1);
});

test('sin sesión al responder (si GoTrue pidiera confirmar el correo) deja de cargar y se queda en el formulario', async () => {
  // Con la respuesta en la misma vuelta React junta los renders (L19, gotcha 3): se mira el estado final.
  const { result } = await setup();
  await acceptBoth(result);
  await submit(result.current);
  expect(auth.signUps).toHaveLength(1);
  expect(result.current.loading).toBe(false);
  expect(result.current.error).toBeNull();
});

test('un segundo envío mientras responde se ignora (también con el cierre de un render viejo)', async () => {
  const { result } = await setup();
  await acceptBoth(result);
  auth.gate = createGate();
  const vm = result.current;
  let first!: Promise<void>;
  await act(async () => {
    first = vm.submit({ isFormValid: true, ...fields });
  });
  await submit(vm);
  auth.gate.resolve();
  await act(() => first);
  expect(auth.signUps).toHaveLength(1);
});

test('si falla (correo ya registrado) muestra el mensaje de siempre y se puede reintentar', async () => {
  auth.signInFailure = new Error('User already registered');
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const { result } = await setup();
    await acceptBoth(result);
    await submit(result.current);
    expect(result.current.error).toBe('No pudimos crear la cuenta. ¿Ese correo ya está registrado?');
    expect(result.current.loading).toBe(false);

    auth.signInFailure = null;
    await submit(result.current);
    expect(result.current.error).toBeNull();
    expect(auth.signUps).toHaveLength(1);
  } finally {
    warn.mockRestore();
  }
});

test('desmontar: una respuesta que llega después no avisa a nadie ni lanza', async () => {
  const { result, unmount } = await setup();
  await acceptBoth(result);
  auth.gate = createGate();
  let pending!: Promise<void>;
  await act(async () => {
    pending = result.current.submit({ isFormValid: true, ...fields });
  });
  await unmount();
  auth.gate.resolve();
  await expect(pending).resolves.toBeUndefined();
});

describe('signUpFieldErrors (avisos de cada campo)', () => {
  test('nombre de 2 letras o más, correo con @ y contraseña de 6 o más', () => {
    expect(signUpFieldErrors({ name: 'Ana', email: 'ana@correo.test', password: 'secreto' })).toEqual({
      name: null,
      email: null,
      password: null,
    });
    expect(signUpFieldErrors({ name: ' A ', email: 'ana', password: '12345' })).toEqual({
      name: 'Escribe tu nombre',
      email: 'Correo inválido',
      password: 'Mínimo 6 caracteres',
    });
    expect(signUpFieldErrors({ name: 'Al', email: 'a@b', password: '123456' }).password).toBeNull();
  });
});
