import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { useLiveRefresh } from '@/shared/lib/useLiveRefresh';
import { departureSheet, recordAllArrived, recordAttendance } from '../api/departures.api';
import { canMarkAll, seatKey, withAttendance, type Attendance, type DepartureSheet, type SeatMark } from '../model/departure';

/**
 * La salida, su plan y sus reservas, y el check-in de cada persona. Solo la primera carga y `retry` muestran los
 * marcadores (`loading`); la recarga al volver a la ventana o con «Actualizar datos» no parpadea. `data` es null si la
 * salida no existe o no es de la agencia.
 *
 * `record` guarda la llegada de una persona (su cupo) y `recordAll` la de todas las de una reserva, viéndose el cambio al
 * instante: si la base lo rechaza, cada cupo vuelve al valor que tenía (o que trajo una recarga mientras guardaba) y
 * `failures` trae el motivo. Una sola petición a la vez por cupo (`saving`, con las claves de `seatKey`): mientras uno
 * guarda, otro cambio de ese cupo se ignora; los demás cupos de la reserva sí se pueden cambiar (la base los pone en fila).
 *
 * Una recarga en silencio trae todo menos la llegada de un cupo que se guardó o se está guardando desde que la recarga
 * empezó: esa lectura pudo ser anterior al guardado, así que manda lo que se ve aquí.
 */
export function useDeparture(planDateId: string): {
  loading: boolean;
  error: string;
  data: DepartureSheet | null;
  retry: () => void;
  /** Vuelve a leer la salida sin marcadores (al cancelarla desde aquí). */
  reload: () => Promise<void>;
  record: (bookingId: string, order: number, attendance: Attendance) => Promise<void>;
  recordAll: (bookingId: string) => Promise<void>;
  saving: ReadonlySet<string>;
  failures: Readonly<Record<string, string>>;
} {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<DepartureSheet | null>(null);
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [failures, setFailures] = useState<Readonly<Record<string, string>>>({});
  // Número de la carga más reciente: la respuesta de una anterior (o llegada tras desmontar) se ignora.
  const latest = useRef(0);
  // Los cupos con una petición en curso; a diferencia de `saving`, se lee al instante, sin esperar al render.
  const inFlight = useRef(new Set<string>());
  // Cada inicio o fin de un guardado toma el número siguiente, y cada cupo recuerda el de su último guardado.
  const writes = useRef(0);
  const lastWrite = useRef(new Map<string, number>());
  // Lo que esta pantalla escribió en cada cupo guardado (lo que vale sobre una recarga) y, mientras guarda, a qué valor
  // vuelve si la base lo rechaza.
  const written = useRef(new Map<string, SeatMark>());
  const rollbackTo = useRef(new Map<string, SeatMark>());

  const reload = useCallback(async () => {
    const thisLoad = ++latest.current;
    setError('');
    try {
      const result = await departureSheet(planDateId);
      if (thisLoad === latest.current) setData(result);
    } catch (e) {
      if (thisLoad === latest.current) setError(errorMessage(e));
    } finally {
      if (thisLoad === latest.current) setLoading(false);
    }
  }, [planDateId]);

  useEffect(() => {
    reload();
    return () => {
      latest.current++;
    };
  }, [reload]);

  // Una reserva o un check-in hecho desde otro dispositivo con la página abierta. Sin marcadores; si falla se sigue
  // viendo lo de antes y la promesa se rechaza (para «Actualizar datos»). No pisa otra carga: si empezó una, se descarta.
  useLiveRefresh(async () => {
    if (loading) return;
    const own = latest.current;
    const began = writes.current;
    const result = await departureSheet(planDateId);
    if (own !== latest.current) return;
    setData(
      result && {
        ...result,
        bookings: result.bookings.map((booking) =>
          booking.seats.reduce((merged, seat) => {
            const key = seatKey(booking.bookingId, seat.order);
            const mine = written.current.get(key);
            if (!mine || (lastWrite.current.get(key) ?? 0) <= began) return merged;
            // Guardado (o guardándose) después de que empezó esta lectura: lo de la base pudo ser anterior.
            if (inFlight.current.has(key)) rollbackTo.current.set(key, { attendance: seat.attendance, attendanceAt: seat.attendanceAt });
            return withAttendance(merged, seat.order, mine);
          }, booking),
        ),
      },
    );
    setError('');
  });

  function retry() {
    setLoading(true);
    reload();
  }

  /** Pone en una reserva lo que esta pantalla tiene escrito ahora para esos cupos. */
  const show = useCallback((bookingId: string, orders: number[]) => {
    const marks = orders.map((order) => ({ order, mark: written.current.get(seatKey(bookingId, order)) }));
    setData(
      (current) =>
        current && {
          ...current,
          bookings: current.bookings.map((booking) =>
            booking.bookingId === bookingId ? marks.reduce((shown, { order, mark }) => (mark ? withAttendance(shown, order, mark) : shown), booking) : booking,
          ),
        },
    );
  }, []);

  /**
   * Guarda la misma llegada en esos cupos de una reserva con una sola petición. La hora se ve al instante (la de este
   * equipo) hasta que una recarga traiga la que guardó la base; un cupo que ya tenía ese valor conserva la suya.
   */
  async function save(bookingId: string, orders: number[], attendance: Attendance, request: () => Promise<void>) {
    const booking = data?.bookings.find((b) => b.bookingId === bookingId);
    const seats = booking?.seats.filter((seat) => orders.includes(seat.order)) ?? [];
    const keys = seats.map((seat) => seatKey(bookingId, seat.order));
    if (seats.length === 0 || keys.some((key) => inFlight.current.has(key))) return;
    const now = new Date().toISOString();
    const started = ++writes.current;
    seats.forEach((seat, index) => {
      const key = keys[index];
      inFlight.current.add(key);
      rollbackTo.current.set(key, { attendance: seat.attendance, attendanceAt: seat.attendanceAt });
      written.current.set(key, { attendance, attendanceAt: attendance === null ? null : seat.attendance === attendance ? seat.attendanceAt : now });
      lastWrite.current.set(key, started);
    });
    setSaving(new Set(inFlight.current));
    setFailures((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !keys.includes(key))));
    show(bookingId, orders);
    try {
      await request();
    } catch (e) {
      for (const key of keys) written.current.set(key, rollbackTo.current.get(key) ?? { attendance: null, attendanceAt: null });
      show(bookingId, orders);
      // El motivo se dice una vez, en el primer cupo (en «Marcar todos», el de quien compra).
      setFailures((current) => ({ ...current, [keys[0]]: errorMessage(e) }));
    } finally {
      const finished = ++writes.current;
      for (const key of keys) {
        inFlight.current.delete(key);
        rollbackTo.current.delete(key);
        lastWrite.current.set(key, finished);
      }
      setSaving(new Set(inFlight.current));
    }
  }

  const record = (bookingId: string, order: number, attendance: Attendance) =>
    save(bookingId, [order], attendance, () => recordAttendance(bookingId, order, attendance));

  async function recordAll(bookingId: string) {
    const booking = data?.bookings.find((b) => b.bookingId === bookingId);
    if (!booking || !canMarkAll(booking)) return;
    await save(
      bookingId,
      booking.seats.map((seat) => seat.order),
      true,
      () => recordAllArrived(bookingId, booking.pax),
    );
  }

  return { loading, error, data, retry, reload, record, recordAll, saving, failures };
}
