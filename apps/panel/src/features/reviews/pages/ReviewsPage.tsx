import { useState } from 'react';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import Card from '@/shared/ui/Card';
import Empty from '@/shared/ui/Empty';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Skeleton from '@/shared/ui/Skeleton';
import { reviewsForDisplay } from '@/features/overview/model/reviews';
import ReplySection from '../components/ReplySection';
import ReviewCard from '../components/ReviewCard';
import ReviewsFilters from '../components/ReviewsFilters';
import ReviewsSummaryCard from '../components/ReviewsSummaryCard';
import { useReviews } from '../hooks/useReviews';
import { useReviewsSummary } from '../hooks/useReviewsSummary';
import { filterReviews, knownTotal, shownLabel, type ReplyFilter } from '../model/summary';

/**
 * Todas las reseñas de los planes de la agencia, la más nueva primero, de a 20 con «Cargar más reseñas». A la izquierda,
 * la calificación general; a la derecha, la lista con sus filtros (plan y «Sin responder») y, debajo de cada reseña, la
 * respuesta pública de la agencia o «Responder». Los filtros miran las reseñas ya cargadas.
 */
export default function ReviewsPage() {
  const { loading, error, reviews, hasMore, loadingMore, loadMoreError, list, reload, loadMore, saveReply } = useReviews();
  const { loading: summaryLoading, error: summaryError, summary, reload: reloadSummary } = useReviewsSummary();
  const [plan, setPlan] = useState<string | null>(null);
  const [reply, setReply] = useState<ReplyFilter>('all');

  if (loading) return <PageSkeleton rows={4} className="h-24" />;

  const filters = { plan, reply };
  const visible = filterReviews(reviews, filters);
  const shown = reviewsForDisplay(visible);
  const total = summary ? knownTotal(summary, filters) : null;

  return (
    <Page>
      <PageHeader
        title="Reseñas"
        context="Lo que escriben tus viajeros sobre tus planes, de la más nueva a la más antigua."
        action={!error && reviews.length > 0 && <ReviewsFilters summary={summary} plan={plan} reply={reply} onPlan={setPlan} onReply={setReply} />}
      />

      {error ? (
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <ErrorAlert>{error}</ErrorAlert>
          <button type="button" className="btn btn-secondary btn-sm" onClick={reload}>
            Reintentar
          </button>
        </div>
      ) : reviews.length === 0 ? (
        <div className="mt-6 card">
          <Empty icon="info" title="Aún no tienes reseñas" message="Aparecerán aquí cuando tus viajeros las escriban." />
        </div>
      ) : (
        <div className="mt-5 grid items-start gap-4 lg:grid-cols-12">
          <div className="lg:sticky lg:top-4 lg:col-span-4">
            {summary ? (
              <ReviewsSummaryCard summary={summary} />
            ) : summaryLoading ? (
              <div role="status" aria-label="Cargando la calificación general">
                <Skeleton className="h-80 rounded-card" />
              </div>
            ) : summaryError ? (
              <Card title="Calificación general">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <ErrorAlert>{summaryError}</ErrorAlert>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={reloadSummary}>
                    Reintentar
                  </button>
                </div>
              </Card>
            ) : null}
          </div>

          <div className="lg:col-span-8">
            <Card
              title="Reseñas"
              flush
              action={
                <span className="rounded-pill bg-sunken px-2 py-px text-note font-semibold text-ink-3 tabular-nums">{total ?? visible.length}</span>
              }
            >
              {visible.length === 0 ? (
                <Empty
                  icon="info"
                  title="Ninguna reseña cumple los filtros"
                  message={hasMore ? 'Prueba con otro filtro o carga más reseñas.' : 'Prueba con otro filtro.'}
                />
              ) : (
                <ul aria-busy={loadingMore} ref={list}>
                  {visible.map((review, i) => (
                    <ReviewCard key={review.id} review={shown[i]}>
                      <ReplySection reviewId={review.id} travelerName={shown[i].name} reply={review.reply} onSave={saveReply} />
                    </ReviewCard>
                  ))}
                </ul>
              )}

              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line px-4.5 py-2.5 text-detail text-ink-3">
                <span>{shownLabel(visible.length, total, hasMore)}</span>
                {loadMoreError ? (
                  <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <ErrorAlert>{loadMoreError}</ErrorAlert>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={loadMore}>
                      Reintentar
                    </button>
                  </span>
                ) : (
                  hasMore && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={loadMore} disabled={loadingMore}>
                      {loadingMore ? 'Cargando…' : 'Cargar más reseñas'}
                    </button>
                  )
                )}
              </div>
            </Card>
          </div>
        </div>
      )}
    </Page>
  );
}
