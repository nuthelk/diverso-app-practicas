import Dialog from './Dialog';
import { answer, usePending, type Question } from '@/shared/lib/confirm';

/** Un número por pregunta: la `key` que rehace el diálogo cuando una pregunta nueva reemplaza a otra. */
const ids = new WeakMap<Question, number>();
let lastId = 0;
const idOf = (p: Question) => {
  if (!ids.has(p)) ids.set(p, ++lastId);
  return ids.get(p)!;
};

/** Se monta una vez en el layout raíz y dibuja la pregunta de `confirm()` mientras haya una pendiente. */
export default function ConfirmDialog() {
  const { question: p } = usePending();
  if (!p) return null;
  return (
    <Dialog
      key={idOf(p)}
      open
      role="alertdialog"
      title={p.title}
      description={p.message}
      onClose={() => answer(false)}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secundario"
            data-autofocus={p.danger ? '' : undefined}
            onClick={() => answer(false)}
          >
            {p.cancelLabel ?? 'Cancelar'}
          </button>{' '}
          <button
            type="button"
            className={`btn ${p.danger ? 'btn-urgente' : 'btn-primario'}`}
            data-autofocus={p.danger ? undefined : ''}
            onClick={() => answer(true)}
          >
            {p.confirmLabel ?? 'Confirmar'}
          </button>
        </>
      }
    />
  );
}
