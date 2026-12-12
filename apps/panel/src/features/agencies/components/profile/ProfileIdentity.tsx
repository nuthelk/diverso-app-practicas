import { useId } from 'react';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Icon from '@/shared/ui/Icon';
import StatusPill from '@/shared/ui/StatusPill';
import { ICONS } from '@/shared/ui/icons';
import { proseDate } from '@/shared/lib/format';
import { useAgencyLogo } from '../../hooks/useAgencyLogo';
import { rntValidity, type Agency } from '../../model/agency';
import { validityText } from '../../model/verification';
import AgencyAvatar from '../AgencyAvatar';

/**
 * La tarjeta de identidad del perfil: el logo (con «Cambiar logo» y «Quitar logo»), el nombre, la ciudad y el estado de
 * verificación, y el RNT con su vigencia y la matrícula, que se muestran pero no se editan.
 */
export default function ProfileIdentity({
  agency,
  onLogoUpdated,
}: {
  agency: Agency;
  /** Recibe la URL pública nueva, o null cuando se quitó el logo. */
  onLogoUpdated: (logoUrl: string | null) => void;
}) {
  const nameId = useId();
  const { busy, error, fileInput, chosen, remove, choose } = useAgencyLogo(agency, onLogoUpdated);
  const logo = agency.logo_url || null;
  const validity = validityText(agency);

  return (
    <section className="card" aria-labelledby={nameId}>
      <div className="flex items-center gap-4 px-4.5 pt-5">
        <AgencyAvatar agency={agency} size={72} />
        <div className="min-w-0">
          <h2 id={nameId} className="text-section leading-tight [overflow-wrap:anywhere]">
            {agency.nombre}
          </h2>
          <p className="mt-0.5 mb-2 flex items-center gap-1.5 text-detail text-ink-3">
            <Icon path={ICONS.pin} className="size-3.5" />
            {agency.ciudad}
          </p>
          {agency.estado_verificacion === 'verificado' ? (
            <span className="pill pill-ok">Verificada RNT</span>
          ) : (
            <StatusPill status={agency.estado_verificacion} />
          )}
        </div>
      </div>

      <div className="px-4.5 pt-3.5 pb-4">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy !== ''} onClick={choose}>
            <Icon path={ICONS.upload} className="size-4" />
            {busy === 'uploading' ? 'Subiendo…' : 'Cambiar logo'}
          </button>
          {logo && (
            <button type="button" className="btn btn-danger btn-sm" disabled={busy !== ''} onClick={remove}>
              {busy === 'removing' ? 'Quitando…' : 'Quitar logo'}
            </button>
          )}
        </div>
        <p className="mt-2 text-note text-ink-3">PNG, JPG o WebP de hasta 2 MB. Sin logo, los viajeros ven tus iniciales.</p>
        {error && <ErrorAlert className="mt-2 text-detail">{error}</ErrorAlert>}
        <input
          ref={fileInput}
          type="file"
          className="hidden"
          accept="image/png,image/jpeg,image/webp"
          aria-label="Archivo del logo"
          onChange={chosen}
        />
      </div>

      <hr className="border-line" />
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 px-4.5 py-4 text-detail">
        <dt className="text-ink-3">RNT</dt>
        <dd className="text-right font-medium tabular-nums">{agency.numero_rnt}</dd>
        <dt className="text-ink-3">Vigente hasta</dt>
        <dd className={`text-right font-medium tabular-nums ${rntValidity(agency) === 'valid' ? '' : validity.className}`}>
          {rntValidity(agency) === 'valid' ? proseDate(agency.rnt_vigente_hasta!) : validity.text}
        </dd>
        <dt className="text-ink-3">Matrícula mercantil</dt>
        <dd className="text-right font-medium tabular-nums">{agency.matricula_camara_comercio}</dd>
      </dl>
      <p className="flex items-start gap-2 border-t border-line px-4.5 py-3 text-detail leading-snug text-ink-3">
        <Icon path={ICONS.lock} className="mt-0.5 size-4" />
        <span>El RNT y la matrícula los revisa el equipo de Diverso; no se editan aquí.</span>
      </p>
    </section>
  );
}
