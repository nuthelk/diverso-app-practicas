import type { ReactNode } from 'react';
import { useLocation } from 'react-router';
import Avatar from '@/shared/ui/Avatar';
import StatusPill from '@/shared/ui/StatusPill';
import PanelFrame from '@/shared/ui/rail/PanelFrame';
import { currentSection, isActive, type NavGroup } from '@/shared/ui/rail/navigation';
import { NOTICE_TONES } from '@/shared/ui/tones';
import { useSignOut } from '@/features/auth/hooks/useSignOut';
import { useUnansweredReviews } from '@/features/reviews/hooks/useUnansweredReviews';
import { unansweredLabel } from '@/features/reviews/model/summary';
import { verificationNotice } from '../model/verification';
import { rntValidity } from '../model/agency';
import { NAV_GROUPS, SECTIONS, TABS } from '../model/navigation';
import { useShellAgency } from '../hooks/useShellAgency';
import AgencyAvatar from './AgencyAvatar';

const BRAND = { href: '#/dashboard', label: 'Diverso, panel de agencias, ir al resumen', subtitle: 'Panel de agencias' };

/** El menú con la insignia de «Reseñas»: cuántas reseñas esperan respuesta (sin ninguna, el menú queda como está). */
function withUnanswered(groups: NavGroup[], unanswered: number): NavGroup[] {
  if (unanswered === 0) return groups;
  return groups.map((group) => ({
    ...group,
    items: group.items.map((item) =>
      item.path === '/resenas' ? { ...item, count: unanswered, countLabel: unansweredLabel(unanswered) } : item,
    ),
  }));
}

/**
 * El marco del panel de la agencia: el riel lateral con las secciones y la cuenta (`PanelFrame`), y el aviso de
 * verificación sobre la página. Lee la agencia para el nombre, el logo y el estado de la cuenta.
 */
export default function Shell({ children }: { children: ReactNode }) {
  const path = useLocation().pathname;
  const agency = useShellAgency(path);
  const unanswered = useUnansweredReviews(agency?.id, path);
  const signOut = useSignOut();
  const section = currentSection(SECTIONS, path);

  /** Aviso principal sobre el estado de la agencia (uno a la vez, el más urgente). */
  const notice = agency ? verificationNotice(agency) : null;

  return (
    <PanelFrame
      brand={BRAND}
      groups={withUnanswered(NAV_GROUPS, unanswered)}
      tabs={TABS}
      activePath={section?.path ?? null}
      title={section?.label ?? 'Panel de agencias'}
      account={{
        name: agency?.nombre ?? '',
        avatar: (size) =>
          agency?.logo_url ? (
            <AgencyAvatar agency={agency} size={size} decorative />
          ) : (
            <Avatar initials={agency?.nombre ?? ''} size={size} />
          ),
        onSignOut: () => void signOut(),
        // Siempre un nodo, aunque no dibuje nada: el renglón del estado se dibuja también mientras carga la agencia.
        status: (
          <>
            {agency && (
              <>
                {agency.ciudad} <StatusPill status={agency.estado_verificacion} />
                {agency.estado_verificacion === 'verificado' && rntValidity(agency) !== 'valid' && (
                  <>
                    {' '}
                    <StatusPill status={rntValidity(agency)} />
                  </>
                )}
              </>
            )}
          </>
        ),
      }}
      // El Resumen muestra estos avisos arriba, con su acción: ahí el banner los repetiría.
      notice={
        notice &&
        !isActive(path, '/dashboard') && (
          <div className={`px-5 py-3 text-body font-semibold lg:px-8 ${NOTICE_TONES[notice.tone]}`} role="status">
            {notice.text}
          </div>
        )
      }
    >
      {children}
    </PanelFrame>
  );
}
