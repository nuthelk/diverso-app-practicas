import Spinner from '@/shared/ui/Spinner';
import Notice from '@/shared/ui/Notice';
import { BrandMark, ThemeToggleButton } from '../components/AuthLayout';
import TravelerAccountNotice from '../components/TravelerAccountNotice';
import { useSignOut } from '../hooks/useSignOut';
import { useStarterDestination } from '../hooks/useStarterDestination';

/** Reparte a quien entra según su rol y el estado de su agencia (la decisión vive en `useStarterDestination`). */
export default function StarterPage() {
  const { error, travelerAccount, retry } = useStarterDestination();
  const signOut = useSignOut();

  if (travelerAccount) return <TravelerAccountNotice />;

  return (
    <main className="relative grid min-h-screen place-items-center bg-canvas px-6 py-12">
      <div className="absolute top-5 right-5">
        <ThemeToggleButton />
      </div>
      <div className="appear flex w-full max-w-sm flex-col items-center gap-4 text-center">
        <BrandMark size={44} />
        {error ? (
          <>
            <h1 className="text-section">No pudimos abrir tu panel</h1>
            <div className="w-full text-left">
              <Notice tone="error" role="alert">
                {error}
              </Notice>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className="btn btn-primary min-h-11 px-6 text-body" onClick={retry}>
                Reintentar
              </button>
              <button type="button" className="btn btn-secondary min-h-11 px-6 text-body" onClick={() => signOut()}>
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
