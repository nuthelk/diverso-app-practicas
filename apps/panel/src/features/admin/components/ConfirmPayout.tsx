import Dialog from '@/shared/ui/Dialog';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import { cop } from '@/shared/lib/format';
import { TEST_MODE_NOTICE, accountText, type PayoutAccountSummary, type Settlement } from '@/features/settlements/model/settlements';

/**
 * La pregunta antes de registrar una dispersión de prueba. Es un diálogo (foco dentro, Escape y «Cancelar» desisten);
 * si el servidor la rechaza, el motivo se queda aquí y la pregunta sigue abierta.
 */
export default function ConfirmPayout({
  settlement: l,
  account,
  executing,
  error,
  onCancel,
  onConfirm,
}: {
  settlement: Settlement;
  account: PayoutAccountSummary | undefined;
  executing: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      open
      role="alertdialog"
      title="Registrar dispersión de prueba"
      description={`${TEST_MODE_NOTICE}.`}
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="btn btn-secundario" onClick={onCancel}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primario" disabled={executing} onClick={onConfirm}>
            {executing ? 'Registrando…' : 'Confirmar dispersión de prueba'}
          </button>
        </>
      }
    >
      <p>
        Vas a registrar una <strong>dispersión de prueba</strong> de <strong>{cop(l.monto_a_pagar)}</strong> a{' '}
        <strong>{l.agencies?.nombre ?? 'la agencia'}</strong> ({accountText(account)}).
      </p>
      {error && <ErrorAlert className="mt-3">{error}</ErrorAlert>}
    </Dialog>
  );
}
