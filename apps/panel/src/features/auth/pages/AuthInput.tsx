import { useState, type InputHTMLAttributes } from 'react';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';

/**
 * Campo de las pantallas de entrada: el ícono a la izquierda y, con `reveal`, el botón para ver u ocultar lo escrito
 * (la contraseña). Recibe lo que `Field` le pasa al control (`id`, `aria-*`) además de las props de un <input>.
 */
export default function AuthInput({
  icon,
  reveal = false,
  type = 'text',
  ...props
}: { icon: string; reveal?: boolean } & Omit<InputHTMLAttributes<HTMLInputElement>, 'className'>) {
  const [shown, setShown] = useState(false);

  return (
    <span className="relative block">
      <Icon path={icon} className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
      <input {...props} type={reveal && shown ? 'text' : type} className={`field pl-10 ${reveal ? 'pr-11' : ''}`} />
      {reveal && (
        <button
          type="button"
          aria-label="Mostrar contraseña"
          aria-pressed={shown}
          onClick={() => setShown((s) => !s)}
          className="absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-soft text-ink-3 hover:bg-hover hover:text-ink"
        >
          <Icon path={shown ? ICONS['eye-off'] : ICONS.eye} className="size-4" />
        </button>
      )}
    </span>
  );
}
