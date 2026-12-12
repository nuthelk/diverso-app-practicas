import type { ReactNode } from 'react';
import Avatar from '@/shared/ui/Avatar';
import Stars from '@/shared/ui/Stars';
import { proseDate } from '@/shared/lib/format';
import type { DisplayedReview } from '@/features/overview/model/reviews';

/**
 * Una reseña de la lista: el viajero (avatar, nombre y estrellas), el plan y cuándo, y lo que escribió. `children` va
 * debajo, en el mismo ítem: la respuesta de la agencia o el botón para responder.
 */
export default function ReviewCard({ review: r, children }: { review: DisplayedReview; children?: ReactNode }) {
  return (
    <li data-review="" className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 border-t border-line px-4.5 py-4 first:border-t-0">
      <Avatar initials={r.name} size={36} tone="auto" />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
          <b className="text-body font-semibold">{r.name}</b> <Stars value={r.stars} className="[&_svg]:size-3.5" />
        </div>
        <p className="text-detail text-ink-3">
          {r.plan} ·{' '}
          <time dateTime={r.date} title={proseDate(r.date)}>
            {r.when}
          </time>
        </p>
        {r.text && <blockquote className="mt-1.5 text-body leading-relaxed text-ink-2">{r.text}</blockquote>}
        {children}
      </div>
    </li>
  );
}
