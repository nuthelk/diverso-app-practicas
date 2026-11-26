import Skeleton from '@/shared/ui/Skeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Empty from '@/shared/ui/Empty';
import AdminHeader from '../components/AdminHeader';
import AgencyFilters from '../components/AgencyFilters';
import AgencyCard from '../components/AgencyCard';
import { useAdminAgencies } from '../hooks/useAdminAgencies';

/** Verificación de agencias (rol administrador). Contenedor: el estado vive en `useAdminAgencias`. */
export default function AdminAgenciesPage() {
  const v = useAdminAgencies();

  return (
    <>
      <AdminHeader active="agencies" />

      <main id="principal" tabIndex={-1} className="outline-none">
        <Page>
          <PageHeader
            title="Verificación de agencias"
            context={
              <>
                Contrasta el RNT en el registro oficial y la matrícula en la Cámara de Comercio antes de aprobar. Una agencia
                solo vende mientras su RNT esté vigente; si cambia su RNT o su matrícula vuelve automáticamente a esta cola.
              </>
            }
          />

          <AgencyFilters
            filter={v.filter}
            counts={v.counts}
            search={v.search}
            setSearch={v.setSearch}
            onChoose={v.chooseFilter}
          />

          {v.loading ? (
            <div className="mt-6 space-y-3" role="status" aria-label="Cargando">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-36 rounded-hoja-chica" />
              ))}
            </div>
          ) : v.error ? (
            <Empty
              icon="offline"
              title="No pudimos cargar las agencias"
              message={v.error}
              action={
                <button className="btn btn-secundario" onClick={v.reload}>
                  Reintentar
                </button>
              }
            />
          ) : v.visible.length === 0 ? (
            <Empty
              icon="check"
              title="Nada pendiente aquí"
              message={v.filter === 'pending' ? 'No hay agencias esperando verificación.' : 'No hay agencias en esta categoría.'}
            />
          ) : (
            <ul className="mt-6 grid items-start gap-5 ancho:grid-cols-2">
              {v.visible.map((a) => (
                <AgencyCard
                  key={a.id}
                  agency={a}
                  action={v.action?.agency.id === a.id ? v.action.type : null}
                  historyOpen={v.openHistory === a.id}
                  history={v.history}
                  validityDate={v.validityDate}
                  setValidityDate={v.setValidityDate}
                  reason={v.reason}
                  setReason={v.setReason}
                  confirmed={v.confirmed}
                  setConfirmed={v.setConfirmed}
                  processing={v.processing}
                  actionError={v.actionError}
                  onOpen={(type) => v.open(type, a)}
                  onCancel={v.cancel}
                  onExecute={v.execute}
                  onHistory={() => v.toggleHistory(a)}
                />
              ))}
            </ul>
          )}
        </Page>
      </main>
    </>
  );
}
