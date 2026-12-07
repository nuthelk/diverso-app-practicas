import { useCallback, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { bookingTravelers } from '../api/plan-insights.api';
import type { BookingTravelers } from '../model/buyers';

/** Los datos de una reserva abierta con «Ver datos»: llegando, listos o con el motivo por el que no se pudieron traer. */
export type DetailsEntry = { status: 'loading' } | { status: 'ready'; details: BookingTravelers } | { status: 'error'; message: string };

/**
 * Los datos completos de los viajeros (quien compra y sus acompañantes) que la agencia abrió con «Ver datos»: se piden de uno en uno, solo al pulsar, y se
 * olvidan al ocultarlos. Una misma reserva se ve igual en «Ver quiénes van» y en la tabla. Si se oculta mientras llegan, lo
 * que llegue después se descarta.
 */
export function useBuyerDetails(): {
  entries: Readonly<Record<string, DetailsEntry>>;
  show: (bookingId: string) => Promise<void>;
  hide: (bookingId: string) => void;
} {
  const [entries, setEntries] = useState<Record<string, DetailsEntry>>({});
  // La petición vigente de cada reserva: la respuesta de una anterior (ocultada o repetida) se ignora.
  const requests = useRef<Record<string, number>>({});
  const counter = useRef(0);

  const set = useCallback((bookingId: string, entry: DetailsEntry) => setEntries((current) => ({ ...current, [bookingId]: entry })), []);

  const show = useCallback(
    async (bookingId: string) => {
      const own = ++counter.current;
      requests.current[bookingId] = own;
      set(bookingId, { status: 'loading' });
      try {
        const details = await bookingTravelers(bookingId);
        if (requests.current[bookingId] === own) set(bookingId, { status: 'ready', details });
      } catch (e) {
        if (requests.current[bookingId] === own) set(bookingId, { status: 'error', message: errorMessage(e) });
      }
    },
    [set],
  );

  const hide = useCallback((bookingId: string) => {
    delete requests.current[bookingId];
    setEntries(({ [bookingId]: _hidden, ...rest }) => rest);
  }, []);

  return { entries, show, hide };
}
