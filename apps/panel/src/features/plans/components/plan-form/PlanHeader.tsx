import { useId } from 'react';
import PageHeader from '@/shared/ui/PageHeader';

/**
 * Cabecera de la pantalla: volver, título y botón de guardar (envía el formulario `plan-form`). Con `blockedReason`
 * (una foto que aún sube o que falló) el botón se desactiva y dice por qué al lado.
 */
export default function PlanHeader({
  planId,
  saving,
  blockedReason = '',
}: {
  planId?: string;
  saving: boolean;
  blockedReason?: string;
}) {
  const reasonId = useId();
  return (
    <PageHeader
      title={planId ? 'Editar plan' : 'Nuevo plan'}
      back={{ href: '#/planes', text: 'Volver a planes' }}
      context={
        <>
          {!planId && 'Se guarda como borrador; lo publicas desde la lista de planes. '}Los campos con * son obligatorios.
        </>
      }
      action={
        <>
          {blockedReason && (
            <p id={reasonId} className="max-w-[240px] text-detail text-ink-2">
              {blockedReason}
            </p>
          )}
          <button
            form="plan-form"
            type="submit"
            disabled={saving || blockedReason !== ''}
            aria-describedby={blockedReason ? reasonId : undefined}
            className="btn btn-primary"
          >
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    />
  );
}
