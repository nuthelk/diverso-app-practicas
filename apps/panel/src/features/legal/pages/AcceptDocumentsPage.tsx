import Notice from '@/shared/ui/Notice';
import { BrandMark, ThemeToggleButton } from '@/features/auth/components/AuthLayout';
import { useSignOut } from '@/features/auth/hooks/useSignOut';
import Consent from '../components/Consent';
import { useAcceptDocuments } from '../hooks/useAcceptDocuments';

// Se llega aquí cuando la cuenta no tiene aceptada la versión vigente
// (cuentas creadas antes de la v1 o cambio de versión de los documentos).
export default function AcceptDocumentsPage() {
  const { privacy, setPrivacy, terms, setTerms, saving, error, attempted, form, accept } = useAcceptDocuments();
  // Cierra la sesión y lleva a /login.
  const signOut = useSignOut();

  return (
    <main className="relative grid min-h-screen place-items-center bg-canvas px-6 py-12">
      <div className="absolute top-5 right-5">
        <ThemeToggleButton />
      </div>
      <form ref={form} className="card appear w-full max-w-lg p-6 sm:p-8" onSubmit={accept} noValidate>
        <BrandMark size={44} />
        <h1 className="mt-5 text-page">Antes de continuar</h1>
        <p className="mt-2 text-body text-ink-2">
          Actualizamos nuestros documentos legales. Necesitamos tu autorización expresa para seguir tratando los datos de tu
          cuenta. Léelos con los enlaces de cada casilla.
        </p>

        <div className="mt-6 rounded-block bg-surface-2 p-4">
          <Consent
            privacy={privacy}
            setPrivacy={setPrivacy}
            terms={terms}
            setTerms={setTerms}
            privacyError={attempted && !privacy ? 'Marca la autorización de datos para continuar.' : undefined}
            termsError={attempted && !terms ? 'Acepta los términos y condiciones para continuar.' : undefined}
          />
        </div>

        {error && (
          <div className="mt-4">
            <Notice tone="error" role="alert">
              {error}
            </Notice>
          </div>
        )}

        <div className="mt-7 flex items-center justify-between gap-3">
          <button type="button" className="btn btn-text" onClick={() => signOut()}>
            Salir
          </button>
          <button type="submit" className="btn btn-primary min-h-11 px-6 text-body" disabled={saving}>
            {saving ? 'Guardando…' : 'Aceptar y continuar'}
          </button>
        </div>
      </form>
    </main>
  );
}
