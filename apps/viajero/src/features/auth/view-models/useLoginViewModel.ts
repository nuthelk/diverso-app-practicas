import { useEffect, useRef, useState } from 'react';

import type { AuthRepository, Public } from '@/core';

import type { AuthScreenHold } from './SessionProvider';

/** Credenciales de la cuenta de pruebas del seed. */
export const DEMO_EMAIL = 'viajero@demo.com';
export const DEMO_PASSWORD = 'demo1234';

/**
 * Fases del acceso (`FinalLogin`): el formulario, «cargando» mientras responde el servidor (las
 * fotos del abanico se separan) y «listo» al entrar (el abanico se reúne, sube y se desvanece, y el
 * formulario baja). Son los valores internos del estado de la pantalla.
 */
export const LoginPhase = {
  form: 'form',
  loading: 'loading',
  done: 'done',
} as const;
export type LoginPhase = (typeof LoginPhase)[keyof typeof LoginPhase];

/**
 * Tope de la pausa del guard después de entrar (D-l): si la animación de «listo» no avisa que
 * empezó a subir (a los 260 ms), a los 2 s se suelta igual y el guard sigue.
 */
export const AUTH_HOLD_LIMIT_MS = 2000;

interface LoginState {
  isSignUp: boolean;
  phase: LoginPhase;
  acceptsDataPolicy: boolean;
  acceptsTerms: boolean;
  /** Ya se intentó crear la cuenta: las casillas sin marcar se resaltan. */
  signUpAttempted: boolean;
  /** Mensaje para el usuario si el último envío falló. */
  error: string | null;
  /** En «listo», la pausa ya se soltó: la pantalla se está yendo (si hay sesión). */
  leaving: boolean;
}

const initialState: LoginState = {
  isSignUp: false,
  phase: LoginPhase.form,
  acceptsDataPolicy: false,
  acceptsTerms: false,
  signUpAttempted: false,
  error: null,
  leaving: false,
};

/** Sin pantalla que pausar (pruebas del VM sin `SessionProvider`). */
const noHold: AuthScreenHold = { hold: () => {}, release: () => {} };

/**
 * ViewModel del acceso (`LoginViewModel`): alterna entre entrar y crear cuenta, guarda las
 * casillas de autorización (Ley 1581) y envía el formulario. Los campos de texto y su validación
 * viven en la vista.
 *
 * Al entrar pausa el guard (D-l, [authScreen]): la pausa se prende ANTES de `signIn` (la sesión
 * puede llegar antes de que responda) y se suelta cuando la vista avisa que el abanico empezó a
 * subir ([startLeaving]), al fallar, a los [AUTH_HOLD_LIMIT_MS] como tope o al instante con
 * [reduceMotion]. Así el guard no saca a nadie del login mientras carga ni a mitad de la reunión,
 * y la pantalla siguiente entra con su fundido mientras el abanico todavía se ve (sin cuadros
 * vacíos). Crear cuenta no pausa: el registro pasa a su propia ruta en T17.
 *
 * [hasSession]: si ya hay sesión. Al soltar la pausa la pantalla sigue en «listo» mientras se va;
 * sin sesión nadie la va a sacar, y vuelve al formulario.
 *
 * [demoAccount] decide si se ofrece «Cuenta demo»; por defecto solo en desarrollo (`__DEV__`,
 * el `kDebugMode` de Flutter): en producción la clave de la cuenta de pruebas no debe estar a un
 * toque.
 *
 * El estado vive en un `useState` y en un ref espejo que leen los comandos: así un envío hecho
 * con un cierre de un render anterior (doble toque) ve que ya está cargando. No hace falta el
 * mixin `NotificaSiVive` de Flutter: React ignora un `setState` después de desmontar (no lanza
 * como `notifyListeners` tras `dispose`), así que una respuesta tardía no rompe nada.
 */
