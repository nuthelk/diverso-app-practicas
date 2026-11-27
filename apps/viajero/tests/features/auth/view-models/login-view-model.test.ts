import { act, renderHook } from '@testing-library/react-native';

import {
  AUTH_HOLD_LIMIT_MS,
  DEMO_PASSWORD,
  DEMO_EMAIL,
  LoginPhase,
  useLoginViewModel,
} from '@/features/auth/view-models/useLoginViewModel';

import { FakeAuth } from '../../../support/fake-auth';
import { createGate } from '../../../support/gate';

/**
 * `useLoginViewModel` con un `FakeAuth`: entrar, crear cuenta con autorización expresa, errores
 * con el mismo texto de siempre, cuenta demo solo si el flag lo permite y protección tras
 * desmontar. Port 1:1 de `login_view_model_test.dart`.
 */

let auth: FakeAuth;
beforeEach(() => {
  auth = new FakeAuth();
});

async function setup({ demoAccount }: { demoAccount?: boolean } = {}) {
  const loadingStates: boolean[] = [];
  const r = await renderHook(() => {
    const vm = useLoginViewModel({ auth, demoAccount });
    if (loadingStates[loadingStates.length - 1] !== vm.loading) loadingStates.push(vm.loading);
    return vm;
  });
  return { ...r, loadingStates };
}

type Vm = ReturnType<typeof useLoginViewModel>;

function submit(
  vm: Vm,
  { valid = true, name = '  Ana  ', email = ' ana@correo.test ' }: { valid?: boolean; name?: string; email?: string } = {},
) {
  return act(() => vm.submit({ isFormValid: valid, name, email, password: 'secreto' }));
}

describe('estado inicial', () => {
  test('entrar, sin cargar, sin error y sin casillas marcadas', async () => {
    const { result } = await setup();
    expect(result.current.isSignUp).toBe(false);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.acceptsDataPolicy).toBe(false);
    expect(result.current.acceptsTerms).toBe(false);
    expect(result.current.signUpAttempted).toBe(false);
  });

  test('toggleMode cambia entre entrar y crear cuenta y limpia error e intento', async () => {
    const { result } = await setup();
    await act(() => result.current.toggleMode());
    expect(result.current.isSignUp).toBe(true);

    await submit(result.current);
    expect(result.current.signUpAttempted).toBe(true);

    await act(() => result.current.toggleMode());
    expect(result.current.isSignUp).toBe(false);
    expect(result.current.signUpAttempted).toBe(false);
    expect(result.current.error).toBeNull();
  });
});

