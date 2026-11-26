import type { Dispatch, FormEvent, SetStateAction } from 'react';
import Field from '@/shared/ui/Field';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import type { Agency } from '@/features/agencies/model/agency';
import { actionConsequence, submitLabel, type ActionType } from '../model/admin';

export default function AgencyActionForm({
  agency,
  type,
  validityDate,
  setValidityDate,
  reason,
  setReason,
  confirmed,
  setConfirmed,
  processing,
  error,
  onSubmit,
  onCancel,
}: {
  agency: Agency;
  type: ActionType;
  /** Los valores los guarda el padre: cada uno con su setter. */
  validityDate: string;
  setValidityDate: Dispatch<SetStateAction<string>>;
  reason: string;
  setReason: Dispatch<SetStateAction<string>>;
  confirmed: boolean;
  setConfirmed: Dispatch<SetStateAction<boolean>>;
  processing: boolean;
  error: string;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
}) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const submitText = submitLabel(agency, type);

  return (
    <form className="border-t border-linea bg-niebla px-5 py-4" onSubmit={onSubmit}>
      {type === 'reject' ? (
        <Field
          label={`Motivo del ${agency.estado_verificacion === 'verificado' ? 'retiro de la verificación' : 'rechazo'}`}
          help="Lo verá la agencia en su panel."
          control={(attrs) => (
            <textarea
              {...attrs}
              rows={2}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="campo resize-none"
              placeholder="Ej. el número de RNT no coincide con el registro oficial."
            ></textarea>
          )}
        />
      ) : (
        <>
          <Field
            label="RNT vigente hasta"
            className="max-w-64"
            control={(attrs) => (
              <input
                {...attrs}
                type="date"
                required
                min={todayIso}
                value={validityDate}
                onChange={(e) => setValidityDate(e.target.value)}
                className="campo"
              />
            )}
          />
          <label className="mt-3 flex items-start gap-2.5 text-cuerpo text-tinta-2">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-helecho"
            />
            Confirmo que contrasté el RNT {agency.numero_rnt} y la matrícula {agency.matricula_camara_comercio} en las
            fuentes oficiales.
          </label>
        </>
      )}

      <p className="mt-3 text-detalle text-tinta-2">{actionConsequence(agency, type, validityDate)}</p>

      {error && <ErrorAlert className="mt-3 text-detalle">{error}</ErrorAlert>}

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn btn-secundario" onClick={onCancel}>
          Cancelar
        </button>
        {type === 'reject' ? (
          <button type="submit" className="btn btn-peligro" disabled={processing || !reason.trim()}>
            {processing ? 'Guardando…' : submitText}
          </button>
        ) : (
          <button type="submit" className="btn btn-primario" disabled={processing || !confirmed}>
            {processing ? 'Guardando…' : submitText}
          </button>
        )}
      </div>
    </form>
  );
}
