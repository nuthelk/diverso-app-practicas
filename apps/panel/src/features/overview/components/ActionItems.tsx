import Icon from '@/shared/ui/Icon';
import { ICONS, type IconName } from '@/shared/ui/icons';
import type { OverviewNotice } from '../model/overview';

const NOTICE_ICONS: Record<OverviewNotice['key'], IconName> = {
  verification: 'shield',
  rnt: 'document',
  departures: 'calendar',
  account: 'bank',
};

/** «Por resolver»: lo que pide una acción de la agencia, lo urgente primero; sin nada pendiente, una línea tranquila. */
export default function ActionItems({ notices }: { notices: OverviewNotice[] }) {
  return (
    <section className="tarjeta mt-5 overflow-hidden" aria-labelledby="h-avisos">
      <h2 id="h-avisos" className="flex items-center gap-2 border-b border-linea bg-niebla-2 px-4 py-2.5 text-cuerpo">
        Por resolver
        {notices.length > 0 && (
          <>
            {' '}
            <span
              className="cifra inline-grid h-6 min-w-6 place-items-center rounded-full bg-heliconia px-1.5 text-detalle leading-none font-bold text-sobre-heliconia"
              data-cuenta=""
              aria-hidden="true"
            >
              {notices.length}
            </span>{' '}
            <span className="sr-only">
              ({notices.length} {notices.length === 1 ? 'aviso' : 'avisos'})
            </span>
          </>
        )}
      </h2>

      {notices.length === 0 ? (
        <p className="flex items-center gap-2 px-4 py-3 text-tinta-2" data-al-dia="">
          <Icon path={ICONS.check} className="size-5 text-helecho" />
          Todo al día
        </p>
      ) : (
        <ul>
          {notices.map((a) => (
            <li
              key={a.key}
              data-aviso={a.key}
              className={`grid grid-cols-[auto_1fr] items-center gap-x-3.5 gap-y-1.5 border-t border-linea px-4 py-2.5 first:border-t-0 sm:grid-cols-[auto_1fr_auto] ${
                a.urgent ? 'bg-heliconia-bg' : ''
              }`}
            >
              <span className={`grid size-9 place-items-center rounded-campo ${a.urgent ? 'bg-heliconia text-sobre-heliconia' : 'bg-niebla-2 text-helecho'}`}>
                <Icon path={ICONS[NOTICE_ICONS[a.key]]} className="size-5" />
              </span>
              <p className="font-semibold">
                <span className={`etiqueta-seccion mr-1.5 ${a.urgent ? 'text-heliconia' : ''}`}>{a.label}</span>
                {a.text}
              </p>
              {a.action && (
                <a
                  className={`btn btn-chico col-span-full sm:col-span-1 ${a.urgent ? 'btn-urgente' : 'btn-primario'}`}
                  href={'path' in a.action ? '#' + a.action.path : a.action.url}
                  target={'url' in a.action ? '_blank' : undefined}
                  rel={'url' in a.action ? 'noopener noreferrer' : undefined}
                >
                  {a.action.text}
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
