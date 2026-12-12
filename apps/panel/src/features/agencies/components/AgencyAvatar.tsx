import { useState } from 'react';
import { agencyColor, agencyInitials } from '../model/logo';
import type { Agency } from '../model/agency';

export default function AgencyAvatar({
  agency,
  size = 40,
  decorative = false,
  round = false,
}: {
  agency: Pick<Agency, 'id' | 'nombre' | 'logo_url'>;
  size?: number;
  /** Junto al nombre de la agencia el avatar no aporta nada a un lector de pantalla. */
  decorative?: boolean;
  /** Un círculo en vez de la esquina «brote» (el botón de la cuenta en la barra superior). */
  round?: boolean;
}) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const shape = round ? 'rounded-full' : 'rounded-block';

  const logo = agency.logo_url || null;
  const showImage = logo !== null && logo !== brokenUrl;

  return showImage ? (
    <img
      src={logo}
      alt={decorative ? '' : `Logo de ${agency.nombre}`}
      style={{ width: size, height: size }}
      className={`shrink-0 ${shape} border border-line bg-surface object-cover`}
      onError={() => setBrokenUrl(logo)}
    />
  ) : (
    <div
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : `Iniciales de ${agency.nombre}`}
      aria-hidden={decorative ? 'true' : undefined}
      className={`flex shrink-0 items-center justify-center ${shape} font-bold tracking-wide text-white`}
      style={{ width: size, height: size, fontSize: size * 0.36, backgroundColor: agencyColor(agency.id) }}
    >
      {agencyInitials(agency.nombre)}
    </div>
  );
}
