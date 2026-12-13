import { useId, useState } from 'react';
import Card from '@/shared/ui/Card';
import Chips from '@/shared/ui/Chips';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import {
  arrivalCounts,
  checkinNotice,
  totalsText,
  visibleBookings,
  type ArrivalFilter,
  type Attendance,
  type CheckinWindow,
  type DepartureSheet,
  type DepartureTotals,
} from '../model/departure';
import TravelersTable from './TravelersTable';

/** Qué se ve en la lista sin filas: nadie reservó, la búsqueda no encuentra a nadie o el filtro no deja ninguna reserva. */
function emptyText(total: number, query: string, filter: ArrivalFilter): string {
  if (total === 0) return 'Todavía nadie reserva esta salida.';
  if (query.trim()) return 'Ningún viajero coincide con la búsqueda.';
  return filter === 'arrived' ? 'Todavía no ha llegado nadie.' : 'Ya llegaron todos.';
}

/**
 * «Lista de viajeros»: la búsqueda, el filtro «Todos / Llegaron / Faltan» con las personas de cada uno, la tabla con el
 * check-in de cada persona y, al pie, las cifras y la nota de los datos compartidos. Es la vista de pantalla: lo que se
 * imprime es `PrintManifest`.
 */
export default function TravelersCard({
  sheet,
  totals,
  checkin,
  saving,
  failures,
  onRecord,
  onRecordAll,
}: {
  sheet: DepartureSheet;
  totals: DepartureTotals;
  /** La ventana del check-in: solo con `open` se puede registrar. */
  checkin: CheckinWindow;
  /** Las claves (`seatKey`) de los cupos que se están guardando y de los que fallaron, con su motivo. */
  saving: ReadonlySet<string>;
  failures: Readonly<Record<string, string>>;
  onRecord: (bookingId: string, order: number, attendance: Attendance) => void;
  onRecordAll: (bookingId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ArrivalFilter>('all');
  const noticeId = useId();
  const reason = checkinNotice(checkin);
  const counts = arrivalCounts(sheet.bookings);
  const shown = visibleBookings(sheet.bookings, filter, query);

  return (
    <Card label="Lista de viajeros" flush>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4.5 py-3.5">
        <div className="min-w-0 flex-1 basis-[280px]">
          <div className="flex items-center gap-2">
            <h2 className="font-sans text-body font-semibold">Lista de viajeros</h2>
            <span className="figure rounded-pill bg-sunken px-2 py-0.5 text-note font-semibold text-ink-3">{counts.all}</span>
          </div>
          <p className="text-detail text-ink-3">
            Esta página muestra los datos completos solo de reservas pagadas. Las pendientes de pago muestran solo el nombre corto y no entran en
            la lista del seguro.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-60 max-w-full">
            <Icon path={ICONS.search} className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
            <input
              type="search"
              aria-label="Buscar viajero"
              placeholder="Buscar viajero"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="field min-h-9 pl-9"
            />
          </div>
          <Chips
            label="Qué viajeros ver"
            size="sm"
            value={filter}
            onChange={(value) => setFilter(value as ArrivalFilter)}
            options={[
              { value: 'all', label: 'Todos', count: counts.all },
              { value: 'arrived', label: 'Llegaron', count: counts.arrived },
              { value: 'missing', label: 'Faltan', count: counts.missing },
            ]}
          />
        </div>
      </div>
      {reason && (
        <p id={noticeId} className="border-t border-line px-4.5 py-2.5 text-detail text-ink-2">
          {reason}
        </p>
      )}
      <TravelersTable
        sheet={sheet}
        bookings={shown}
        checkin={checkin}
        saving={saving}
        failures={failures}
        noticeId={noticeId}
        empty={emptyText(sheet.bookings.length, query, filter)}
        onRecord={onRecord}
        onRecordAll={onRecordAll}
      />
      <p data-testid="departure-totals" aria-live="polite" className="figure border-t border-line bg-surface-2 px-4.5 py-2.5 text-detail">
        {totalsText(totals, checkin)}
      </p>
      <p className="flex items-center gap-2 border-t border-line px-4.5 py-2.5 text-detail text-ink-3">
        <Icon path={ICONS.shield} className="size-[18px] text-primary" />
        Datos compartidos para operar el viaje y el seguro (Ley 1581).
      </p>
    </Card>
  );
}
