import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useDependencies } from '@/composition';

export interface Session {
  /** Todavía no se leyó la sesión guardada (AsyncStorage): no se sabe si hay usuario. */
  readonly loading: boolean;
  readonly userId: string | null;
  /**
   * La pantalla de acceso pidió que el guard no la saque todavía (D-l): está terminando la
   * animación de entrar (el abanico que se reúne). La lee `AppNavigation` y se la pasa al guard.
   */
  readonly holdAuthScreen: boolean;
}

/** Cómo pide y suelta la pausa la pantalla de acceso. Son funciones estables. */
export interface AuthScreenHold {
  hold: () => void;
  release: () => void;
}

const loadingSession: Session = { loading: true, userId: null, holdAuthScreen: false };
const SessionContext = createContext<Session>(loadingSession);
/** Sin provider (vistas sueltas en las pruebas) la pausa no hace nada: no hay guard que frenar. */
const noHold: AuthScreenHold = { hold: () => {}, release: () => {} };
const AuthScreenHoldContext = createContext<AuthScreenHold>(noHold);

/**
 * Sesión de Supabase como estado global (lo que en Flutter leía el router con
 * `auth.currentUserId` + `GoRouterRefreshStream(auth.onAuthStateChanged)`).
 *
 * supabase_flutter tenía la sesión lista antes de `runApp`; supabase-js la lee de AsyncStorage de
 * forma asíncrona, así que hay un estado «cargando» en el que la app no pinta pantallas. Si llega
 * un evento de `onAuthStateChanged` antes que la lectura inicial, gana el evento (es más nuevo).
 *
 * También guarda la pausa de la pantalla de acceso (D-l, [useAuthScreenHold]): vive aquí porque
 * es parte de lo que el guard necesita saber de la sesión, igual que el usuario.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const { auth } = useDependencies();
  const [session, setSession] = useState<Omit<Session, 'holdAuthScreen'>>(loadingSession);
  const [holdAuthScreen, setHoldAuthScreen] = useState(false);
  const controls = useMemo<AuthScreenHold>(
    () => ({ hold: () => setHoldAuthScreen(true), release: () => setHoldAuthScreen(false) }),
    [],
  );
  const value = useMemo<Session>(() => ({ ...session, holdAuthScreen }), [session, holdAuthScreen]);

  useEffect(() => {
    let alive = true;
    let hadEvent = false;
    const setUserId = (userId: string | null) =>
      setSession((prev) => (!prev.loading && prev.userId === userId ? prev : { loading: false, userId }));
    const unsubscribe = auth.onAuthStateChanged((userId) => {
      hadEvent = true;
      setUserId(userId);
    });
    auth.currentUserId().then(
      (userId) => {
        if (alive && !hadEvent) setUserId(userId);
      },
      () => {
        if (alive && !hadEvent) setUserId(null);
      },
    );
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [auth]);

  return (
    <AuthScreenHoldContext.Provider value={controls}>
      <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
    </AuthScreenHoldContext.Provider>
  );
}

/** La sesión actual. Los refrescos de token del mismo usuario no cambian el valor. */
export function useSession(): Session {
  return useContext(SessionContext);
}

/**
 * Pide o suelta la pausa del guard (D-l). Solo la usa la pantalla de acceso: la prende antes de
 * entrar y la suelta al terminar la animación (o al fallar, o al tope). Quien la prende tiene que
 * soltarla también al desmontarse: una pausa olvidada dejaría a cualquiera con sesión en el login.
 */
export function useAuthScreenHold(): AuthScreenHold {
  return useContext(AuthScreenHoldContext);
}
