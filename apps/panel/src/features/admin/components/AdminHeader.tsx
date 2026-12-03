import Logo from '@/shared/ui/Logo';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import RefreshDataButton from '@/shared/ui/RefreshDataButton';
import { useAuth } from '@/features/auth/model/auth';
import AccountMenu from '@/features/auth/components/AccountMenu';

const SECTIONS = [
  { id: 'agencies', label: 'Agencias', href: '#/admin' },
  { id: 'payouts', label: 'Dispersiones', href: '#/admin/dispersiones' },
] as const;

/**
 * La barra superior de administración, la misma del panel de agencias: marca, pestañas, el «Modo de prueba» (único
 * en las dos pantallas), «Actualizar datos» y el menú de cuenta con el tema y la salida.
 */
export default function AdminHeader({ active }: { active: 'agencies' | 'payouts' }) {
  const { email } = useAuth();

  return (
    <>
      <button type="button" className="skip-link" onClick={() => document.getElementById('main-content')?.focus()}>
        Saltar al contenido
      </button>

      <header className="canopy sticky top-0 z-40 flex min-h-[60px] flex-wrap items-center gap-x-3 gap-y-1 bg-forest px-4 py-2 text-on-forest lg:gap-x-5 lg:px-8">
        <a href="#/admin" className="mr-2 flex min-w-0 items-center gap-2.5 no-underline" aria-label="Diverso, administración, ir a agencias">
          <span className="grid size-[34px] shrink-0 place-items-center rounded-bud bg-forest-2">
            <Logo size={22} />
          </span>
          <b className="text-lead">Diverso</b>
          <small className="hidden text-detail text-on-forest-2 sm:block">Administración</small>
        </a>

        <nav aria-label="Secciones de administración" className="order-last w-full sm:order-none sm:w-auto">
          <ul className="flex items-center gap-0.5">
            {SECTIONS.map((s) => {
              const current = s.id === active;
              return (
                <li key={s.id}>
                  <a
                    href={s.href}
                    aria-current={current ? 'page' : undefined}
                    className={`relative flex min-h-11 items-center rounded-pill px-3.5 text-body text-on-forest no-underline transition-colors hover:bg-forest-2
              ${current ? 'bg-forest-2 font-bold after:absolute after:inset-x-4 after:bottom-[3px] after:h-[3px] after:rounded-pill after:bg-on-forest' : 'font-semibold'}`}
                  >
                    {s.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <p className="sandbox" role="status">
            <Icon path={ICONS.info} className="size-4 max-[380px]:hidden" />
            <span>
              Modo de prueba<span className="max-[1180px]:hidden">: los pagos no mueven dinero real</span>
            </span>
          </p>
          <div className="flex items-center gap-1">
            <RefreshDataButton />
            {/* `estado` se pasa siempre: el fragmento conserva esa fila aunque aún no haya correo. */}
            <AccountMenu title="Administración" status={<>{email}</>} />
          </div>
        </div>
      </header>
    </>
  );
}