export function useLoginViewModel({
  auth,
  demoAccount = __DEV__,
  authScreen = noHold,
  reduceMotion = false,
  hasSession = false,
}: {
  auth: Public<AuthRepository>;
  demoAccount?: boolean;
  authScreen?: AuthScreenHold;
  /** Reduce motion del sistema: no hay animación de «listo» que esperar. */
  reduceMotion?: boolean;
  hasSession?: boolean;
}) {
  const [state, setState] = useState<LoginState>(initialState);
  const latest = useRef<LoginState>(initialState);
  /** La pausa está puesta por esta pantalla (para soltarla una sola vez). */
  const holding = useRef(false);
  const holdLimit = useRef<ReturnType<typeof setTimeout> | null>(null);

  const update = (changes: Partial<LoginState>) => {
    latest.current = { ...latest.current, ...changes };
    setState(latest.current);
  };

  const releaseHold = (controls: AuthScreenHold) => {
    if (holdLimit.current !== null) {
      clearTimeout(holdLimit.current);
      holdLimit.current = null;
    }
    if (!holding.current) return;
    holding.current = false;
    controls.release();
  };

  // Una pausa olvidada dejaría a cualquiera con sesión clavado en el login: al desmontarse se suelta.
  useEffect(() => () => releaseHold(authScreen), [authScreen]);

  /**
   * La vista avisa que el abanico empezó a subir: se suelta la pausa y el guard sigue. La pantalla
   * se queda en «listo» (el login sigue montado mientras entra la siguiente, `AuthScreenLayout`).
   */
  const startLeaving = () => {
    if (latest.current.phase !== LoginPhase.done || latest.current.leaving) return;
    releaseHold(authScreen);
    update({ leaving: true });
  };

  // Sin sesión, soltar la pausa no lleva a ningún lado (no debería pasar): de vuelta al formulario
  // para no dejar la pantalla vacía. Se mira después del render, con la sesión ya al día.
  const stranded = state.phase === LoginPhase.done && state.leaving && !hasSession;
  useEffect(() => {
    if (stranded) update({ phase: LoginPhase.form, leaving: false });
  });

  const toggleMode = () => update({ isSignUp: !latest.current.isSignUp, error: null, signUpAttempted: false });
  const setAcceptsDataPolicy = (value: boolean) => update({ acceptsDataPolicy: value });
  const setAcceptsTerms = (value: boolean) => update({ acceptsTerms: value });

  /**
   * Entra o crea la cuenta con lo escrito en el formulario. Al crear cuenta la autorización debe
   * ser expresa: sin las dos casillas no se envía nada. En éxito no navega: el guard saca al
   * usuario de aquí al cambiar la sesión (al entrar, cuando se suelta la pausa).
   */
  const submit = async ({
    isFormValid,
    name,
    email,
    password,
  }: {
    isFormValid: boolean;
    name: string;
    email: string;
    password: string;
  }): Promise<void> => {
    const e = latest.current;
    if (e.phase !== LoginPhase.form) return;
    if (e.isSignUp) {
      update({ signUpAttempted: true });
      if (!e.acceptsDataPolicy || !e.acceptsTerms) return;
    }
    if (!isFormValid) return;
    const holds = !e.isSignUp;
    if (holds) {
      holding.current = true;
      authScreen.hold();
    }
    update({ phase: LoginPhase.loading, error: null, leaving: false });
    try {
      if (e.isSignUp) {
        await auth.signUpTraveler({
          name: name.trim(),
          email: email.trim(),
          password,
          acceptsDocuments: e.acceptsDataPolicy && e.acceptsTerms,
        });
      } else {
        await auth.signIn({ email: email.trim(), password });
      }
    } catch (error) {
      console.warn('LoginViewModel.submit:', error);
      releaseHold(authScreen);
      update({
        phase: LoginPhase.form,
        error: e.isSignUp
          ? 'No pudimos crear la cuenta. ¿Ese correo ya está registrado?'
          : 'Correo o contraseña incorrectos, o no hay conexión.',
      });
      return;
    }
    if (!holds) {
      update({ phase: LoginPhase.form });
      return;
    }
    // Se desmontó mientras respondía: la pausa ya se soltó y no hay animación que esperar.
    if (!holding.current) return;
    update({ phase: LoginPhase.done });
    if (reduceMotion) {
      startLeaving();
      return;
    }
    holdLimit.current = setTimeout(startLeaving, AUTH_HOLD_LIMIT_MS);
  };

  return {
    ...state,
    /** Hay un envío en curso (el botón muestra el progreso). */
    loading: state.phase === LoginPhase.loading,
    /** «Cuenta demo» solo se ofrece al entrar, y solo si el flag lo permite. */
    offersDemoAccount: demoAccount && !state.isSignUp,
    toggleMode,
    setAcceptsDataPolicy,
    setAcceptsTerms,
    submit,
    startLeaving,
  };
}

export type LoginViewModel = ReturnType<typeof useLoginViewModel>;
