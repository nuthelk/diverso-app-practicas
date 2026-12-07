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
 * `record` guarda las llegadas de una reserva viéndose el cambio al instante: si la base lo rechaza, la reserva vuelve a
 * su valor anterior y `failures` trae el motivo. Una sola petición a la vez por reserva (`saving`): mientras una guarda,
 * otro cambio de esa reserva se ignora.
 */
export function useDeparture(planDateId: string): {
  loading: boolean;
  error: string;
  data: DepartureSheet | null;
  retry: () => void;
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
    const result = await departureSheet(planDateId);
    if (own !== latest.current) return;
    setData(result);
    setError('');
  });

  function retry() {
    setLoading(true);
    reload();
  }

  const showArrived = useCallback(
    (bookingId: string, arrived: number | null) =>
      setData((current) =>
        current && { ...current, bookings: current.bookings.map((b) => (b.bookingId === bookingId ? { ...b, arrived } : b)) },
      ),
    [],
  );

  async function record(bookingId: string, arrived: number | null) {
    const booking = data?.bookings.find((b) => b.bookingId === bookingId);
    if (!booking || inFlight.current.has(bookingId)) return;
    const previous = booking.arrived;
    inFlight.current.add(bookingId);
    setSaving(new Set(inFlight.current));
    setFailures(({ [bookingId]: _cleared, ...rest }) => rest);
    showArrived(bookingId, arrived);
    try {
      await recordArrival(bookingId, arrived);
      // Una recarga en silencio que llegó mientras guardaba pudo traer el valor viejo: lo guardado manda.
      showArrived(bookingId, arrived);
    } catch (e) {
      showArrived(bookingId, previous);
      setFailures((current) => ({ ...current, [bookingId]: errorMessage(e) }));
    } finally {
      inFlight.current.delete(bookingId);
      setSaving(new Set(inFlight.current));
    }
  }

  return { loading, error, data, retry, record, saving, failures };
}
