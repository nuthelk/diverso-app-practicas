import { useRef, useState } from 'react';

import type { AuthRepository, Public } from '@/core';

/** Lo que se escribe en el formulario de `/registro`. */
export interface SignUpFields {
  name: string;
  email: string;
  password: string;
}

/** Aviso de cada campo (`null` si está bien). */
export interface SignUpFieldErrors {
  name: string | null;
  email: string | null;
  password: string | null;
}

/** El `validator` de cada campo: nombre de 2 letras o más, un correo con @ y 6 caracteres o más. */
export function signUpFieldErrors({ name, email, password }: SignUpFields): SignUpFieldErrors {
  return {
    name: name.trim().length < 2 ? 'Escribe tu nombre' : null,
    email: !email.includes('@') ? 'Correo inválido' : null,
    password: password.length < 6 ? 'Mínimo 6 caracteres' : null,
  };
}

interface SignUpState {
  acceptsDataPolicy: boolean;
  acceptsTerms: boolean;
  /** Ya se intentó crear la cuenta: las casillas sin marcar se resaltan. */
  attempted: boolean;
  loading: boolean;
  /** Mensaje para el usuario si el último envío falló. */
  error: string | null;
}

const initialState: SignUpState = {
  acceptsDataPolicy: false,
  acceptsTerms: false,
  attempted: false,
  loading: false,
  error: null,
};

/**
 * ViewModel de «Crea tu cuenta» (`/registro`, `FinalRegistro`): las dos casillas de autorización
 * expresa (Ley 1581 de 2012) y el envío. Sin las dos casillas no se envía nada; los campos y sus
 * avisos viven en la vista ([signUpFieldErrors]).
 *
 * En éxito no navega ni pausa el guard (D-l: solo entrar lo pausa): con la sesión nueva el guard
 * lleva a «Completa tus datos» (`/registro` → `/registro/datos`). El trigger `handle_new_user`
 * guarda el consentimiento con la versión legal de la app. Mientras el guard verifica ese
 * consentimiento esta pantalla sigue a la vista (T21), así que con la sesión abierta sigue cargando
 * hasta que el guard se la lleva (y un segundo toque no vuelve a crear la cuenta). Sin sesión al
 * responder (si GoTrue pidiera confirmar el correo) deja de cargar y se queda en el formulario.
 *
 * El estado vive en un `useState` y en un ref espejo que lee [submit]: un envío hecho con el cierre
 * de un render anterior (doble toque) ve que ya está cargando. Una respuesta tardía después de
 * desmontar no rompe nada (React ignora el `setState`).
 */
export function useSignUpViewModel({ auth }: { auth: Public<AuthRepository> }) {
  const [state, setState] = useState<SignUpState>(initialState);
  const latest = useRef<SignUpState>(initialState);

  const update = (changes: Partial<SignUpState>) => {
    latest.current = { ...latest.current, ...changes };
    setState(latest.current);
  };

  const setAcceptsDataPolicy = (value: boolean) => update({ acceptsDataPolicy: value });
  const setAcceptsTerms = (value: boolean) => update({ acceptsTerms: value });

  /** Crea la cuenta con lo escrito; [isFormValid] lo decide la vista con [signUpFieldErrors]. */
  const submit = async ({ isFormValid, name, email, password }: { isFormValid: boolean } & SignUpFields): Promise<void> => {
    const e = latest.current;
    if (e.loading) return;
    update({ attempted: true });
    if (!e.acceptsDataPolicy || !e.acceptsTerms || !isFormValid) return;
    update({ loading: true, error: null });
    try {
      await auth.signUpTraveler({ name: name.trim(), email: email.trim(), password, acceptsDocuments: true });
    } catch (error) {
      console.warn('SignUpViewModel.submit:', error);
      update({ loading: false, error: 'No pudimos crear la cuenta. ¿Ese correo ya está registrado?' });
      return;
    }
    // Con la sesión abierta el guard se lleva la pantalla cuando sabe a dónde: hasta entonces, cargando.
    const signedIn = (await auth.currentUserId().catch(() => null)) !== null;
    if (!signedIn) update({ loading: false });
  };

  return { ...state, setAcceptsDataPolicy, setAcceptsTerms, submit };
}
