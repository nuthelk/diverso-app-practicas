import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { notify } from '@/shared/lib/toast';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import { replyErrorMessage } from '../api/reply-errors';
import { validateReply, type ReviewReply } from '../model/replies';

/**
 * El formulario para responder una reseña o editar su respuesta, dentro de su tarjeta. Abre con el texto actual (o
 * vacío) y el foco en el campo; Escape o «Cancelar» cierran sin guardar y devuelven el foco al botón que lo abrió. Al
 * publicar avisa con un toast y el foco va a la respuesta publicada; si el servidor la rechaza, el error queda en el
 * formulario con el texto intacto para reintentar.
 */
export function useReplyForm(
  reviewId: string,
  reply: ReviewReply | null,
  save: (reviewId: string, text: string) => Promise<void>,
) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  // Un doble envío no publica dos veces: el estado tarda un dibujo en deshabilitar el botón.
  const savingRef = useRef(false);
  /** «Responder» o «Editar respuesta»: el botón que abrió el formulario. */
  const opener = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  /** La respuesta ya publicada: recibe el foco al publicar. */
  const published = useRef<HTMLDivElement>(null);
  const afterRender = useAfterRender();

  function start() {
    setDraft(reply?.text ?? '');
    setAttempted(false);
    setError('');
    setOpen(true);
    afterRender(() => field.current?.focus());
  }

  function close() {
    setOpen(false);
    afterRender(() => opener.current?.focus());
  }

  /** Cierra sin guardar; mientras se guarda no (el servidor ya la está recibiendo). */
  function cancel() {
    if (!savingRef.current) close();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLFormElement>) {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    cancel();
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (savingRef.current) return;
    setAttempted(true);
    if (validateReply(draft)) {
      afterRender(() => field.current?.focus());
      return;
    }
    // Guardar el mismo texto la marcaría «editada» sin cambiar nada: se cierra como si se cancelara.
    if (reply && draft.trim() === reply.text) {
      close();
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      await save(reviewId, draft);
      notify(reply ? 'Respuesta actualizada.' : 'Respuesta publicada.');
      setOpen(false);
      afterRender(() => published.current?.focus());
    } catch (err) {
      setError(replyErrorMessage(err));
      // El botón deshabilitado perdió el foco: vuelve a él para reintentar (el error se anuncia como alerta).
      afterRender(() => submitButton.current?.focus());
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return {
    open,
    /** Hay respuesta: el formulario la edita («Guardar cambios»). */
    editing: reply !== null,
    draft,
    setDraft,
    /** Por qué el texto no sirve, solo después de intentar publicarlo (antes manda el contador). */
    validationError: attempted ? validateReply(draft) : undefined,
    saving,
    error,
    opener,
    field,
    submitButton,
    published,
    start,
    cancel,
    handleKeyDown,
    submit,
  };
}

export type ReplyFormState = ReturnType<typeof useReplyForm>;
