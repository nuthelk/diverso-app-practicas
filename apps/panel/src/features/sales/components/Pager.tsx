import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import type { Paged } from '../model/pager';

/**
 * Paginador al pie de una tabla: el tramo que se ve («1–12 de 52») y los botones «anterior» y «siguiente». Con una sola
 * página no se dibuja. Lo usan Ventas y Liquidaciones.
 */
export default function Pager({ paged, onPage }: { paged: Paged<unknown>; onPage: (page: number) => void }) {
  if (paged.pages <= 1) return null;
  return (
    <nav aria-label="Páginas" className="flex items-center justify-between gap-3 border-t border-line px-4.5 py-2.5 text-note text-ink-3">
      <span aria-live="polite">
        {paged.from}–{paged.to} de {paged.total}
      </span>
      <div className="flex gap-1">
        <button
          type="button"
          className="icon-button size-8 disabled:pointer-events-none disabled:opacity-40"
          aria-label="Página anterior"
          disabled={paged.page === 0}
          onClick={() => onPage(paged.page - 1)}
        >
          <Icon path={ICONS['chevron-left']} className="size-4" />
        </button>
        <button
          type="button"
          className="icon-button size-8 disabled:pointer-events-none disabled:opacity-40"
          aria-label="Página siguiente"
          disabled={paged.page >= paged.pages - 1}
          onClick={() => onPage(paged.page + 1)}
        >
          <Icon path={ICONS['chevron-right']} className="size-4" />
        </button>
      </div>
    </nav>
  );
}
