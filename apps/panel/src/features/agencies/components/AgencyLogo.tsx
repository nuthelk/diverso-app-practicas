import Card from '@/shared/ui/Card';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import AgencyAvatar from './AgencyAvatar';
import { useAgencyLogo } from '../hooks/useAgencyLogo';
import type { Agency } from '../model/agency';

/** El control del logo en el perfil: la vista previa, «Subir / Reemplazar / Quitar logo» y el error si algo falla. */
export default function AgencyLogo({
  agency,
  onUpdated,
}: {
  agency: Agency;
  /** Recibe la URL pública nueva, o null cuando se quitó el logo. */
  onUpdated: (logoUrl: string | null) => void;
}) {
  const { busy, error, fileInput, chosen, remove, choose } = useAgencyLogo(agency, onUpdated);
  const logo = agency.logo_url || null;

  return (
    <Card title="Logo">
      <div className="flex flex-wrap items-center gap-5">
        <AgencyAvatar agency={agency} size={72} />

        <div className="min-w-[220px] flex-1">
          <p className="text-detail text-ink-2">
            Los viajeros lo ven junto al nombre de tu agencia en la app. PNG, JPG o WebP de hasta 2 MB. Mientras no subas
            uno, mostramos tus iniciales.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className={`btn ${logo ? 'btn-secondary' : 'btn-primary'}`}
              disabled={busy !== ''}
              onClick={choose}
            >
              {busy === 'uploading' ? 'Subiendo…' : logo ? 'Reemplazar logo' : 'Subir logo'}
            </button>
            {logo && (
              <button type="button" className="btn btn-danger" disabled={busy !== ''} onClick={remove}>
                {busy === 'removing' ? 'Quitando…' : 'Quitar logo'}
              </button>
            )}
          </div>
          {error && <ErrorAlert className="mt-2 text-detail">{error}</ErrorAlert>}
        </div>
      </div>

      <input
        ref={fileInput}
        type="file"
        className="hidden"
        accept="image/png,image/jpeg,image/webp"
        aria-label="Archivo del logo"
        onChange={chosen}
      />
    </Card>
  );
}
