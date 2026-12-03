import { useRef, useState } from 'react';
import { notify } from '@/shared/lib/toast';
import { refreshAll } from '@/shared/lib/useLiveRefresh';
import Icon from './Icon';
import { ICONS } from './icons';

/**
 * «Actualizar datos», en la barra superior: vuelve a pedir en silencio lo que muestran las pantallas abiertas (como al
 * volver a la ventana) y avisa con un toast cuando terminó o si algo no se pudo traer. Mientras corre queda ocupado
 * (`aria-busy`, el ícono gira salvo con movimiento reducido) y otro clic no lo repite.
 * Se adapta al fondo: sobre el monte (`.canopy`) el ícono es claro.
 */
export default function RefreshDataButton() {
  const [busy, setBusy] = useState(false);
  // El estado tarda un dibujo en llegar: un doble clic rápido se frena con la ref.
  const running = useRef(false);

  async function refresh() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const { failed } = await refreshAll();
      notify(failed > 0 ? 'No se pudo actualizar. Revisa tu conexión.' : 'Datos actualizados.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className="grid size-11 shrink-0 place-items-center rounded-pill text-ink transition-colors hover:bg-fog-2
      in-[.canopy]:text-on-forest in-[.canopy]:hover:bg-forest-2"
      aria-label="Actualizar datos"
      title="Actualizar datos"
      aria-busy={busy}
      aria-disabled={busy || undefined}
      onClick={refresh}
    >
      <Icon path={ICONS.refresh} className={`size-5 ${busy ? 'animate-spin motion-reduce:animate-none' : ''}`} />
    </button>
  );
}
