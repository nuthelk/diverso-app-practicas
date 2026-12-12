import Skeleton from '@/shared/ui/Skeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Empty from '@/shared/ui/Empty';
import AdminShell from '../components/AdminShell';
import AdvancesByAgency from '../components/AdvancesByAgency';
import AgencyFilters from '../components/AgencyFilters';
import AgencyCard from '../components/AgencyCard';
import AgencyQueue from '../components/AgencyQueue';
import { useAdminAgencies } from '../hooks/useAdminAgencies';
import { useAgencyAdvances } from '../hooks/useAgencyAdvances';

/**
 * Verificación de agencias (rol administrador): la cola a la izquierda, la ficha de la agencia elegida a la derecha y,
 * debajo, los anticipos por agencia. Contenedor: el estado vive en `useAdminAgencies` y `useAgencyAdvances`.
 */
export default function AdminAgenciesPage() {
  const v = useAdminAgencies();
  const advances = useAgencyAdvances();
  const selected = v.selected;

  return (
    <AdminShell active="agencies">
      <Page>
        <PageHeader
          title="Verificación de agencias"
          context={
            <>
              Contrasta el RNT en el registro oficial y la matrícula en la Cámara de Comercio antes de aprobar. Una agencia
              solo vende mientras su RNT esté vigente; si cambia su RNT o su matrícula vuelve automáticamente a esta cola.
            </>
          }
          action={
            <AgencyFilters
              filter={v.filter}
              counts={v.counts}
              search={v.search}
              setSearch={v.setSearch}
              onChoose={v.chooseFilter}
            />
          }
        />

        {v.loading ? (
          <div className="mt-5 grid gap-4 lg:grid-cols-12" role="status" aria-label="Cargando">
            <Skeleton className="h-72 rounded-card lg:col-span-7" />
            <Skeleton className="h-72 rounded-card lg:col-span-5" />
          </div>
        ) : v.error ? (
          <Empty
            icon="offline"
            title="No pudimos cargar las agencias"
            message={v.error}
            action={
              <button className="btn btn-secondary" onClick={v.reload}>
                Reintentar
              </button>
            }
          />
        ) : (
          <>
            {selected ? (
              <div className="mt-5 grid items-start gap-4 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <AgencyQueue agencies={v.visible} filter={v.filter} selectedId={selected.id} onSelect={v.select} />
                </div>
                <div className="lg:col-span-5">
                  <AgencyCard
                    agency={selected}
                    action={v.action?.agency.id === selected.id ? v.action.type : null}
                    historyOpen={v.openHistory === selected.id}
                    history={v.history}
                    validityDate={v.validityDate}
                    setValidityDate={v.setValidityDate}
                    reason={v.reason}
                    setReason={v.setReason}
                    confirmed={v.confirmed}
                    setConfirmed={v.setConfirmed}
                    processing={v.processing}
                    actionError={v.actionError}
                    onOpen={(type) => v.open(type, selected)}
                    onCancel={v.cancel}
                    onExecute={v.execute}
                    onHistory={() => v.toggleHistory(selected)}
                  />
                </div>
              </div>
            ) : (
              <Empty
                icon="check"
                title="Nada pendiente aquí"
                message={v.filter === 'pending' ? 'No hay agencias esperando verificación.' : 'No hay agencias en esta categoría.'}
              />
            )}

            <div className="mt-4">
              <AdvancesByAgency
                agencies={v.verified}
                loading={advances.loading}
                error={advances.error}
                accountOf={advances.accountOf}
                advancedTo={advances.advancedTo}
                onRetry={advances.reload}
              />
            </div>
          </>
        )}
      </Page>
    </AdminShell>
  );
}
