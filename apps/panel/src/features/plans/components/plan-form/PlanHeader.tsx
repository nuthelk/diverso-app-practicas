import PageHeader from '@/shared/ui/PageHeader';

/** Cabecera de la pantalla: volver, título y botón de guardar (envía el formulario `plan-form`). */
export default function PlanHeader({ planId, saving }: { planId?: string; saving: boolean }) {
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
        <button form="plan-form" type="submit" disabled={saving} className="btn btn-primario">
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
      }
    />
  );
}
