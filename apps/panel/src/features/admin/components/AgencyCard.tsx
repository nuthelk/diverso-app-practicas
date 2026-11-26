import type { Dispatch, FormEvent, SetStateAction } from 'react';
import StatusPill from '@/shared/ui/StatusPill';
import Avatar from '@/shared/ui/Avatar';
import { proseDate } from '@/shared/lib/format';
import type { Agency, VerificationLog } from '@/features/agencies/model/agency';
import { validityText } from '@/features/agencies/model/verification';
import type { ActionType } from '../model/admin';
import AgencyActionForm from './AgencyActionForm';
import AgencyHistory from './AgencyHistory';

export default function AgencyCard({
  agency: a,
  action,
  historyOpen,
  history,
  validityDate,
  setValidityDate,
  reason,
  setReason,
  confirmed,
  setConfirmed,
  processing,
  actionError,
  onOpen,
  onCancel,
  onExecute,
  onHistory,
}: {
  agency: Agency;
  /** Acción en curso sobre esta agencia (null si no hay formulario abierto). */
  action: ActionType | null;
  historyOpen: boolean;
  history: VerificationLog[];
  /** Los valores los guarda el padre: cada uno con su setter. */
  validityDate: string;
  setValidityDate: Dispatch<SetStateAction<string>>;
  reason: string;
  setReason: Dispatch<SetStateAction<string>>;
  confirmed: boolean;
  setConfirmed: Dispatch<SetStateAction<boolean>>;
  processing: boolean;
  actionError: string;
  onOpen: (type: ActionType) => void;
  onCancel: () => void;
  onExecute: (e: FormEvent<HTMLFormElement>) => void;
  onHistory: () => void;
}) {
  const validity = validityText(a);

  return (
    <li className="tarjeta overflow-hidden">
      <div className="flex items-center gap-3 px-5 pt-4 pb-3">
        <Avatar initials={a.nombre} size={44} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-destacado max-sm:break-words max-sm:whitespace-normal">{a.nombre}</h2>
          <div className="text-detalle text-tinta-2">
            {a.ciudad}
            {a.created_at ? ` · registrada el ${proseDate(a.created_at)}` : ''}
          </div>
        </div>
        <StatusPill status={a.estado_verificacion} />
      </div>

      <dl className="grid gap-x-6 gap-y-3 border-t border-linea px-5 py-4 sm:grid-cols-3">
        <div>
          <dt className="text-detalle text-tinta-2">RNT</dt>
          <dd className="text-destacado font-semibold tabular-nums">{a.numero_rnt}</dd>
        </div>
        <div>
          <dt className="text-detalle text-tinta-2">Matrícula mercantil</dt>
          <dd className="text-destacado font-semibold tabular-nums">{a.matricula_camara_comercio}</dd>
        </div>
        <div>
          <dt className="text-detalle text-tinta-2">Vigencia</dt>
          <dd className={`font-bold ${validity.className}`}>{validity.text}</dd>
        </div>
        {(a.email || a.telefono) && (
          <div className="sm:col-span-3">
            <dt className="text-detalle text-tinta-2">Contacto</dt>
            <dd>{[a.email, a.telefono].filter(Boolean).join(' · ')}</dd>
          </div>
        )}
      </dl>

      {a.estado_verificacion === 'rechazado' && a.motivo_rechazo && (
        <p className="mx-5 mb-4 rounded-campo bg-heliconia-bg px-3.5 py-3 text-detalle text-heliconia">
          Motivo del rechazo: {a.motivo_rechazo}
        </p>
      )}

      {action && (
        <AgencyActionForm
          agency={a}
          type={action}
          validityDate={validityDate}
          setValidityDate={setValidityDate}
          reason={reason}
          setReason={setReason}
          confirmed={confirmed}
          setConfirmed={setConfirmed}
          processing={processing}
          error={actionError}
          onSubmit={onExecute}
          onCancel={onCancel}
        />
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-linea px-5 py-3">
        <button className="btn btn-texto -ml-3" aria-expanded={historyOpen} onClick={onHistory}>
          {historyOpen ? 'Ocultar historial' : 'Ver historial'}
        </button>
        <div className="flex-1"></div>
        {!action &&
          (a.estado_verificacion === 'pendiente' ? (
            <>
              <button className="btn btn-peligro" onClick={() => onOpen('reject')}>
                Rechazar
              </button>
              <button className="btn btn-primario" onClick={() => onOpen('verify')}>
                Verificar
              </button>
            </>
          ) : a.estado_verificacion === 'verificado' ? (
            <>
              <button className="btn btn-peligro" onClick={() => onOpen('reject')}>
                Quitar verificación
              </button>
              <button className="btn btn-primario" onClick={() => onOpen('renew')}>
                Renovar vigencia RNT
              </button>
            </>
          ) : (
            <button className="btn btn-secundario" onClick={() => onOpen('verify')}>
              Verificar agencia
            </button>
          ))}
      </div>

      {historyOpen && <AgencyHistory history={history} />}
    </li>
  );
}
