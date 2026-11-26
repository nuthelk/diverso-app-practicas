import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import Card from '@/shared/ui/Card';
import Empty from '@/shared/ui/Empty';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import ResenaItem from '@/features/resumen/components/ResenaItem';
import { resenasParaMostrar } from '@/features/resumen/model/resenas';
import { useReviews } from '../hooks/useReviews';

/** Todas las reseñas de los planes de la agencia, la más nueva primero, de a 20 con «Cargar más». */
export default function ReviewsPage() {
  const { loading, error, reviews, hasMore, loadingMore, loadMoreError, list, reload, loadMore } = useReviews();

  if (loading) return <PageSkeleton width={820} rows={4} className="h-24" />;

  const shown = resenasParaMostrar(reviews);

  return (
    <Page width={820}>
      <PageHeader
        title="Reseñas"
        back={{ href: '#/dashboard', text: 'Resumen' }}
        context="Lo que escriben tus viajeros sobre tus planes, de la más nueva a la más antigua."
      />

      {error ? (
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <ErrorAlert>{error}</ErrorAlert>
          <button type="button" className="btn btn-secundario btn-chico" onClick={reload}>
            Reintentar
          </button>
        </div>
      ) : reviews.length === 0 ? (
        <div className="mt-6 tarjeta">
          <Empty icon="info" title="Aún no tienes reseñas" message="Aparecerán aquí cuando tus viajeros las escriban." />
        </div>
      ) : (
        <>
          <div className="mt-6">
            <Card label="Todas las reseñas">
              <ul className="grid gap-3" aria-busy={loadingMore} ref={list}>
                {shown.map((r) => (
                  <ResenaItem key={r.id} resena={r} />
                ))}
              </ul>
            </Card>
          </div>

          {loadMoreError ? (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <ErrorAlert>{loadMoreError}</ErrorAlert>
              <button type="button" className="btn btn-secundario btn-chico" onClick={loadMore}>
                Reintentar
              </button>
            </div>
          ) : (
            hasMore && (
              <div className="mt-4 flex justify-center">
                <button type="button" className="btn btn-secundario" onClick={loadMore} disabled={loadingMore}>
                  {loadingMore ? 'Cargando…' : 'Cargar más'}
                </button>
              </div>
            )
          )}
        </>
      )}
    </Page>
  );
}
