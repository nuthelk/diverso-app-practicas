import Logo from '@/shared/ui/Logo';
import { useSignOut } from '../hooks/useSignOut';

/** Pantalla para quien entra al panel con una cuenta de viajero: explica por qué no puede y deja cerrar la sesión. */
export default function TravelerAccountNotice() {
  const signOut = useSignOut();

  return (
    <main className="grid min-h-screen place-items-center px-6 py-12">
      <div className="appear flex w-full max-w-sm flex-col items-center gap-4 text-center">
        <Logo size={40} className="text-primary" />
        <h1 className="text-section">Esta es una cuenta de viajero</h1>
        <p className="text-body text-ink-2">
          El panel es solo para agencias. Si quieres registrar tu agencia, crea una cuenta nueva con otro correo.
        </p>
        <button type="button" className="btn btn-primary" onClick={() => signOut()}>
          Cerrar sesión
        </button>
      </div>
    </main>
  );
}
