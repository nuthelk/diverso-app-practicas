import { useId, type Dispatch, type SetStateAction } from 'react';
import ErrorAlert from '@/shared/ui/ErrorAlert';

/**
 * Casillas de autorización (Ley 1581 de 2012). Deben marcarse de forma
 * expresa: no vienen preseleccionadas y cada una enlaza su documento.
 * Si falta una, quien usa el componente pasa el texto del error de esa casilla.
 *
 * `privacy` y `terms` los guarda el padre: llegan con su setter (`setPrivacy`, `setTerms`).
 */
export default function Consent({
  privacy,
  setPrivacy,
  terms,
  setTerms,
  termsDoc = 'terminos-agencias',
  privacyError,
  termsError,
}: {
  privacy: boolean;
  setPrivacy: Dispatch<SetStateAction<boolean>>;
  terms: boolean;
  setTerms: Dispatch<SetStateAction<boolean>>;
  termsDoc?: string;
  privacyError?: string;
  termsError?: string;
}) {
  const uid = useId();

  return (
    <fieldset className="grid gap-3">
      <legend className="sr-only">Autorizaciones</legend>
      <div>
        <label className="flex cursor-pointer items-start gap-2.5 text-detail leading-snug">
          <input
            type="checkbox"
            required
            checked={privacy}
            onChange={(e) => setPrivacy(e.target.checked)}
            className="mt-px size-[18px] shrink-0 accent-primary"
            aria-invalid={privacyError ? 'true' : undefined}
            aria-describedby={privacyError ? `${uid}-privacy` : undefined}
          />
          <span className="text-ink-2">
            Autorizo de manera previa, expresa e informada el tratamiento de mis datos personales según la{' '}
            <a href="#/legal/privacidad" target="_blank" rel="noopener" className="link">
              política de tratamiento de datos<span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>{' '}
            (Ley 1581 de 2012).
          </span>
        </label>
        {privacyError && (
          <ErrorAlert id={`${uid}-privacy`} className="mt-1 ml-7 text-detail">
            {privacyError}
          </ErrorAlert>
        )}
      </div>
      <div>
        <label className="flex cursor-pointer items-start gap-2.5 text-detail leading-snug">
          <input
            type="checkbox"
            required
            checked={terms}
            onChange={(e) => setTerms(e.target.checked)}
            className="mt-px size-[18px] shrink-0 accent-primary"
            aria-invalid={termsError ? 'true' : undefined}
            aria-describedby={termsError ? `${uid}-terms` : undefined}
          />
          <span className="text-ink-2">
            Acepto los{' '}
            <a href={'#/legal/' + termsDoc} target="_blank" rel="noopener" className="link">
              términos y condiciones<span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>
            .
          </span>
        </label>
        {termsError && (
          <ErrorAlert id={`${uid}-terms`} className="mt-1 ml-7 text-detail">
            {termsError}
          </ErrorAlert>
        )}
      </div>
    </fieldset>
  );
}
