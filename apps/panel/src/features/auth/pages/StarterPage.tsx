import Logo from '@/shared/ui/Logo';
import Spinner from '@/shared/ui/Spinner';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import TravelerAccountNotice from '../components/TravelerAccountNotice';
import { useSignOut } from '../hooks/useSignOut';
import { useStarterDestination } from '../hooks/useStarterDestination';

/** Reparte a quien entra según su rol y el estado de su agencia (la decisión vive en `useStarterDestination`). */
export default function StarterPage() {
  const { error, travelerAccount, retry } = useStarterDestination();
  const signOut = useSignOut();

  if (travelerAccount) return <TravelerAccountNotice />;

  return (
    <main className="grid min-h-screen place-items-center px-6 py-12">
      <div className="appear flex w-full max-w-sm flex-col items-center gap-4 text-center">
        <Logo size={40} className="text-primary" />
        {error ? (
          <>
            <h1 className="text-section">No pudimos abrir tu panel</h1>
            <ErrorAlert className="text-left">{error}</ErrorAlert>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className="btn btn-primary" onClick={retry}>
                Reintentar
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => signOut()}>
                Cerrar sesión
              </button>
            </div>
          </>
        ) : (
          <div role="status" className="flex flex-col items-center gap-3">
            <Spinner />
            <h1 className="text-section">Preparando tu panel…</h1>
            <p className="text-body text-ink-2">Estamos revisando tu cuenta y tu agencia.</p>
          </div>
        )}
      </div>
    </main>
  );
}
