import { useId } from 'react';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Field from '@/shared/ui/Field';
import Spinner from '@/shared/ui/Spinner';
import { REPLY_MAX_LENGTH, replyCounter, replyLimitNotice } from '../model/replies';
import type { ReplyFormState } from '../hooks/useReplyForm';

/**
 * El formulario en línea para responder una reseña (o editar la respuesta): el campo con su contador, la explicación de
 * que la respuesta es pública y no se borra, y el error del servidor si lo hubo.
 */
export default function ReplyForm({ form: f }: { form: ReplyFormState }) {
  const uid = useId();
  const helpId = `${uid}-help`;
  const counterId = `${uid}-counter`;

  return (
    <form className="mt-3 rounded-card bg-canvas px-4 py-3" onSubmit={f.submit} onKeyDown={f.handleKeyDown} noValidate>
      <Field
        label="Tu respuesta"
        error={f.validationError}
        control={(attrs) => (
          <textarea
            {...attrs}
            ref={f.field}
            aria-describedby={[attrs['aria-describedby'], helpId, counterId].filter(Boolean).join(' ')}
            rows={4}
            required
            maxLength={REPLY_MAX_LENGTH}
            value={f.draft}
            onChange={(e) => f.setDraft(e.target.value)}
            className="field resize-y"
          ></textarea>
        )}
      />{' '}
      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-detail text-ink-2">
        <p id={helpId}>Los viajeros verán tu respuesta debajo de la reseña. Puedes editarla, pero no borrarla.</p>{' '}
        <p id={counterId} className="figure ml-auto whitespace-nowrap">
          {replyCounter(f.draft)}
        </p>
      </div>
      {/* El contador cambia en cada tecla: solo se anuncia el tope. */}
      <p className="sr-only" aria-live="polite">
        {replyLimitNotice(f.draft)}
      </p>

      {f.error && <ErrorAlert className="mt-3 text-detail">{f.error}</ErrorAlert>}

      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn btn-secondary" onClick={f.cancel} disabled={f.saving}>
          Cancelar
        </button>{' '}
        <button ref={f.submitButton} type="submit" className="btn btn-primary" disabled={f.saving}>
          {f.saving ? (
            <>
              <Spinner className="size-4 motion-reduce:animate-none" />
              {f.editing ? 'Guardando…' : 'Publicando…'}
            </>
          ) : f.editing ? (
            'Guardar cambios'
          ) : (
            'Publicar respuesta'
          )}
        </button>
      </div>
    </form>
  );
}
