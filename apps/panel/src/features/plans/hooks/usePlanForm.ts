import { useEffect, useRef, useState, type Dispatch, type FormEvent, type RefObject, type SetStateAction } from 'react';
import { useNavigate } from 'react-router';
import { myAgency } from '@/features/agencies/api/agencies.api';
import { errorMessage } from '@/shared/api/errors';
import { notify } from '@/shared/lib/toast';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import { myPlans, createPlan, updatePlan } from '../api/plans.api';
import { emptyDraft, priceError, type PlanDraft } from '../model/plan';
import { planToDraft } from '../api/plan-row';
import { parseDuration, type DurationUnit } from '../model/duration';
import { fullPolicyText, validatePolicy, type PolicyErrors } from '../model/policy';

/** Un punto por corregir del resumen de errores; `campo` es el `data-campo` del control. */
export type PendingIssue = { field: string; message: string };

/**
 * Estado del formulario de plan (nuevo o, con `planId`, el de editar): el borrador `d` que editan las secciones, la
 * duración estructurada, la carga del plan a editar, las validaciones y el guardado. Las secciones reciben cada valor
 * con su setter (`d` y `setD`, `durationAmount` y `setDurationAmount`…).
 */
export function usePlanForm(planId?: string): {
  d: PlanDraft;
  setD: Dispatch<SetStateAction<PlanDraft>>;
  durationAmount: number | null;
  setDurationAmount: Dispatch<SetStateAction<number | null>>;
  durationUnit: DurationUnit;
  setDurationUnit: Dispatch<SetStateAction<DurationUnit>>;
  loading: boolean;
  saving: boolean;
  /** No se pudo abrir el plan a editar: no se muestra el formulario (guardarlo vacío crearía otro plan). */
  loadError: string;
  /** El servidor rechazó el guardado; lo escrito sigue en el formulario. */
  serverError: string;
  attempted: boolean;
  policyErrors: PolicyErrors;
  previewText: string;
  priceErrorText: string | undefined;
  pendingIssues: PendingIssue[];
  summaryRef: RefObject<HTMLDivElement | null>;
  formRef: RefObject<HTMLFormElement | null>;
  goToField: (field: string) => void;
  save: (e: FormEvent<HTMLFormElement>) => Promise<void>;
} {
  const navigate = useNavigate();

  const [d, setD] = useState<PlanDraft>(emptyDraft);
  const [loading, setLoading] = useState(!!planId);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [serverError, setServerError] = useState('');
  const [attempted, setAttempted] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const afterRender = useAfterRender();

  // Duración estructurada: cantidad + unidad → compone durationText (lo hace EssentialsSection).
  const [durationAmount, setDurationAmount] = useState<number | null>(1);
  const [durationUnit, setDurationUnit] = useState<DurationUnit>('days');

  useEffect(() => {
    if (!planId) return;
    let active = true;
    (async () => {
      try {
        const agency = await myAgency();
        const plans = agency ? await myPlans(agency.id) : [];
        if (!active) return;
        const p = plans.find((x) => x.id === planId);
        if (p) {
          setD(planToDraft(p));
          const { amount, unit } = parseDuration(p.duracion_texto);
          setDurationAmount(amount);
          setDurationUnit(unit);
        } else {
          setLoadError('No encontramos este plan. Puede que se haya eliminado.');
        }
      } catch (e) {
        if (active) setLoadError(errorMessage(e));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [planId]);

  // El texto de la política se genera siempre desde estos números (plans.api.ts lo vuelve a generar al guardar).
  const policyErrors = validatePolicy(d);
  const policyValid = Object.keys(policyErrors).length === 0;
  const previewText = policyValid
    ? fullPolicyText(d)
    : 'Completa la política de cancelación para ver el texto que leerá el viajero.';

  const priceErrorText = attempted ? priceError(d.priceCop) : undefined;

  /** Los puntos por corregir, en el orden del formulario. */
  const pendingIssues: PendingIssue[] = [];
  if (attempted) {
    if (priceErrorText) pendingIssues.push({ field: 'price', message: priceErrorText });
    for (const [field, message] of Object.entries(policyErrors)) pendingIssues.push({ field, message });
  }

  /** El resumen de errores recibe el foco cuando ya está dibujado (cada vez que se pide). */
  function showSummary() {
    afterRender(() => summaryRef.current?.focus());
  }

  function goToField(field: string) {
    formRef.current?.querySelector<HTMLElement>(`[data-campo="${field}"]`)?.focus();
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAttempted(true);
    setServerError('');
    if (priceError(d.priceCop) || !policyValid) {
      showSummary();
      return;
    }
    setSaving(true);
    try {
      const agency = await myAgency();
      if (!agency) throw new Error('No se encontró tu agencia.');
      if (d.id == null) {
        await createPlan(agency.id, d);
        notify('Plan creado como borrador.');
      } else {
        await updatePlan(d);
        notify('Plan guardado.');
      }
      navigate('/planes');
    } catch (e) {
      setServerError(errorMessage(e));
      showSummary();
    } finally {
      setSaving(false);
    }
  }

  return {
    d,
    setD,
    durationAmount,
    setDurationAmount,
    durationUnit,
    setDurationUnit,
    loading,
    saving,
    loadError,
    serverError,
    attempted,
    policyErrors,
    previewText,
    priceErrorText,
    pendingIssues,
    summaryRef,
    formRef,
    goToField,
    save,
  };
}
