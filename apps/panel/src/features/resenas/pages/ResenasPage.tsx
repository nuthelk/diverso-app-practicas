import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import Card from '@/shared/ui/Card';
import Empty from '@/shared/ui/Empty';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import ResenaItem from '@/features/resumen/components/ResenaItem';
import { resenasParaMostrar } from '@/features/resumen/model/resenas';
import { useResenas } from '../hooks/useResenas';

/** Todas las reseñas de los planes de la agencia, la más nueva primero, de a 20 con «Cargar más». */
export default function ResenasPage() {
  const { cargando, error, resenas, hayMas, cargandoMas, errorMas, lista, recargar, cargarMas } = useResenas();

  if (cargando) return <PageSkeleton width={820} rows={4} className="h-24" />;

  const mostradas = resenasParaMostrar(resenas);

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
          <button type="button" className="btn btn-secundario btn-chico" onClick={recargar}>
            Reintentar
          </button>
        </div>
      ) : resenas.length === 0 ? (
        <div className="mt-6 tarjeta">
          <Empty icon="info" title="Aún no tienes reseñas" message="Aparecerán aquí cuando tus viajeros las escriban." />
        </div>
      ) : (
        <>
          <div className="mt-6">
            <Card label="Todas las reseñas">
              <ul className="grid gap-3" aria-busy={cargandoMas} ref={lista}>
                {mostradas.map((r) => (
                  <ResenaItem key={r.id} resena={r} />
                ))}
              </ul>
            </Card>
          </div>

          {errorMas ? (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <ErrorAlert>{errorMas}</ErrorAlert>
              <button type="button" className="btn btn-secundario btn-chico" onClick={cargarMas}>
                Reintentar
              </button>
            </div>
          ) : (
            hayMas && (
              <div className="mt-4 flex justify-center">
                <button type="button" className="btn btn-secundario" onClick={cargarMas} disabled={cargandoMas}>
                  {cargandoMas ? 'Cargando…' : 'Cargar más'}
                </button>
              </div>
            )
          )}
        </>
      )}
    </Page>
  );
}