describe('entrar', () => {
  test('con datos válidos llama a signIn con el correo recortado', async () => {
    const { result } = await setup();
    await submit(result.current);

    expect(auth.signIns).toEqual([{ email: 'ana@correo.test', password: 'secreto' }]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  test('con el formulario inválido no llama a nada', async () => {
    const { result } = await setup();
    await submit(result.current, { valid: false });

    expect(auth.signIns).toEqual([]);
    expect(result.current.loading).toBe(false);
  });

  test('cargando mientras responde y un segundo envío no repite la petición', async () => {
    auth.gate = createGate();
    const { result, loadingStates } = await setup();
    const vm = result.current;

    let first!: Promise<void>;
    await act(async () => {
      first = vm.submit({ isFormValid: true, name: '', email: 'ana@correo.test', password: 'secreto' });
    });
    expect(result.current.loading).toBe(true);
    // Incluso con el `vm` de antes del render (cierre viejo) el segundo envío se ignora.
    await submit(vm);

    auth.gate.resolve();
    await act(() => first);

    expect(loadingStates).toEqual([false, true, false]);
    expect(auth.signIns).toHaveLength(1);
  });

  test('credenciales rechazadas: mensaje de siempre y el botón se libera', async () => {
    auth.signInFailure = new Error('Invalid login credentials');
    const { result } = await setup();
    await submit(result.current);

    expect(result.current.error).toBe('Correo o contraseña incorrectos, o no hay conexión.');
    expect(result.current.loading).toBe(false);
  });

  test('un nuevo intento limpia el error anterior', async () => {
    auth.signInFailure = new Error('x');
    const { result } = await setup();
    await submit(result.current);
    auth.signInFailure = null;

    await submit(result.current);

    expect(result.current.error).toBeNull();
  });
});

describe('crear cuenta', () => {
  test('sin las dos casillas no se envía nada, pero se marca el intento', async () => {
    const { result } = await setup();
    await act(() => result.current.toggleMode());
    await act(() => result.current.setAcceptsDataPolicy(true));

    await submit(result.current);

    expect(auth.signUps).toEqual([]);
    expect(result.current.signUpAttempted).toBe(true);
    expect(result.current.loading).toBe(false);
  });

  test('con las dos casillas y el formulario válido registra con autorización expresa', async () => {
    const { result } = await setup();
    await act(() => result.current.toggleMode());
    await act(() => result.current.setAcceptsDataPolicy(true));
    await act(() => result.current.setAcceptsTerms(true));

    await submit(result.current);

    expect(auth.signUps).toEqual([
      { name: 'Ana', email: 'ana@correo.test', password: 'secreto', acceptsDocuments: true },
    ]);
    expect(result.current.error).toBeNull();
  });

  test('con las casillas pero el formulario inválido tampoco registra', async () => {
    const { result } = await setup();
    await act(() => result.current.toggleMode());
    await act(() => result.current.setAcceptsDataPolicy(true));
    await act(() => result.current.setAcceptsTerms(true));

    await submit(result.current, { valid: false });

    expect(auth.signUps).toEqual([]);
  });

  test('si falla (correo ya registrado) muestra el mensaje de registro', async () => {
    auth.signInFailure = new Error('User already registered');
    const { result } = await setup();
    await act(() => result.current.toggleMode());
    await act(() => result.current.setAcceptsDataPolicy(true));
    await act(() => result.current.setAcceptsTerms(true));

    await submit(result.current);

    expect(result.current.error).toBe('No pudimos crear la cuenta. ¿Ese correo ya está registrado?');
    expect(result.current.loading).toBe(false);
  });
});

describe('cuenta demo (bug A)', () => {
  test('con el flag apagado (release) nunca se ofrece, ni al entrar ni al registrarse', async () => {
    const { result } = await setup({ demoAccount: false });
    expect(result.current.offersDemoAccount).toBe(false);
    await act(() => result.current.toggleMode());
    expect(result.current.offersDemoAccount).toBe(false);
  });

  test('con el flag encendido (debug) se ofrece solo al entrar', async () => {
    const { result } = await setup({ demoAccount: true });
    expect(result.current.offersDemoAccount).toBe(true);
    await act(() => result.current.toggleMode());
    expect(result.current.offersDemoAccount).toBe(false);
  });

  test('por defecto sigue a __DEV__ (las pruebas corren en desarrollo)', async () => {
    expect(__DEV__).toBe(true);
    const { result } = await setup();
    expect(result.current.offersDemoAccount).toBe(true);
  });

  test('las credenciales son las de la cuenta de pruebas del seed', () => {
    expect(DEMO_EMAIL).toBe('viajero@demo.com');
    expect(DEMO_PASSWORD).toBe('demo1234');
  });
});

test('desmontar: una respuesta que llega después no avisa a nadie ni lanza', async () => {
  auth.gate = createGate();
  const { result, unmount } = await setup();
  let pending!: Promise<void>;
  await act(async () => {
    pending = result.current.submit({ isFormValid: true, name: '', email: 'a@b.c', password: 'secreto' });
  });
  await unmount();
  auth.gate.resolve();

  await expect(pending).resolves.toBeUndefined();
});

describe('fases y pausa del guard (D-l)', () => {
  /** Lo que la vista pide a `SessionProvider`, anotado en orden. */
  function fakeHold() {
    const calls: string[] = [];
    return { calls, hold: () => void calls.push('hold'), release: () => void calls.push('release') };
  }

  async function setupWithHold({ reduceMotion = false, hasSession = false }: { reduceMotion?: boolean; hasSession?: boolean } = {}) {
    const authScreen = fakeHold();
    const phases: string[] = [];
    const r = await renderHook(() => {
      const vm = useLoginViewModel({ auth, demoAccount: false, authScreen, reduceMotion, hasSession });
      if (phases[phases.length - 1] !== vm.phase) phases.push(vm.phase);
      return vm;
    });
    return { ...r, calls: authScreen.calls, phases };
  }

  const enter = (vm: Vm) => vm.submit({ isFormValid: true, name: '', email: 'ana@correo.test', password: 'secreto' });

  afterEach(() => jest.useRealTimers());

  test('arranca en el formulario y sin pausa', async () => {
    const { result, calls } = await setupWithHold();
    expect(result.current.phase).toBe(LoginPhase.form);
    expect(calls).toEqual([]);
  });

  test('entrar pausa el guard ANTES de signIn, pasa por «cargando» y queda en «listo» con la pausa puesta', async () => {
    auth.gate = createGate();
    const { result, calls, phases } = await setupWithHold();

    let pending!: Promise<void>;
    await act(async () => {
      pending = enter(result.current);
    });
    // La sesión puede llegar antes de que `signIn` responda: la pausa ya tiene que estar puesta.
    expect(calls).toEqual(['hold']);
    expect(auth.signIns).toEqual([]);
    expect(result.current.phase).toBe(LoginPhase.loading);
    expect(result.current.loading).toBe(true);

    auth.gate.resolve();
    await act(() => pending);

    expect(phases).toEqual([LoginPhase.form, LoginPhase.loading, LoginPhase.done]);
    expect(result.current.loading).toBe(false);
    expect(calls).toEqual(['hold']);
  });

  test('cuando el abanico empieza a subir suelta la pausa UNA vez y, con sesión, sigue en «listo» mientras la pantalla se va', async () => {
    const { result, calls } = await setupWithHold({ hasSession: true });
    await act(() => enter(result.current));
    expect(result.current.phase).toBe(LoginPhase.done);

    await act(async () => result.current.startLeaving());
    await act(async () => result.current.startLeaving());

    expect(calls).toEqual(['hold', 'release']);
    // El guard ya la está sacando: volver al formulario se vería debajo de la pantalla que entra.
    expect(result.current.phase).toBe(LoginPhase.done);
  });

  test('sin sesión, al soltar la pausa vuelve al formulario (nadie la va a sacar de aquí)', async () => {
    const { result, calls } = await setupWithHold({ hasSession: false });
    await act(() => enter(result.current));

    await act(async () => result.current.startLeaving());

    expect(calls).toEqual(['hold', 'release']);
    expect(result.current.phase).toBe(LoginPhase.form);
  });

  test('si la animación nunca avisa, la pausa se suelta sola a los 2 s (tope)', async () => {
    jest.useFakeTimers();
    const { result, calls } = await setupWithHold();
    await act(() => enter(result.current));

    await act(async () => {
      jest.advanceTimersByTime(AUTH_HOLD_LIMIT_MS - 1);
    });
    expect(calls).toEqual(['hold']);

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(AUTH_HOLD_LIMIT_MS).toBe(2000);
    expect(calls).toEqual(['hold', 'release']);
    expect(result.current.phase).toBe(LoginPhase.form);

    // El aviso tardío de la animación ya no suelta otra vez.
    await act(async () => result.current.startLeaving());
    expect(calls).toEqual(['hold', 'release']);
  });

  test('si la animación avisa antes del tope, el tope ya no hace nada', async () => {
    jest.useFakeTimers();
    const { result, calls } = await setupWithHold();
    await act(() => enter(result.current));
    await act(async () => result.current.startLeaving());

    await act(async () => {
      jest.advanceTimersByTime(AUTH_HOLD_LIMIT_MS * 2);
    });

    expect(calls).toEqual(['hold', 'release']);
  });

  /** Envía y deja ver «cargando» antes de que el servidor responda (si no, React junta los renders). */
  async function enterAndRespond(vm: Vm, send: (vm: Vm) => Promise<void> = enter) {
    auth.gate = createGate();
    let pending!: Promise<void>;
    await act(async () => {
      pending = send(vm);
    });
    auth.gate.resolve();
    await act(() => pending);
  }

  test('un error vuelve al formulario y suelta la pausa', async () => {
    auth.signInFailure = new Error('Invalid login credentials');
    const { result, calls, phases } = await setupWithHold();
    await enterAndRespond(result.current);

    expect(phases).toEqual([LoginPhase.form, LoginPhase.loading, LoginPhase.form]);
    expect(calls).toEqual(['hold', 'release']);
    expect(result.current.error).toBe('Correo o contraseña incorrectos, o no hay conexión.');
  });

  test('con reduce motion la pausa se suelta al instante (no hay animación que esperar)', async () => {
    jest.useFakeTimers();
    const { result, calls } = await setupWithHold({ reduceMotion: true });
    await act(() => enter(result.current));

    expect(calls).toEqual(['hold', 'release']);
    expect(result.current.phase).toBe(LoginPhase.form);
  });

  test('desmontarse con la pausa puesta la suelta (una pausa olvidada dejaría a todos en el login)', async () => {
    auth.gate = createGate();
    const { result, calls, unmount } = await setupWithHold();
    let pending!: Promise<void>;
    await act(async () => {
      pending = enter(result.current);
    });

    await unmount();
    expect(calls).toEqual(['hold', 'release']);

    auth.gate.resolve();
    await expect(pending).resolves.toBeUndefined();
    expect(calls).toEqual(['hold', 'release']);
  });

  test('en «listo» no se vuelve a enviar y avisar de la animación fuera de «listo» no hace nada', async () => {
    const { result, calls } = await setupWithHold();
    await act(async () => result.current.startLeaving());
    expect(calls).toEqual([]);

    await act(() => enter(result.current));
    await act(() => enter(result.current));

    expect(auth.signIns).toHaveLength(1);
    expect(calls).toEqual(['hold']);
  });

  test('crear cuenta no pausa el guard (el registro en su ruta lo decide T17)', async () => {
    const { result, calls, phases } = await setupWithHold();
    await act(() => result.current.toggleMode());
    await act(() => result.current.setAcceptsDataPolicy(true));
    await act(() => result.current.setAcceptsTerms(true));

    await enterAndRespond(result.current, (vm) =>
      vm.submit({ isFormValid: true, name: 'Ana', email: 'ana@correo.test', password: 'secreto' }),
    );

    expect(auth.signUps).toHaveLength(1);
    expect(calls).toEqual([]);
    expect(phases).toEqual([LoginPhase.form, LoginPhase.loading, LoginPhase.form]);
  });
});
