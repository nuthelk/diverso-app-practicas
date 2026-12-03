import { useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { plural, todayISO } from '@/shared/lib/format';
import { notify } from '@/shared/lib/toast';
import { addPlanDates } from '../api/plans.api';
import type { Plan } from '../model/plan';
import { bulkPreview, type BulkPreview } from '../model/plan-dates';

/**
 * «Agregar varias fechas»: los días de la semana, «Desde», «Hasta» y el cupo de cada salida, con la vista previa de lo
 * que se agregaría (sin las fechas que el plan ya tiene). Las agrega en una sola petición y, como agregar una, avisa y
 * pide `onClose` para que la lista se recargue; si la API lo rechaza deja el motivo en `error` y el panel sigue abierto.
 */
export function useBulkDates(
  plan: Plan,
  onClose: () => void,
  initialSpots: number | null = 12,
): {
  weekdays: number[];
  toggleWeekday: (day: number) => void;
  from: string;
  setFrom: (value: string) => void;
  to: string;
  setTo: (value: string) => void;
  spots: number | null;
  setSpots: (value: number | null) => void;
  preview: BulkPreview;
  saving: boolean;
  error: string;
  submit: () => Promise<void>;
} {
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [spots, setSpots] = useState<number | null>(initialSpots);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const savingRef = useRef(false);

  const preview = bulkPreview(
    { from, to, weekdays, spots },
    plan.plan_dates.map((d) => d.fecha),
    todayISO(),
  );

  function toggleWeekday(day: number) {
    setWeekdays((days) => (days.includes(day) ? days.filter((d) => d !== day) : [...days, day]));
  }

  async function submit() {
    if (savingRef.current || preview.problem || spots == null) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    const { dates, skipped } = preview;
    try {
      await addPlanDates(plan.id, dates, spots);
      const added = `${dates.length} ${plural(dates.length, 'fecha agregada', 'fechas agregadas')}.`;
      const omitted =
        skipped.length > 0
          ? ` Se ${plural(skipped.length, 'omitió', 'omitieron')} ${skipped.length} que ya ${plural(skipped.length, 'existía', 'existían')}.`
          : '';
      notify(added + omitted);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
      savingRef.current = false;
      setSaving(false);
    }
  }

  return { weekdays, toggleWeekday, from, setFrom, to, setTo, spots, setSpots, preview, saving, error, submit };
}
