import { useSignOut } from '../hooks/useSignOut';
import { BrandMark, ThemeToggleButton } from './AuthLayout';

/** Pantalla para quien entra al panel con una cuenta de viajero: explica por qué no puede y deja cerrar la sesión. */
export default function TravelerAccountNotice() {
  const signOut = useSignOut();

  return (
    <main className="relative grid min-h-screen place-items-center bg-canvas px-6 py-12">
      <div className="absolute top-5 right-5">
        <ThemeToggleButton />
      </div>
      <div className="appear flex w-full max-w-sm flex-col items-center gap-4 text-center">
        <BrandMark size={44} />
        <h1 className="text-section">Esta es una cuenta de viajero</h1>
        <p className="text-body text-ink-2">
          El panel es solo para agencias. Si quieres registrar tu agencia, crea una cuenta nueva con otro correo.
        </p>
        <button type="button" className="btn btn-primary mt-2 min-h-11 px-6 text-body" onClick={() => signOut()}>
          Cerrar sesión
        </button>
      </div>
    </main>
  );
}
