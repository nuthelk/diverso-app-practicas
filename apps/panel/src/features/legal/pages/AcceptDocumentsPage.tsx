import Logo from '@/shared/ui/Logo';
import ErrorAlert from '@/shared/ui/ErrorAlert';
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
    <main className="grid min-h-screen place-items-center bg-niebla px-6 py-12">
      <form ref={form} className="tarjeta aparecer w-full max-w-lg p-6 sm:p-8" onSubmit={accept} noValidate>
        <Logo size={36} className="text-helecho" />
        <h1 className="mt-4 text-pagina">Antes de continuar</h1>
        <p className="mt-2 text-cuerpo text-tinta-2">
          Actualizamos nuestros documentos legales. Necesitamos tu autorización expresa para seguir tratando los datos de tu
          cuenta. Léelos con los enlaces de cada casilla.
        </p>

        <div className="mt-6">
          <Consent
            privacy={privacy}
            setPrivacy={setPrivacy}
            terms={terms}
            setTerms={setTerms}
            privacyError={attempted && !privacy ? 'Marca la autorización de datos para continuar.' : undefined}
            termsError={attempted && !terms ? 'Acepta los términos y condiciones para continuar.' : undefined}
          />
        </div>

        {error && <ErrorAlert className="mt-4">{error}</ErrorAlert>}

        <div className="mt-7 flex items-center justify-between gap-3">
          <button type="button" className="btn btn-secundario" onClick={() => signOut()}>
            Salir
          </button>
          <button type="submit" className="btn btn-primario" disabled={saving}>
            {saving ? 'Guardando…' : 'Aceptar y continuar'}
          </button>
        </div>
      </form>
    </main>
  );
}
