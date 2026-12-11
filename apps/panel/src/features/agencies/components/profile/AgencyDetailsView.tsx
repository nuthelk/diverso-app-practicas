import type { Agency } from '../../model/agency';

/** Lo que la agencia no llenó (teléfono, correo y WhatsApp pueden ser null) se dice, no se deja en blanco. */
const orNotRegistered = (value: string | null) => (value ?? '').trim() || 'No registrado';

/** Los datos de contacto y la descripción de la agencia, de lectura. */
export default function AgencyDetailsView({ agency }: { agency: Agency }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      <div>
        <dt className="text-detail text-ink-3">Nombre</dt>
        <dd className="text-body font-semibold [overflow-wrap:anywhere]">{agency.nombre}</dd>
      </div>
      <div>
        <dt className="text-detail text-ink-3">Ciudad</dt>
        <dd className="text-body">{agency.ciudad}</dd>
      </div>
      <div>
        <dt className="text-detail text-ink-3">Teléfono</dt>
        <dd className="text-body">{orNotRegistered(agency.telefono)}</dd>
      </div>
      <div>
        <dt className="text-detail text-ink-3">Correo de contacto</dt>
        <dd className="text-body [overflow-wrap:anywhere]">{orNotRegistered(agency.email)}</dd>
      </div>
      <div className="sm:col-span-2">
        <dt className="text-detail text-ink-3">WhatsApp</dt>
        <dd className="text-body">{orNotRegistered(agency.whatsapp)}</dd>
      </div>
      <div className="sm:col-span-2">
        <dt className="text-detail text-ink-3">Descripción</dt>
        <dd className="max-w-[68ch] text-body whitespace-pre-line text-ink-2 [overflow-wrap:anywhere]">
          {orNotRegistered(agency.descripcion)}
        </dd>
      </div>
    </dl>
  );
}
