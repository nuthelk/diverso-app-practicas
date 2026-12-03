import { useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import Logo from '@/shared/ui/Logo';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import Avatar from '@/shared/ui/Avatar';
import StatusPill from '@/shared/ui/StatusPill';
import RefreshDataButton from '@/shared/ui/RefreshDataButton';
import { NOTICE_TONES } from '@/shared/ui/tones';
import AccountMenu from '@/features/auth/components/AccountMenu';
import { verificationNotice } from '../model/verification';
import { rntValidity } from '../model/agency';
import { isActive, SECTIONS } from '../model/navigation';
import { useShellAgency } from '../hooks/useShellAgency';
import AgencyAvatar from './AgencyAvatar';

/** El perfil no es una pestaña (esas son el trabajo diario): se abre desde el menú de la cuenta. */
const ACCOUNT_LINKS = [{ path: '/perfil', text: 'Perfil de la agencia', icon: ICONS.building }];

/**
 * El marco del panel («Tablero operativo»): una barra superior sobre el monte con la marca, las secciones, el
 * «Modo de prueba», «Actualizar datos» y el menú de cuenta. La misma barra de secciones es la de pestañas en pantallas anchas y la
 * barra inferior en el celular (un solo marcado, sin repetir las secciones).
 */
export default function Shell({ children }: { children: ReactNode }) {
  const path = useLocation().pathname;
  const agency = useShellAgency(path);
  const main = useRef<HTMLElement>(null);

  /** Aviso principal sobre el estado de la agencia (uno a la vez, el más urgente). */
  const notice = agency ? verificationNotice(agency) : null;

  return (
    <>
      <button type="button" className="skip-link" onClick={() => main.current?.focus()}>
        Saltar al contenido
      </button>

      <header className="canopy sticky top-0 z-40 flex min-h-[60px] items-center gap-3 bg-forest px-4 py-2 text-on-forest lg:gap-5 lg:px-8">
        <a href="#/dashboard" className="mr-2 flex min-w-0 items-center gap-2.5 no-underline" aria-label="Diverso, panel de agencias, ir al resumen">
          <span className="grid size-[34px] shrink-0 place-items-center rounded-bud bg-forest-2">
            <Logo size={22} />
          </span>{' '}
          <b className="text-lead">Diverso</b>{' '}
          <small className="hidden text-detail text-on-forest-2 min-[1560px]:block">Panel de agencias</small>
        </a>

        {/* Pestañas desde `lg`; debajo de `lg` la misma lista es la barra inferior, fija sobre la zona segura del teléfono. */}
        <nav
          aria-label="Secciones del panel"
          className="max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-40 max-lg:border-t max-lg:border-line max-lg:bg-surface
      max-lg:pb-[env(safe-area-inset-bottom)] max-lg:text-ink-2 max-lg:[--focus-halo:var(--halo)]"
        >
          <ul className="grid h-[68px] grid-cols-6 lg:flex lg:h-auto lg:items-center lg:gap-0.5">
            {SECTIONS.map((s) => {
              const active = isActive(path, s.path);
              return (
                <li key={s.path} className="lg:contents">
                  <a
                    href={'#' + s.path}
                    aria-current={active ? 'page' : undefined}
                    aria-label={s.short ? s.label : undefined}
                    className={`relative flex h-full flex-col items-center gap-[3px] px-0.5 pt-[7px] text-center text-note leading-[1.1] no-underline
      lg:h-auto lg:min-h-11 lg:flex-row lg:rounded-pill lg:px-3 lg:pt-0 lg:text-body lg:text-on-forest lg:transition-colors lg:hover:bg-forest-2
      ${
        active
          ? 'font-extrabold text-ink lg:bg-forest-2 lg:font-bold lg:after:absolute lg:after:inset-x-3 lg:after:bottom-[3px] lg:after:h-[3px] lg:after:rounded-pill lg:after:bg-on-forest'
          : 'font-semibold'
      }`}
                  >
                    <span className={`grid h-7 w-[50px] place-items-center rounded-pill lg:hidden ${active ? 'bg-heliconia text-on-heliconia' : ''}`}>
                      <Icon path={s.icon} className="size-5" />
                    </span>{' '}
                    {s.short ? (
                      <>
                        {/*
                          Con seis secciones, las etiquetas completas caben desde 1560 px (medido con la fuente real); en
                          la barra inferior del celular, «Estadísticas» y «Liquidaciones» se pisarían. El nombre accesible
                          es siempre el completo.
                        */}
                        <span aria-hidden="true" className="min-[1560px]:hidden">
                          {s.short}
                        </span>{' '}
                        <span aria-hidden="true" className="hidden min-[1560px]:inline">
                          {s.label}
                        </span>
                      </>
                    ) : (
                      s.label
                    )}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <p className="sandbox" role="status">
            <Icon path={ICONS.info} className="size-4 max-[380px]:hidden" />{' '}
            <span>
              Modo de prueba<span className="max-[1259px]:hidden">: los pagos no mueven dinero real</span>
            </span>
          </p>
          {/* Las dos acciones de la barra van juntas: así ocupan menos en el celular. */}
          <div className="flex items-center gap-1">
            <RefreshDataButton />
            <AccountMenu
              title={agency?.nombre ?? ''}
              links={ACCOUNT_LINKS}
              avatar={(size, { round }) =>
                agency?.logo_url ? (
                  <AgencyAvatar agency={agency} size={size} round={round} decorative />
                ) : (
                  <Avatar initials={agency?.nombre ?? ''} size={size} round={round} />
                )
              }
              // Siempre un nodo, aunque no dibuje nada: el renglón del estado se
              // dibuja también mientras carga la agencia.
              status={
                <>
                  {agency && (
                    <>
                      {agency.ciudad}{' '}
                      <StatusPill status={agency.estado_verificacion} />
                      {agency.estado_verificacion === 'verificado' && rntValidity(agency) !== 'valid' && (
                        <>
                          {' '}
                          <StatusPill status={rntValidity(agency)} />
                        </>
                      )}
                    </>
                  )}
                </>
              }
            />
          </div>
        </div>
      </header>

      {/* El Resumen muestra estos avisos arriba, con su acción: ahí el banner los repetiría. */}
      {notice && !isActive(path, '/dashboard') && (
        <div className={`px-5 py-3 text-body font-semibold lg:px-8 ${NOTICE_TONES[notice.tone]}`} role="status">
          {notice.text}
        </div>
      )}

      <main id="main-content" tabIndex={-1} ref={main} className="min-w-0 outline-none max-lg:pb-[calc(84px+env(safe-area-inset-bottom))]">
        {children}
      </main>
    </>
  );
}
