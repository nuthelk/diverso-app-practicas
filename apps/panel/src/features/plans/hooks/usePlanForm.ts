import { useCallback, useEffect, useRef, useState, type Dispatch, type FormEvent, type RefObject, type SetStateAction } from 'react';
import { useNavigate } from 'react-router';
import { myAgency } from '@/features/agencies/api/agencies.api';
import type { Agency } from '@/features/agencies/model/agency';
import { errorMessage } from '@/shared/api/errors';
import { notify } from '@/shared/lib/toast';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import { myPlans, createPlan, updatePlan } from '../api/plans.api';
import { emptyDraft, priceError, type PlanDraft, type PlanStatus } from '../model/plan';
import { planToDraft } from '../api/plan-row';
import { parseDuration, type DurationUnit } from '../model/duration';
import { itineraryBlockedReason, itineraryDayCount, itineraryIssues } from '../model/itinerary';
import { COORDINATES_ERROR, MEETING_POINT_MAP_FIELD, isValidCoordinates } from '../model/meeting-point';
import { sectionStatuses, type SectionStatus } from '../model/plan-form-sections';
import { isRntVerified, planPreview, type PlanPreview } from '../model/plan-preview';
import { fullPolicyText, validatePolicy, type PolicyErrors } from '../model/policy';
import { usePlanPhotos, type PlanPhotosController } from './usePlanPhotos';

/** Un punto por corregir del resumen de errores; `field` es el `data-field` del control. */
export type PendingIssue = { field: string; message: string };

/**
 * Estado del formulario de plan (nuevo o, con `planId`, el de editar): el borrador `d` que editan las secciones, la
 * duración estructurada, la carga del plan a editar, las fotos (`photos`, que se suben apenas se eligen), las
 * validaciones y el guardado. Las secciones reciben cada valor con su setter (`d` y `setD`, `durationAmount` y
 * `setDurationAmount`…).
 *
 * Dos tipos de problemas impiden guardar: los que se ven apenas ocurren y desactivan «Guardar» con su motivo
 * (`saveBlockedReason`: fotos subiendo o con error, pasos del itinerario en días que el plan ya no tiene, horas
 * guardadas ilegibles) y los que se revisan al intentar guardar y se listan en el resumen (`pendingIssues`).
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
  /** El estado del plan: «borrador» si es nuevo; el guardado si se edita. */
  status: PlanStatus;
  /** No se pudo abrir el plan a editar: no se muestra el formulario (guardarlo vacío crearía otro plan). */
  loadError: string;
  /** El servidor rechazó el guardado; lo escrito sigue en el formulario. */
  serverError: string;
  attempted: boolean;
  policyErrors: PolicyErrors;
  previewText: string;
  priceErrorText: string | undefined;
  pendingIssues: PendingIssue[];
  photos: PlanPhotosController;
  /** Días del plan según su duración: con más de uno, cada paso del itinerario elige su día. */
  itineraryDays: number;
  /** Por qué no se puede guardar todavía (fotos, itinerario); '' si se puede. */
  saveBlockedReason: string;
  /** Qué tan lista está cada sección, para el índice (en el orden del formulario). */
  sections: SectionStatus[];
  /** Lo que muestra «Así lo verá el viajero», sacado del borrador. */
  preview: PlanPreview;
  /** La agencia está verificada y con el RNT vigente: la vista previa lleva el sello «Verificada RNT». */
  rntVerified: boolean;
  summaryRef: RefObject<HTMLDivElement | null>;
  formRef: RefObject<HTMLFormElement | null>;
  goToField: (field: string) => void;
  save: (e: FormEvent<HTMLFormElement>) => Promise<void>;
} {
  const navigate = useNavigate();

  const [d, setD] = useState<PlanDraft>(emptyDraft);
  const [loading, setLoading] = useState(!!planId);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<PlanStatus>('borrador');
  const [loadError, setLoadError] = useState('');
  const [serverError, setServerError] = useState('');
  /** La agencia, solo para el sello de la vista previa; si no se puede leer, el sello no se muestra. */
  const [agency, setAgency] = useState<Agency | null>(null);
  const [attempted, setAttempted] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const afterRender = useAfterRender();

  /** Las fotos son una parte del borrador: su setter cambia solo `d.photos`. */
  const setPhotos = useCallback<Dispatch<SetStateAction<string[]>>>(
    (change) => setD((d) => ({ ...d, photos: typeof change === 'function' ? change(d.photos) : change })),
    [],
  );
  const { setSaved: setSavedPhotos, commitSaved: commitSavedPhotos, ...photos } = usePlanPhotos(d.photos, setPhotos);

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
        setAgency(agency ?? null);
        const p = plans.find((x) => x.id === planId);
        if (p) {
          setD(planToDraft(p));
          setStatus(p.estado);
          setSavedPhotos(p.fotos, p.agency_id);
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
  }, [planId, setSavedPhotos]);

  // Un plan nuevo no necesita cargar nada más, pero la vista previa quiere el sello de la agencia.
  useEffect(() => {
    if (planId) return;
    let active = true;
    (async () => {
      try {
        const found = await myAgency();
        if (active) setAgency(found ?? null);
      } catch {
        // Sin agencia leída, la vista previa no lleva el sello; guardar vuelve a leerla y avisa si falla.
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

  const itineraryDays = itineraryDayCount(d.durationText);
  const saveBlockedReason = [photos.blockedReason, itineraryBlockedReason(d.itinerary, itineraryDays)].filter(Boolean).join(' ');
  const sections = sectionStatuses({ draft: d, photosBlockedReason: photos.blockedReason, dayCount: itineraryDays });

  /**
   * Lo que se revisa al intentar guardar, en el orden del formulario (sin mirar `attempted`): precio y hora de salida
   * («Esenciales»), pasos del itinerario, el pin del mapa y la política de cancelación.
   */
  function issues(): PendingIssue[] {
    const list: PendingIssue[] = [];
    const price = priceError(d.priceCop);
    if (price) list.push({ field: 'price', message: price });
    const { departureTime, ...policy } = policyErrors;
    if (departureTime) list.push({ field: 'departureTime', message: departureTime });
    list.push(...itineraryIssues(d.itinerary));
    // El mapa ya entrega puntos válidos; esto evita mandar a la base un pin que sus checks rechazarían.
    if (d.meetingPointCoordinates && !isValidCoordinates(d.meetingPointCoordinates)) {
      list.push({ field: MEETING_POINT_MAP_FIELD, message: COORDINATES_ERROR });
    }
    for (const [field, message] of Object.entries(policy)) list.push({ field, message });
    return list;
  }

  /** Los puntos por corregir (solo después de intentar guardar). */
  const pendingIssues: PendingIssue[] = attempted ? issues() : [];

  /** El resumen de errores recibe el foco cuando ya está dibujado (cada vez que se pide). */
  function showSummary() {
    afterRender(() => summaryRef.current?.focus());
  }

  function goToField(field: string) {
    formRef.current?.querySelector<HTMLElement>(`[data-field="${field}"]`)?.focus();
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saveBlockedReason) return; // el botón ya está desactivado; esto cubre un envío con Enter
    setAttempted(true);
    setServerError('');
    if (issues().length > 0) {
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
      commitSavedPhotos(d.photos, agency.id);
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
    status,
    loadError,
    serverError,
    attempted,
    policyErrors,
    previewText,
    priceErrorText,
    pendingIssues,
    photos,
    itineraryDays,
    saveBlockedReason,
    sections,
    preview: planPreview(d),
    rntVerified: isRntVerified(agency),
    summaryRef,
    formRef,
    goToField,
    save,
  };
}
