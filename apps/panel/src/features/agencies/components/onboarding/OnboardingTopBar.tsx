import Avatar from '@/shared/ui/Avatar';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { AuthBrand, ThemeToggleButton } from '@/features/auth/components/AuthLayout';
import { useAuth } from '@/features/auth/model/auth';
import { useSignOut } from '@/features/auth/hooks/useSignOut';

/**
 * La barra de la pantalla enfocada del registro: la marca, el tema, quién entró y «Cerrar sesión». Sin riel de por
 * medio, quien aún no registra su agencia puede salir o cambiar el tema desde aquí. La sesión solo conoce el correo
 * (el nombre vive en el perfil), así que el correo hace de nombre.
 */
export default function OnboardingTopBar() {
  const { email } = useAuth();
  const signOut = useSignOut();

  return (
    <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 sm:px-8">
      <AuthBrand />
      <div className="flex items-center gap-3">
        <ThemeToggleButton />
        {email && (
          <div className="flex min-w-0 items-center gap-2 text-detail font-semibold">
            <Avatar initials={email} size={26} round />
            <span className="max-w-[28ch] truncate max-sm:hidden">{email}</span>
          </div>
        )}
        <button type="button" className="btn btn-text btn-sm" onClick={() => signOut()}>
          <Icon path={ICONS.logout} className="size-4" />
          Cerrar sesión
        </button>
      </div>
    </header>
  );
}
