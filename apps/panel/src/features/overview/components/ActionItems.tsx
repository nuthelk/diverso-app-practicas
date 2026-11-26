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
    <section className="card mt-5 overflow-hidden" aria-labelledby="h-notices">
      <h2 id="h-notices" className="flex items-center gap-2 border-b border-line bg-fog-2 px-4 py-2.5 text-body">
        Por resolver
        {notices.length > 0 && (
          <>
            {' '}
            <span
              className="figure inline-grid h-6 min-w-6 place-items-center rounded-full bg-heliconia px-1.5 text-detail leading-none font-bold text-on-heliconia"
              data-count=""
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
        <p className="flex items-center gap-2 px-4 py-3 text-ink-2" data-all-clear="">
          <Icon path={ICONS.check} className="size-5 text-fern" />
          Todo al día
        </p>
      ) : (
        <ul>
          {notices.map((a) => (
            <li
              key={a.key}
              data-notice={a.key}
              className={`grid grid-cols-[auto_1fr] items-center gap-x-3.5 gap-y-1.5 border-t border-line px-4 py-2.5 first:border-t-0 sm:grid-cols-[auto_1fr_auto] ${
                a.urgent ? 'bg-heliconia-bg' : ''
              }`}
            >
              <span className={`grid size-9 place-items-center rounded-field ${a.urgent ? 'bg-heliconia text-on-heliconia' : 'bg-fog-2 text-fern'}`}>
                <Icon path={ICONS[NOTICE_ICONS[a.key]]} className="size-5" />
              </span>
              <p className="font-semibold">
                <span className={`section-label mr-1.5 ${a.urgent ? 'text-heliconia' : ''}`}>{a.label}</span>
                {a.text}
              </p>
              {a.action && (
                <a
                  className={`btn btn-sm col-span-full sm:col-span-1 ${a.urgent ? 'btn-urgent' : 'btn-primary'}`}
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
