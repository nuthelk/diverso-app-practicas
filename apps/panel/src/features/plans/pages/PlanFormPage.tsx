import { useId } from 'react';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import Empty from '@/shared/ui/Empty';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import Page from '@/shared/ui/Page';
import { usePlanForm } from '../hooks/usePlanForm';
import PlanHeader from '../components/plan-form/PlanHeader';
import EssentialsSection from '../components/plan-form/EssentialsSection';
import DescriptionSection from '../components/plan-form/DescriptionSection';
import IncludesSection from '../components/plan-form/IncludesSection';
import ItinerarySection from '../components/plan-form/ItinerarySection';
import MeetingPointSection from '../components/plan-form/MeetingPointSection';

/** Crear (sin `planId`) o editar un plan. La ruta la rehace con otra `key` al cambiar de plan. */
export default function PlanFormPage({ planId }: { planId?: string }) {
  const uid = useId();
  const {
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
    photos,
    itineraryDays,
    saveBlockedReason,
    summaryRef,
    formRef,
    goToField,
    save,
  } = usePlanForm(planId);

  if (loading) return <PageSkeleton width={820} rows={4} className="h-40" />;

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
    <Page width={820}>
      <PlanHeader planId={planId} saving={saving} blockedReason={saveBlockedReason} />

      {(pendingIssues.length > 0 || serverError) && (
        <div
          ref={summaryRef}
          role="group"
          aria-labelledby={`${uid}-summary`}
          tabIndex={-1}
          className="mt-5 rounded-leaf-sm border border-heliconia bg-heliconia-bg p-4 text-ink"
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

      <form id="plan-form" ref={formRef} className="mt-5 space-y-4" onSubmit={save}>
        <EssentialsSection
          d={d}
          setD={setD}
          durationAmount={durationAmount}
          setDurationAmount={setDurationAmount}
          durationUnit={durationUnit}
          setDurationUnit={setDurationUnit}
          priceError={priceErrorText}
        />
        <DescriptionSection d={d} setD={setD} />
        <IncludesSection d={d} setD={setD} />
        <ItinerarySection d={d} setD={setD} dayCount={itineraryDays} attempted={attempted} />
        <MeetingPointSection
          d={d}
          setD={setD}
          errors={policyErrors}
          attempted={attempted}
          previewText={previewText}
          photos={photos}
        />
      </form>
    </Page>
  );
}
