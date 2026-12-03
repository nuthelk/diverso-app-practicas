import { useReplyForm } from '../hooks/useReplyForm';
import { replyForDisplay, type ReviewReply } from '../model/replies';
import ReplyForm from './ReplyForm';

/**
 * Debajo de cada reseña: la respuesta de la agencia (con su fecha, «(editada)» y «Editar respuesta») o «Responder»; y,
 * mientras se escribe, el formulario en su lugar. Los botones nombran al viajero para lectores de pantalla: hay uno
 * por reseña.
 */
export default function ReplySection({
  reviewId,
  travelerName,
  reply,
  onSave,
}: {
  reviewId: string;
  /** «Laura V.», o «Viajero» si su cuenta se eliminó: también se le puede responder. */
  travelerName: string;
  reply: ReviewReply | null;
  onSave: (reviewId: string, text: string) => Promise<void>;
}) {
  const form = useReplyForm(reviewId, reply, onSave);

  if (form.open) return <ReplyForm form={form} />;

  if (!reply) {
    return (
      <button ref={form.opener} type="button" className="btn btn-secondary mt-3" onClick={form.start}>
        Responder <span className="sr-only">a {travelerName}</span>
      </button>
    );
  }

  const shown = replyForDisplay(reply);
  return (
    <div ref={form.published} tabIndex={-1} data-reply="" className="mt-3 rounded-leaf-sm bg-fog px-4 pt-3 pb-1">
      <p className="text-detail text-ink-2">
        <b className="text-ink">Respuesta de tu agencia</b> · <time dateTime={shown.date}>{shown.dateText}</time>
        {shown.edited && ' (editada)'}
      </p>{' '}
      <p className="mt-1 leading-snug whitespace-pre-line">{shown.text}</p>{' '}
      <button ref={form.opener} type="button" className="btn btn-text -ml-3" onClick={form.start}>
        Editar respuesta <span className="sr-only">a {travelerName}</span>
      </button>
    </div>
  );
}
