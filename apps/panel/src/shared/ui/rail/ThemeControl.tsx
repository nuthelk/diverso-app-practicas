import { useId, useRef, type KeyboardEvent } from 'react';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { chooseTheme, useTheme, type ThemePreference } from '@/shared/lib/theme';
import { railItemClass } from './RailItem';

const OPTIONS: { value: ThemePreference; label: string; icon: string }[] = [
  { value: 'system', label: 'Sistema', icon: ICONS.monitor },
  { value: 'light', label: 'Claro', icon: ICONS.sun },
  { value: 'dark', label: 'Oscuro', icon: ICONS.moon },
];

/**
 * El tema en el riel. Contraído: un solo botón que alterna entre claro y oscuro. Extendido: «Tema» con los tres
 * valores (Sistema / Claro / Oscuro) como grupo de radios; solo el elegido entra con Tab y las flechas eligen la vecina.
 */
export default function ThemeControl({ expanded }: { expanded: boolean }) {
  const labelId = useId();
  const { preference, dark } = useTheme();
  const radios = useRef<(HTMLButtonElement | null)[]>([]);

  if (!expanded) {
    const label = dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
    return (
      <button type="button" aria-label={label} data-tip={label} className={railItemClass(false)} onClick={() => chooseTheme(dark ? 'light' : 'dark')}>
        <Icon path={dark ? ICONS.moon : ICONS.sun} />
      </button>
    );
  }

  function handleKeyDown(e: KeyboardEvent, i: number) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (i + step + OPTIONS.length) % OPTIONS.length;
    chooseTheme(OPTIONS[next].value);
    radios.current[next]?.focus();
  }

  return (
    <div className="flex items-center justify-between gap-2 py-1.5 pr-1 pl-3.5">
      <span id={labelId} className="text-detail text-ink-2">
        Tema
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="inline-flex gap-0.5 rounded-pill bg-sunken p-[3px]">
        {OPTIONS.map((o, i) => {
          const selected = o.value === preference;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={o.label}
              title={o.label}
              tabIndex={selected ? 0 : -1}
              ref={(el) => {
                radios.current[i] = el;
              }}
              className={`grid h-8 w-9 place-items-center rounded-pill transition-colors ${
                selected ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
              }`}
              onClick={() => chooseTheme(o.value)}
              onKeyDown={(e) => handleKeyDown(e, i)}
            >
              <Icon path={o.icon} className="size-4" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
