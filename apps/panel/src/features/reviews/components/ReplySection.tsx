import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { useReplyForm } from '../hooks/useReplyForm';
import { replyForDisplay, type ReviewReply } from '../model/replies';
import ReplyForm from './ReplyForm';

/**
 * Debajo de cada reseña: la respuesta de la agencia (bloque «Tu respuesta» con su fecha, «(editada)» y «Editar») o
 * «Responder»; y, mientras se escribe, el formulario en su lugar. Los botones nombran al viajero para lectores de
 * pantalla: hay uno por reseña.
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
      <button ref={form.opener} type="button" className="btn btn-secondary btn-sm mt-2.5" onClick={form.start}>
        <Icon path={ICONS.reply} className="size-4" />
        Responder <span className="sr-only">a {travelerName}</span>
      </button>
    );
  }

  const shown = replyForDisplay(reply);
  return (
    <div
      ref={form.published}
      tabIndex={-1}
      data-reply=""
      className="mt-3 ml-1 rounded-r-soft border-l-2 border-line-strong bg-surface-2 py-2.5 pr-3 pl-3.5 outline-none"
    >
      <div className="mb-0.5 flex items-center justify-between gap-2 text-detail">
        <p className="inline-flex flex-wrap items-center gap-x-1.5">
          <Icon path={ICONS.reply} className="size-3.5" />
          <b className="font-semibold">Tu respuesta</b>{' '}
          <span className="text-ink-3">
            · <time dateTime={shown.date}>{shown.dateText}</time>
            {shown.edited && ' (editada)'}
          </span>
        </p>{' '}
        <button ref={form.opener} type="button" className="btn btn-text btn-sm" onClick={form.start}>
          <Icon path={ICONS.pencil} className="size-3.5" />
          Editar <span className="sr-only">respuesta a {travelerName}</span>
        </button>
      </div>
      <p className="text-detail leading-normal whitespace-pre-line text-ink-2">{shown.text}</p>
    </div>
  );
}
