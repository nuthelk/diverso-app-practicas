import { useId, useRef } from 'react';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import Empty from '@/shared/ui/Empty';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import Notice from '@/shared/ui/Notice';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import StatusPill from '@/shared/ui/StatusPill';
import { usePlanForm } from '../hooks/usePlanForm';
import PlanFormIndex from '../components/plan-form/PlanFormIndex';
import PlanPreviewCard from '../components/plan-form/PlanPreviewCard';
import EssentialsSection from '../components/plan-form/EssentialsSection';
import PhotosSection from '../components/plan-form/PhotosSection';
import ExperienceSection from '../components/plan-form/ExperienceSection';
import ItinerarySection from '../components/plan-form/ItinerarySection';
import MeetingPointSection from '../components/plan-form/MeetingPointSection';
import CancellationSection from '../components/plan-form/CancellationSection';

/** El formulario usa el ancho disponible: índice a la izquierda, secciones al centro y la vista previa a la derecha. */
const FORM_WIDTH = 1440;

/**
 * Crear (sin `planId`) o editar un plan. La ruta la rehace con otra `key` al cambiar de plan.
 *
 * La cabecera lleva el título, el estado y «Cancelar» / «Guardar plan» (que envía el formulario `plan-form`; con
 * `saveBlockedReason` se desactiva y el motivo se ve debajo). Desde 1180 px, tres columnas: el índice de secciones
 * (`PlanFormIndex`) y la vista previa (`PlanPreviewCard`) fijos a los lados, y al centro el resumen de errores y las
 * seis secciones. Más angosto, todo en una columna.
 */
export default function PlanFormPage({ planId }: { planId?: string }) {
  const uid = useId();
  /** El final del formulario: el índice marca la última sección al verlo. */
  const end = useRef<HTMLDivElement>(null);
  const {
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
    preview,
    rntVerified,
    summaryRef,
    formRef,
    goToField,
    save,
  } = usePlanForm(planId);

  if (loading) return <PageSkeleton width={FORM_WIDTH} rows={4} className="h-40" />;

  if (loadError) {
    return (
      <Page width={820}>
        <div className="card">
          <Empty icon="warning" title="No pudimos abrir el plan" message={loadError}>
            <a href="#/planes" className="btn btn-secondary">
              Volver a planes
            </a>
          </Empty>
        </div>
      </Page>
    );
  }

  return (
    <Page width={FORM_WIDTH}>
      <PageHeader
        back={{ href: '#/planes', text: 'Volver a planes' }}
        title={planId ? 'Editar plan' : 'Nuevo plan'}
        beside={<StatusPill status={status} />}
        context={`${planId ? '' : 'Se guarda como borrador; lo publicas desde la lista de planes. '}Los campos con * son obligatorios.`}
        action={
          <>
            <a href="#/planes" className="btn btn-text">
              Cancelar
            </a>
            <button
              form="plan-form"
              type="submit"
              disabled={saving || saveBlockedReason !== ''}
              aria-describedby={saveBlockedReason ? `${uid}-blocked` : undefined}
              className="btn btn-primary"
            >
              {saving ? 'Guardando…' : 'Guardar plan'}
            </button>
          </>
        }
      />
      {saveBlockedReason && (
        <div id={`${uid}-blocked`} className="mt-3">
          <Notice>{saveBlockedReason}</Notice>
        </div>
      )}

      <div className="mt-4 grid items-start gap-4 min-[1180px]:grid-cols-[200px_minmax(0,1fr)_320px]">
        <PlanFormIndex sections={sections} end={end} />

        <div className="min-w-0 space-y-4">
          {(pendingIssues.length > 0 || serverError) && (
            <div
              ref={summaryRef}
              role="group"
              aria-labelledby={`${uid}-summary`}
              tabIndex={-1}
              className="rounded-card border border-bad bg-bad-soft p-4 text-ink"
            >
              <h2 id={`${uid}-summary`} className="flex items-center gap-2 text-lead text-bad">
                <Icon path={ICONS.warning} className="size-5" />
                {serverError && pendingIssues.length === 0 ? 'No pudimos guardar el plan' : 'Revisa estos puntos para poder guardar'}
              </h2>
              {serverError && (
                <>
                  <p className="mt-2">{serverError}</p>
                  <p className="mt-1 text-detail text-ink-2">Lo que escribiste sigue aquí; puedes intentarlo de nuevo.</p>
                </>
              )}
              {pendingIssues.length > 0 && (
                <ul className="mt-2 grid gap-1">
                  {pendingIssues.map((p) => (
                    <li key={p.field}>
                      <button
                        type="button"
                        className="py-1 text-left font-semibold underline underline-offset-4"
                        onClick={() => goToField(p.field)}
                      >
                        {p.message}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <form id="plan-form" ref={formRef} className="space-y-4" onSubmit={save}>
            <EssentialsSection
              d={d}
              setD={setD}
              durationAmount={durationAmount}
              setDurationAmount={setDurationAmount}
              durationUnit={durationUnit}
              setDurationUnit={setDurationUnit}
              priceError={priceErrorText}
              departureTimeError={attempted ? policyErrors.departureTime : undefined}
            />
            <ExperienceSection d={d} setD={setD} />
            <ItinerarySection d={d} setD={setD} dayCount={itineraryDays} attempted={attempted} />
            <MeetingPointSection d={d} setD={setD} />
            <PhotosSection controller={photos} />
            <CancellationSection d={d} setD={setD} errors={policyErrors} attempted={attempted} previewText={previewText} />
          </form>
          <div ref={end} aria-hidden="true" />
        </div>

        <PlanPreviewCard preview={preview} verified={rntVerified} isNew={!planId} />
      </div>
    </Page>
  );
}
