import Chips from '@/shared/ui/Chips';
import Select from '@/shared/ui/Select';
import type { ReplyFilter, ReviewsSummary } from '../model/summary';
import { replyCounts } from '../model/summary';

const REPLY_OPTIONS: { value: ReplyFilter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'unanswered', label: 'Sin responder' },
  { value: 'answered', label: 'Respondidas' },
];

/** Todos los planes se elige con el valor vacío: ningún plan se llama así. */
const ALL_PLANS = '';

/**
 * Los filtros de la página de reseñas: el plan («Todos los planes» o uno con reseñas) y «Todas / Sin responder n /
 * Respondidas». Los números salen del resumen; sin él (cargando o con error) los filtros se ven sin número.
 */
export default function ReviewsFilters({
  summary,
  plan,
  reply,
  onPlan,
  onReply,
}: {
  summary: ReviewsSummary | null;
  /** El título del plan elegido, o null para todos. */
  plan: string | null;
  reply: ReplyFilter;
  onPlan: (plan: string | null) => void;
  onReply: (reply: ReplyFilter) => void;
}) {
  const unanswered = summary ? replyCounts(summary).unanswered : 0;
  const planOptions = [
    { value: ALL_PLANS, label: 'Todos los planes' },
    ...(summary?.plans ?? []).map((p) => ({ value: p.title, label: p.title })),
  ];
  // Sin resumen (error) los planes no se conocen: el plan elegido se sigue mostrando.
  if (plan !== null && !planOptions.some((o) => o.value === plan)) planOptions.push({ value: plan, label: plan });

  return (
    <>
      <Select
        label="Filtrar reseñas por plan"
        className="w-full sm:w-52"
        options={planOptions}
        value={plan ?? ALL_PLANS}
        onChange={(value) => onPlan(value === ALL_PLANS ? null : value)}
      />
      <Chips
        label="Qué reseñas ver"
        options={REPLY_OPTIONS.map((o) => ({ ...o, count: o.value === 'unanswered' && unanswered > 0 ? unanswered : undefined }))}
        value={reply}
        onChange={(value) => onReply(value as ReplyFilter)}
      />
    </>
  );
}
