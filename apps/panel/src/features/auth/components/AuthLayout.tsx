import { useId, useRef, type ReactNode } from 'react';
import Icon from '@/shared/ui/Icon';
import Logo from '@/shared/ui/Logo';
import Topography, { type TopographyPeak } from '@/shared/ui/Topography';
import { ICONS } from '@/shared/ui/icons';
import { chooseTheme, useTheme } from '@/shared/lib/theme';

/** La marca de Diverso: el colibrí claro sobre un bloque de la tinta principal (el mismo del riel del panel). */
export function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-block bg-primary text-on-primary"
      style={{ width: size, height: size }}
    >
      <Logo size={Math.round(size * 0.6)} />
    </span>
  );
}

/** La marca con su nombre: «Diverso» y «Panel de agencias». */
export function AuthBrand() {
  return (
    <div className="flex items-center gap-2.5 leading-tight">
      <BrandMark />
      <span>
        <b className="block font-display text-lead font-semibold">Diverso</b>
        <small className="text-detail text-ink-3">Panel de agencias</small>
      </span>
    </div>
  );
}

/** Botón que alterna entre el modo claro y el oscuro; su nombre dice a cuál cambia. */
export function ThemeToggleButton() {
  const { dark } = useTheme();
  const label = dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
  return (
    <button type="button" className="icon-button" aria-label={label} title={label} onClick={() => chooseTheme(dark ? 'light' : 'dark')}>
      <Icon path={dark ? ICONS.moon : ICONS.sun} />
    </button>
  );
}

/** Título de una pantalla de entrada y la línea que lo explica. */
export function AuthHeading({ children, lead }: { children: ReactNode; lead: ReactNode }) {
  return (
    <>
      <h1 className="text-[32px] leading-[1.1] tracking-[-0.02em]">{children}</h1>
      <p className="mt-2 text-lead text-ink-2 [&_b]:font-semibold [&_b]:text-ink">{lead}</p>
    </>
  );
}

/**
 * El contenido del panel de marca: las curvas de nivel al fondo, lo que cada pantalla quiera flotar (`floating`), el
 * titular y lo que lo acompaña (`children`), abajo. `peaks` y `seed` dibujan las curvas de esa pantalla.
 */
export function AuthPanel({
  title,
  seed,
  peaks,
  floating,
  children,
}: {
  title: string;
  seed: number;
  peaks: TopographyPeak[];
  floating?: ReactNode;
  children?: ReactNode;
}) {
  const titleId = useId();
  return (
    <aside
      aria-labelledby={titleId}
      className="hero relative isolate flex flex-1 flex-col justify-end overflow-hidden rounded-[28px] bg-hero px-14 py-12 text-on-hero"
    >
      <Topography width={774} height={868} seed={seed} peaks={peaks} />
      {floating}
      <h2 id={titleId} className="max-w-[14ch] text-[44px] leading-[1.05] tracking-[-0.02em] text-balance">
        {title}
      </h2>
      {children}
    </aside>
  );
}

/**
 * El marco de las pantallas de entrada (login y registro): a la izquierda la marca, el tema y el formulario centrado
 * (máx. 380 px); a la derecha, desde `lg`, el panel de marca que cada pantalla arma con `AuthPanel`.
 */
export default function AuthLayout({ children, panel }: { children: ReactNode; panel: ReactNode }) {
  const main = useRef<HTMLElement>(null);

  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[minmax(0,44fr)_minmax(0,56fr)]">
      <button type="button" className="skip-link" onClick={() => main.current?.focus()}>
        Saltar al contenido
      </button>

      <div className="flex min-w-0 flex-col px-5 pt-5 pb-5 sm:px-12 sm:pt-7 sm:pb-6">
        <header className="flex items-center justify-between gap-3">
          <AuthBrand />
          <ThemeToggleButton />
        </header>

        <main ref={main} tabIndex={-1} className="appear mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-8 outline-none">
          {children}
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-note text-ink-3">
          <span>© Diverso · Turismo de Antioquia</span>
          <a href="#/legal/terminos-agencias" className="underline-offset-3 hover:text-ink hover:underline">
            Términos y privacidad
          </a>
        </footer>
      </div>

      <div className="hidden p-4 lg:flex">{panel}</div>
    </div>
  );
}
