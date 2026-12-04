import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { reverseGeocode } from '@/shared/api/nominatim';
import { isValidCoordinates, shouldFillAddress, type Coordinates } from '../model/meeting-point';
import type { PlanDraft } from '../model/plan';

/** En qué va la búsqueda de la dirección del último punto marcado. */
export type AddressLookup =
  | { status: 'idle' }
  | { status: 'loading' }
  /** La dirección del mapa quedó en «Punto de encuentro». */
  | { status: 'filled'; address: string }
  /** La agencia ya había escrito otra: el mapa solo la sugiere. */
  | { status: 'suggested'; address: string }
  /** Sin conexión, Nominatim rechazó (429/403) o el punto no tiene dirección. */
  | { status: 'failed' };

/**
 * El pin del punto de encuentro: marcarlo (clic o al soltar el pin) guarda las coordenadas en el borrador y pide su
 * dirección UNA vez a Nominatim (la fila y la caché de toda la app están en `shared/api/nominatim.ts`). La dirección
 * llena «Punto de encuentro» solo si está vacío o la puso el mapa antes; si la agencia escribió otra, se sugiere. Un
 * punto nuevo cancela la búsqueda del anterior, y una respuesta vieja nunca pisa la del último punto.
 */
export function useMeetingPointLocation(
  d: PlanDraft,
  setD: Dispatch<SetStateAction<PlanDraft>>,
): {
  coordinates: Coordinates | null;
  lookup: AddressLookup;
  pick: (c: Coordinates) => void;
  clear: () => void;
  applySuggestion: () => void;
} {
  const [lookup, setLookup] = useState<AddressLookup>({ status: 'idle' });
  /** La última dirección que escribió el mapa: si el campo sigue igual, un punto nuevo la puede reemplazar. */
  const lastFromMap = useRef<string | null>(null);
  /** El texto actual del campo, para decidir cuando llega la respuesta (no el de cuando se pidió). */
  const currentText = useRef(d.meetingPoint);
  currentText.current = d.meetingPoint;
  const pending = useRef<AbortController | null>(null);

  useEffect(() => () => pending.current?.abort(), []);

  function fill(address: string) {
    lastFromMap.current = address;
    setD((d) => ({ ...d, meetingPoint: address }));
    setLookup({ status: 'filled', address });
  }

  async function pick(c: Coordinates) {
    setD((d) => ({ ...d, meetingPointCoordinates: c }));
    pending.current?.abort();
    pending.current = null;
    if (!isValidCoordinates(c)) {
      setLookup({ status: 'idle' }); // no se pregunta por un punto que no existe; el guardado lo rechaza
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setLookup({ status: 'loading' });
    try {
      const address = await reverseGeocode(c, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (!address) setLookup({ status: 'failed' });
      else if (shouldFillAddress(currentText.current, lastFromMap.current)) fill(address);
      else setLookup({ status: 'suggested', address });
    } catch {
      if (!controller.signal.aborted) setLookup({ status: 'failed' });
    } finally {
      if (pending.current === controller) pending.current = null;
    }
  }

  return {
    coordinates: d.meetingPointCoordinates,
    lookup,
    pick: (c) => void pick(c),
    clear: () => {
      pending.current?.abort();
      pending.current = null;
      setD((d) => ({ ...d, meetingPointCoordinates: null }));
      setLookup({ status: 'idle' });
    },
    applySuggestion: () => {
      if (lookup.status === 'suggested') fill(lookup.address);
    },
  };
}
