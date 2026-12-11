import { useState } from 'react';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import PageHeader from '@/shared/ui/PageHeader';
import StatusPill from '@/shared/ui/StatusPill';
import { longDay } from '@/features/overview/model/dates';
import CancelDepartureDialog from '@/features/plans/components/CancelDepartureDialog';
import { canCancelDeparture, isCancelled } from '@/features/plans/model/plan';
import { departureTimeText } from '@/features/plan-insights/model/departures';
import { departureStateText, occupancyText, type DepartureSheet } from '../model/departure';
import DepartureActions from './DepartureActions';

/**
 * La cabecera de la salida: volver al plan, «Salida» sobre la fecha y la hora, su estado (Hoy, días que faltan o Cancelada),
 * el punto de encuentro y los cupos, y las acciones. «Cancelar salida» abre el diálogo de «Fechas y cupos»; al cancelar,
 * `onCancelled` recarga la página. Es la vista de pantalla: al imprimir se oculta entera y sale `PrintManifest`.
 */
export default function DepartureHeader({ sheet, now, onCancelled }: { sheet: DepartureSheet; now: Date; onCancelled: () => void }) {
  const { plan, date } = sheet;
  const [cancelling, setCancelling] = useState(false);
  const state = departureStateText(date.fecha, now);

  return (
    <>
      <PageHeader
        back={{ href: `#/planes/${plan.id}`, text: plan.titulo }}
        eyebrow="Salida"
        title={`${longDay(date.fecha)} · ${departureTimeText(plan.hora_salida)}`}
        beside={isCancelled(date) ? <StatusPill status="cancelada" /> : <span className={`pill ${state === 'Hoy' ? 'pill-today' : 'pill-neutral'}`}>{state}</span>}
        context={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {plan.punto_encuentro && (
              <span className="inline-flex items-center gap-1.5">
                <Icon path={ICONS.pin} className="size-4" />
                Punto de encuentro: {plan.punto_encuentro}
              </span>
            )}{' '}
            <span className="inline-flex items-center gap-1.5">
              <Icon path={ICONS.users} className="size-4" />
              {occupancyText(date)}
            </span>
          </span>
        }
        action={<DepartureActions sheet={sheet} canCancel={canCancelDeparture(plan, date, now)} onCancel={() => setCancelling(true)} />}
      />
      {cancelling && (
        <CancelDepartureDialog
          plan={plan}
          planDate={date}
          onClose={() => setCancelling(false)}
          onCancelled={() => {
            setCancelling(false);
            onCancelled();
          }}
        />
      )}
    </>
  );
}
