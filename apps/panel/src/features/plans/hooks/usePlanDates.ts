import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { confirm } from '@/shared/lib/confirm';
import { plural, proseDate } from '@/shared/lib/format';
import { notify } from '@/shared/lib/toast';
import { addPlanDate, deletePlanDate, updatePlanDateSpots } from '../api/plans.api';
import type { Plan, PlanDate } from '../model/plan';
import { spotsProblem } from '../model/plan-dates';

/** El motivo por el que no se pudo eliminar una fecha: se muestra en su fila. */
export interface RemoveError {
  planDateId: string;
  message: string;
}

/**
 * Agregar y quitar fechas (con sus cupos) de un plan y cambiar el cupo de las que ya existen. Tras cada cambio pide
 * `onClose` para que la lista se recargue; si la API lo rechaza deja el motivo (al agregar en `error`, al eliminar en
 * `removeError`, al guardar cupos en `spotsError`) y el diálogo sigue abierto.
 *
 * Los cupos de las fechas existentes se editan como borrador (`spotEdits`: id de la fecha → cupo escrito, `null` si
 * el campo está vacío) y se aplican juntos con `saveSpots`; un cupo igual al guardado deja de ser un cambio.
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
  spotEdits: Readonly<Record<string, number | null>>;
  /** Hay cambios de cupo y todos son válidos: se puede guardar. */
  canSaveSpots: boolean;
  savingSpots: boolean;
  spotsError: string;
  add: (e: FormEvent<HTMLFormElement>) => Promise<void>;
  remove: (f: PlanDate) => Promise<void>;
  editSpots: (f: PlanDate, spots: number | null) => void;
  saveSpots: () => Promise<void>;
} {
  const [date, setDate] = useState('');
  const [spots, setSpots] = useState<number | null>(12);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [removeError, setRemoveError] = useState<RemoveError | null>(null);
  const [spotEdits, setSpotEdits] = useState<Record<string, number | null>>({});
  const [savingSpots, setSavingSpots] = useState(false);
  const [spotsError, setSpotsError] = useState('');

  /** Las fechas con un cupo distinto del guardado, con el cupo escrito. */
  const changes = plan.plan_dates.flatMap((f) => (f.id in spotEdits ? [{ date: f, spots: spotEdits[f.id] }] : []));
  const canSaveSpots = changes.length > 0 && changes.every((c) => spotsProblem(c.date, c.spots) === null) && !savingSpots;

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

  function editSpots(f: PlanDate, edited: number | null) {
    setSpotsError('');
    setSpotEdits((edits) => {
      if (edited === f.cupo_total) {
        const { [f.id]: _same, ...rest } = edits;
        return rest;
      }
      return { ...edits, [f.id]: edited };
    });
  }

  /**
   * Guarda los cupos de a una fecha. Si la primera falla no cambió nada: el diálogo sigue abierto con el motivo. Si
   * falla una después de otras que sí se guardaron, la lista cambió: se avisa cuántas y se recarga.
   */
  async function saveSpots() {
    if (!canSaveSpots) return;
    setSavingSpots(true);
    setSpotsError('');
    let saved = 0;
    try {
      for (const { date: f, spots: total } of changes) {
        await updatePlanDateSpots(f, total!);
        saved++;
      }
      notify(saved === 1 ? 'Cupo actualizado.' : `${saved} cupos actualizados.`);
      onClose();
    } catch (e) {
      if (saved === 0) {
        setSpotsError(errorMessage(e));
      } else {
        notify(`Se actualizaron ${saved} de ${changes.length} ${plural(changes.length, 'fecha', 'fechas')}. ${errorMessage(e)}`);
        onClose();
      }
    } finally {
      setSavingSpots(false);
    }
  }

  return {
    date,
    setDate,
    spots,
    setSpots,
    saving,
    error,
    removeError,
    spotEdits,
    canSaveSpots,
    savingSpots,
    spotsError,
    add,
    remove,
    editSpots,
    saveSpots,
  };
}
