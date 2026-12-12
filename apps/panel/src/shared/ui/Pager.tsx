import { plural } from '@/shared/lib/format';
import type { Paged } from '@/shared/lib/pagination';
import Icon from './Icon';
import { ICONS } from './icons';

/**
 * Paginador al pie de una tabla: el tramo que se ve («1–12 de 52») y los botones «anterior» y «siguiente».
 * Por defecto, con una sola página no se dibuja. Con `detailed` siempre dice el tramo (aunque no haya páginas que
 * pasar) y entre los botones dice «Página 1 de 4». Con `noun` el total lleva el sustantivo («1–7 de 22 reservas»).
 */
export default function Pager({
  paged,
  onPage,
  noun,
  detailed = false,
}: {
  paged: Paged<unknown>;
  /** Pide la página (desde 1); siempre llega dentro del rango. */
  onPage: (page: number) => void;
  /** Singular y plural de lo que se cuenta, p. ej. `['reserva', 'reservas']`. */
  noun?: readonly [one: string, other: string];
  detailed?: boolean;
}) {
  const hasPages = paged.pages > 1;
  if (!hasPages && !detailed) return null;
  const total = noun ? `${paged.total} ${plural(paged.total, noun[0], noun[1])}` : String(paged.total);
  return (
    <nav aria-label="Páginas" className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4.5 py-2.5 text-note text-ink-3">
      <span aria-live="polite">{`${paged.from}–${paged.to} de ${total}`}</span>
      {hasPages && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="icon-button size-8 disabled:pointer-events-none disabled:opacity-40"
            aria-label="Página anterior"
            disabled={paged.page <= 1}
            onClick={() => onPage(paged.page - 1)}
          >
            <Icon path={ICONS['chevron-left']} className="size-4" />
          </button>
          {detailed && <span className="px-1.5">{`Página ${paged.page} de ${paged.pages}`}</span>}
          <button
            type="button"
            className="icon-button size-8 disabled:pointer-events-none disabled:opacity-40"
            aria-label="Página siguiente"
            disabled={paged.page >= paged.pages}
            onClick={() => onPage(paged.page + 1)}
          >
            <Icon path={ICONS['chevron-right']} className="size-4" />
          </button>
        </div>
      )}
    </nav>
  );
}
