import { useCallback, useRef, useState } from 'react';
import { listAttendees } from '../api/overview.api';
import { bookingsByDate, type AttendeesStatus, type DepartureBooking } from '../model/attendees';

export type DepartureAttendees = { status: AttendeesStatus; bookings: DepartureBooking[] };

/**
 * «Quiénes van» de cada salida, pedido al abrir su fila. La tabla (`PeriodDepartures`) es presentacional: el
 * contenedor (la página) le pasa el estado y la función que lo pide.
 * Solo vale la última petición de cada salida: si se cierra y se reabre, la respuesta vieja se descarta.
 */
export function useAttendees(): { attendees: Record<string, DepartureAttendees>; loadAttendees: (id: string) => void } {
  const [attendees, setAttendees] = useState<Record<string, DepartureAttendees>>({});
  const requests = useRef<Record<string, number>>({});

  const loadAttendees = useCallback(async (id: string) => {
    const own = (requests.current[id] = (requests.current[id] ?? 0) + 1);
    setAttendees((q) => ({ ...q, [id]: { status: 'loading', bookings: [] } }));
    try {
      const rows = await listAttendees([id]);
      if (own === requests.current[id]) setAttendees((q) => ({ ...q, [id]: { status: 'ok', bookings: bookingsByDate(rows).get(id) ?? [] } }));
    } catch {
      if (own === requests.current[id]) setAttendees((q) => ({ ...q, [id]: { status: 'error', bookings: [] } }));
    }
  }, []);

  return { attendees, loadAttendees };
}
