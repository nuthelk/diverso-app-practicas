import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { confirm } from '@/shared/lib/confirm';
import { proseDate } from '@/shared/lib/format';
import { notify } from '@/shared/lib/toast';
import { addPlanDate, deletePlanDate } from '../api/plans.api';
import type { Plan, PlanDate } from '../model/plan';

/** El motivo por el que no se pudo eliminar una fecha: se muestra en su fila. */
export interface RemoveError {
  planDateId: string;
  message: string;
}

/**
 * Agregar y quitar fechas (con sus cupos) de un plan. Tras cada cambio pide `onClose` para que la lista se recargue;
 * si la API lo rechaza deja el motivo (al agregar en `error`, al eliminar en `removeError`) y el diálogo sigue abierto.
 */
export function usePlanDates(
  plan: Plan,
  onClose: () => void,
): {
  date: string;
  setDate: Dispatch<SetStateAction<string>>;
  spots: number | null;
  setSpots: Dispatch<SetStateAction<number | null>>;
  saving: boolean;
  error: string;
  removeError: RemoveError | null;
  add: (e: FormEvent<HTMLFormElement>) => Promise<void>;
  remove: (f: PlanDate) => Promise<void>;
} {
  const [date, setDate] = useState('');
  const [spots, setSpots] = useState<number | null>(12);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [removeError, setRemoveError] = useState<RemoveError | null>(null);

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!date || !spots || spots <= 0) return;
    setSaving(true);
    setError('');
    try {
      await addPlanDate(plan.id, date, Number(spots));
      notify('Fecha agregada.');
      setDate('');
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function remove(f: PlanDate) {
    const proceed = await confirm({
      title: `¿Eliminar la fecha del ${proseDate(f.fecha)}?`,
      message:
        'Se eliminará la fecha con sus cupos y dejará de estar disponible para reservar. Si ya tiene reservas activas, no se podrá eliminar.',
      confirmLabel: 'Eliminar fecha',
      danger: true,
    });
    if (!proceed) return;
    setRemoveError(null);
    try {
      await deletePlanDate(f.id);
      notify('Fecha eliminada y cupos liberados.');
      onClose();
    } catch (e) {
      setRemoveError({ planDateId: f.id, message: errorMessage(e) });
    }
  }

  return { date, setDate, spots, setSpots, saving, error, removeError, add, remove };
}
