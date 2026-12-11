import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { useLiveRefresh } from '@/shared/lib/useLiveRefresh';
import { departureSheet, recordArrival } from '../api/departures.api';
import type { DepartureSheet } from '../model/departure';

/**
 * La salida, su plan y sus reservas, y el check-in de cada una. Solo la primera carga y `retry` muestran los
 * marcadores (`loading`); la recarga al volver a la ventana o con «Actualizar datos» no parpadea. `data` es null si la
 * salida no existe o no es de la agencia.
 *
 * `record` guarda las llegadas de una reserva viéndose el cambio al instante: si la base lo rechaza, la reserva vuelve al
 * valor que tenía (o que trajo una recarga mientras guardaba) y `failures` trae el motivo. Una sola petición a la vez por
 * reserva (`saving`): mientras una guarda, otro cambio de esa reserva se ignora.
 *
 * Una recarga en silencio trae todo menos las llegadas de una reserva que se guardó o se está guardando desde que la
 * recarga empezó: esa lectura pudo ser anterior al guardado, así que manda lo que se ve aquí.
 */
export function useDeparture(planDateId: string): {
  loading: boolean;
  error: string;
  data: DepartureSheet | null;
  retry: () => void;
  /** Vuelve a leer la salida sin marcadores (al cancelarla desde aquí). */
  reload: () => Promise<void>;
  record: (bookingId: string, arrived: number | null) => Promise<void>;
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
  // Las reservas con una petición en curso; a diferencia de `saving`, se lee al instante, sin esperar al render.
  const inFlight = useRef(new Set<string>());
  // Cada inicio o fin de un guardado toma el número siguiente, y cada reserva recuerda el de su último guardado.
  const writes = useRef(0);
  const lastWrite = useRef(new Map<string, number>());
  // Lo que esta pantalla escribió en cada reserva guardada (lo que vale sobre una recarga) y, mientras guarda, a qué valor
  // vuelve si la base lo rechaza.
  const written = useRef(new Map<string, number | null>());
  const rollbackTo = useRef(new Map<string, number | null>());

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
        bookings: result.bookings.map((booking) => {
          if ((lastWrite.current.get(booking.bookingId) ?? 0) <= began) return booking;
          // Guardada (o guardándose) después de que empezó esta lectura: lo de la base pudo ser anterior.
          if (inFlight.current.has(booking.bookingId)) rollbackTo.current.set(booking.bookingId, booking.arrived);
          return { ...booking, arrived: written.current.get(booking.bookingId) ?? booking.arrived };
        }),
      },
    );
    setError('');
  });

  function retry() {
    setLoading(true);
    reload();
  }

  // La hora de la llegada se ve al instante (la de este equipo) hasta que una recarga traiga la que guardó la base.
  const showArrived = useCallback(
    (bookingId: string, arrived: number | null) =>
      setData((current) =>
        current && {
          ...current,
          bookings: current.bookings.map((b) =>
            b.bookingId === bookingId ? { ...b, arrived, checkinAt: arrived === null ? null : (b.checkinAt ?? new Date().toISOString()) } : b,
          ),
        },
      ),
    [],
  );

  async function record(bookingId: string, arrived: number | null) {
    const booking = data?.bookings.find((b) => b.bookingId === bookingId);
    if (!booking || inFlight.current.has(bookingId)) return;
    inFlight.current.add(bookingId);
    rollbackTo.current.set(bookingId, booking.arrived);
    written.current.set(bookingId, arrived);
    lastWrite.current.set(bookingId, ++writes.current);
    setSaving(new Set(inFlight.current));
    setFailures(({ [bookingId]: _cleared, ...rest }) => rest);
    showArrived(bookingId, arrived);
    try {
      await recordArrival(bookingId, arrived);
    } catch (e) {
      const back = rollbackTo.current.get(bookingId) ?? null;
      written.current.set(bookingId, back);
      showArrived(bookingId, back);
      setFailures((current) => ({ ...current, [bookingId]: errorMessage(e) }));
    } finally {
      inFlight.current.delete(bookingId);
      rollbackTo.current.delete(bookingId);
      lastWrite.current.set(bookingId, ++writes.current);
      setSaving(new Set(inFlight.current));
    }
  }

  return { loading, error, data, retry, reload, record, saving, failures };
}
