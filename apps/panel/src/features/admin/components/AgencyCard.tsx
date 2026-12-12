import { useId, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from 'react';
import StatusPill from '@/shared/ui/StatusPill';
import Avatar from '@/shared/ui/Avatar';
import Icon from '@/shared/ui/Icon';
import Notice from '@/shared/ui/Notice';
import { ICONS } from '@/shared/ui/icons';
import { proseDate } from '@/shared/lib/format';
import type { Agency, VerificationLog } from '@/features/agencies/model/agency';
import { validityText } from '@/features/agencies/model/verification';
import type { ActionType } from '../model/admin';
import AgencyActionForm from './AgencyActionForm';
import AgencyHistory from './AgencyHistory';

/** Lo que la agencia no llenó (teléfono, correo y WhatsApp son opcionales en la base) se marca con una raya. */
const orDash = (value: string | null) => (value ?? '').trim() || '—';

/**
 * La ficha de la agencia seleccionada: sus datos de registro, la vigencia de su RNT, el motivo si fue rechazada, el
 * formulario de la acción en curso (verificar, rechazar o renovar la vigencia) y el historial. Los botones de abajo
 * ofrecen lo que corresponde a su estado.
 */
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
  const nameId = useId();
  const validity = validityText(a);
  const details: [string, ReactNode][] = [
    ['RNT', a.numero_rnt],
    ['Matrícula mercantil', a.matricula_camara_comercio],
    ['Ciudad', a.ciudad],
    ['Teléfono', orDash(a.telefono)],
    ['Correo', orDash(a.email)],
    ['WhatsApp', orDash(a.whatsapp)],
    ['Enviada', a.created_at ? proseDate(a.created_at) : '—'],
    ['Vigencia', <span className={`font-semibold ${validity.className}`}>{validity.text}</span>],
  ];

  return (
    <section className="card overflow-hidden" aria-labelledby={nameId}>
      <header className="flex items-center justify-between gap-3 px-4.5 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar initials={a.nombre} size={40} tone="auto" />
          <div className="min-w-0">
            <h2 id={nameId} className="text-section leading-tight [overflow-wrap:anywhere]">
              {a.nombre}
            </h2>
            <p className="text-detail text-ink-3">{a.ciudad}</p>
          </div>
        </div>
        <StatusPill status={a.estado_verificacion} />
      </header>

      <div className="grid gap-4 px-4.5 pb-4">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-detail">
          {details.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-ink-3">{label}</dt>{' '}
              <dd className="text-right font-medium tabular-nums [overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
        </dl>

        {a.descripcion.trim() && (
          <div>
            <h3 className="section-title mb-1">Descripción</h3>
            <p className="text-body leading-relaxed whitespace-pre-line text-ink-2 [overflow-wrap:anywhere]">{a.descripcion}</p>
          </div>
        )}

        {a.estado_verificacion === 'rechazado' && a.motivo_rechazo && (
          <p className="rounded-block bg-bad-soft px-3.5 py-3 text-detail text-bad">Motivo del rechazo: {a.motivo_rechazo}</p>
        )}

        {action ? (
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
        ) : (
          a.estado_verificacion !== 'verificado' && <Notice tone="info">Revisa el RNT en el Registro Nacional de Turismo antes de verificar.</Notice>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-line px-4.5 py-3">
        <button className="btn btn-text -ml-3" aria-expanded={historyOpen} onClick={onHistory}>
          {historyOpen ? 'Ocultar historial' : 'Ver historial'}
        </button>
        <div className="flex-1"></div>
        {!action &&
          (a.estado_verificacion === 'pendiente' ? (
            <>
              <button className="btn btn-danger" onClick={() => onOpen('reject')}>
                <Icon path={ICONS.x} className="size-4" />
                Rechazar
              </button>
              <button className="btn btn-primary" onClick={() => onOpen('verify')}>
                <Icon path={ICONS['shield-check']} className="size-4" />
                Verificar agencia
              </button>
            </>
          ) : a.estado_verificacion === 'verificado' ? (
            <>
              <button className="btn btn-danger" onClick={() => onOpen('reject')}>
                <Icon path={ICONS.x} className="size-4" />
                Quitar verificación
              </button>
              <button className="btn btn-primary" onClick={() => onOpen('renew')}>
                Renovar vigencia RNT
              </button>
            </>
          ) : (
            <button className="btn btn-secondary" onClick={() => onOpen('verify')}>
              <Icon path={ICONS['shield-check']} className="size-4" />
              Verificar agencia
            </button>
          ))}
      </footer>

      {historyOpen && <AgencyHistory history={history} />}
    </section>
  );
}
