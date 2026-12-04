import { useId, useRef } from 'react';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import Empty from '@/shared/ui/Empty';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import Page from '@/shared/ui/Page';
import { usePlanForm } from '../hooks/usePlanForm';
import PlanFormIndex from '../components/plan-form/PlanFormIndex';
import EssentialsSection from '../components/plan-form/EssentialsSection';
import PhotosSection from '../components/plan-form/PhotosSection';
import ExperienceSection from '../components/plan-form/ExperienceSection';
import ItinerarySection from '../components/plan-form/ItinerarySection';
import MeetingPointSection from '../components/plan-form/MeetingPointSection';
import CancellationSection from '../components/plan-form/CancellationSection';

/** El formulario usa el ancho disponible: índice a la izquierda y secciones anchas con sus propias columnas. */
const FORM_WIDTH = 1440;

/**
 * Crear (sin `planId`) o editar un plan. La ruta la rehace con otra `key` al cambiar de plan.
 *
 * Desde `lg`, dos columnas: el índice (`PlanFormIndex`: título, progreso, secciones y «Guardar») fijo a la izquierda, y
 * a la derecha el resumen de errores y las seis secciones. Más angosto, todo en una columna.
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
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-6">
        <PlanFormIndex
          title={planId ? 'Editar plan' : 'Nuevo plan'}
          status={status}
          isNew={!planId}
          saving={saving}
          blockedReason={saveBlockedReason}
          sections={sections}
          end={end}
        />

        <div className="min-w-0 space-y-4 lg:flex-[999_1_760px]">
          {(pendingIssues.length > 0 || serverError) && (
            <div
              ref={summaryRef}
              role="group"
              aria-labelledby={`${uid}-summary`}
              tabIndex={-1}
              className="rounded-leaf-sm border border-heliconia bg-heliconia-bg p-4 text-ink"
            >
              <h2 id={`${uid}-summary`} className="flex items-center gap-2 text-lead text-heliconia">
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
            <PhotosSection controller={photos} />
            <ExperienceSection d={d} setD={setD} />
            <ItinerarySection d={d} setD={setD} dayCount={itineraryDays} attempted={attempted} />
            <MeetingPointSection d={d} setD={setD} />
            <CancellationSection d={d} setD={setD} errors={policyErrors} attempted={attempted} previewText={previewText} />
          </form>
          <div ref={end} aria-hidden="true" />
        </div>
      </div>
    </Page>
  );
}
