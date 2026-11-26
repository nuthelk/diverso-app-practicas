import Dialogo from './Dialogo';
import { answer, usePending, type Question } from '@/shared/lib/confirm';

/** Un número por pregunta: la `key` que rehace el diálogo cuando una pregunta nueva reemplaza a otra. */
const ids = new WeakMap<Question, number>();
let siguiente = 0;
const idDe = (p: Question) => {
  if (!ids.has(p)) ids.set(p, ++siguiente);
  return ids.get(p)!;
};

/** Se monta una vez en el layout raíz y dibuja la pregunta de `confirmar()` mientras haya una pendiente. */
export default function DialogoConfirmar() {
  const { question: p } = usePending();
  if (!p) return null;
  return (
    <Dialogo
      key={idDe(p)}
      abierto
      rol="alertdialog"
      titulo={p.title}
      descripcion={p.message}
      oncerrar={() => answer(false)}
      pie={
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
