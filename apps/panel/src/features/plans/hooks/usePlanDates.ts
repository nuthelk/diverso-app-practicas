import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { confirm } from '@/shared/lib/confirm';
import { proseDate } from '@/shared/lib/format';
import { notify } from '@/shared/lib/toast';
import { addPlanDate, deletePlanDate } from '../api/plans.api';
import type { Plan, PlanDate } from '../model/plan';

/**
 * Agregar y quitar fechas (con sus cupos) de un plan. Tras cada cambio pide `onClose` para que la lista se recargue;
 * si la API lo rechaza deja el motivo en `error` y el diálogo sigue abierto.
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
  add: (e: FormEvent<HTMLFormElement>) => Promise<void>;
  remove: (f: PlanDate) => Promise<void>;
} {
  const [date, setDate] = useState('');
  const [spots, setSpots] = useState<number | null>(12);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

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
    setError('');
    try {
      await deletePlanDate(f.id);
      notify('Fecha eliminada y cupos liberados.');
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return { date, setDate, spots, setSpots, saving, error, add, remove };
}
