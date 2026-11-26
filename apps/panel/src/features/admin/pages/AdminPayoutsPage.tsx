import Skeleton from '@/shared/ui/Skeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Empty from '@/shared/ui/Empty';
import AdminHeader from '../components/AdminHeader';
import AgencyAdvances from '../components/AgencyAdvances';
import ConfirmPayout from '../components/ConfirmPayout';
import SettlementFilters from '../components/SettlementFilters';
import SettlementGenerator from '../components/SettlementGenerator';
import SettlementCard from '../components/SettlementCard';
import { useAdminPayouts } from '../hooks/useAdminPayouts';

/** Dispersiones de prueba (rol administrador). Contenedor: el estado vive en `useAdminDispersiones`. */
export default function AdminPayoutsPage() {
  const d = useAdminPayouts();
  const toConfirm = d.toConfirm;

  return (
    <>
      <AdminHeader active="payouts" />

      <main id="principal" tabIndex={-1} className="outline-none">
        <Page>
          <PageHeader
            title="Dispersiones de prueba"
            context={
              <>
                Las liquidaciones de la semana se generan solas los lunes por la mañana y los anticipos, cada hora. Aquí puedes
                generarlos a mano, registrar la dispersión de prueba y bloquear el anticipo de una agencia.
              </>
            }
          />

          <SettlementGenerator
            week={d.week}
            setWeek={d.setWeek}
            generating={d.generating}
            onGenerateWeek={d.generateWeek}
            onAdvances={d.advancesNow}
          />

          <SettlementFilters filter={d.filter} counts={d.counts} onChoose={d.setFilter} />

          {d.loading ? (
            <div className="mt-4 space-y-3" role="status" aria-label="Cargando">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-28 rounded-hoja-chica" />
              ))}
            </div>
          ) : d.error ? (
            <Empty
              icon="offline"
              title="No pudimos cargar las liquidaciones"
              message={d.error}
              action={
                <button className="btn btn-secundario" onClick={d.reload}>
                  Reintentar
                </button>
              }
            />
          ) : d.visible.length === 0 ? (
            <Empty icon="receipt" title="Nada por aquí" message="No hay liquidaciones en esta categoría. Genera la semana o los anticipos." />
          ) : (
            <ul className="mt-4 grid items-start gap-5 ancho:grid-cols-2">
              {d.visible.map((l) => (
                <SettlementCard
                  key={l.id}
                  settlement={l}
                  account={d.accountOf(l.agency_id)}
                  expanded={d.expanded === l.id}
                  items={d.items}
                  onExecute={() => d.askConfirmation(l)}
                  onItems={() => d.toggleItems(l)}
                />
              ))}
            </ul>
          )}

          {!d.loading && !d.error && <AgencyAdvances agencies={d.verified} accountOf={d.accountOf} onToggle={d.toggleBlock} />}
        </Page>
      </main>

      {toConfirm && (
        <ConfirmPayout
          settlement={toConfirm}
          account={d.accountOf(toConfirm.agency_id)}
          executing={d.executing}
          error={d.actionError}
          onCancel={d.cancelConfirmation}
          onConfirm={() => d.execute(toConfirm)}
        />
      )}
    </>
  );
}
