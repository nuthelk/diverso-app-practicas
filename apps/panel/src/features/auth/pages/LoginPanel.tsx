import Icon from '@/shared/ui/Icon';
import Meter from '@/shared/ui/Meter';
import { ICONS } from '@/shared/ui/icons';
import { AuthPanel } from '../components/AuthLayout';

const BENEFITS = [
  { icon: ICONS['shield-check'], text: 'Sello «Verificada RNT» en tus planes' },
  { icon: ICONS.calendar, text: 'Cupos por fecha en tiempo real, sin sobreventa' },
  { icon: ICONS.wallet, text: 'Conciliación clara de tu comisión y del saldo a dispersar' },
];

const PEAKS = [
  { x: 600, y: 230, r0: 18, rings: 15, step: 27, highlight: [4, 10] },
  { x: 90, y: 790, r0: 26, rings: 9, step: 30, highlight: [5] },
  { x: 700, y: 680, r0: 12, rings: 6, step: 22 },
];

const SOLD = 9;
const CAPACITY = 12;

/** Una salida de ejemplo, para que quien aún no tiene cuenta vea qué publicará: no es un dato real. */
function SampleDeparture() {
  return (
    <div
      role="group"
      aria-label="Ejemplo de una salida en el panel"
      className="absolute top-12 right-12 grid w-72 gap-3.5 rounded-card border border-line bg-surface p-4 text-ink shadow-[var(--shadow-pop)]"
    >
      <span className="absolute -top-[11px] right-4 inline-flex min-h-[22px] items-center rounded-pill bg-surface px-2.5 text-note font-semibold text-ink-2 shadow-[inset_0_0_0_1px_var(--line-strong)]">
        Ejemplo
      </span>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-block bg-sunken text-center leading-none">
          <span>
            <small className="block text-[10.5px] font-semibold tracking-wider text-ink-3 uppercase">sáb</small>
            <b className="block font-display text-[19px] font-semibold tabular-nums">12</b>
          </span>
        </span>
        <div className="min-w-0">
          <p className="text-detail font-semibold">Guatapé y Piedra del Peñol</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-note text-ink-3">
            <Icon path={ICONS.clock} className="size-3.5" />
            sáb 12 dic · 7:00 a. m.
          </p>
        </div>
      </div>
      <div className="grid gap-1.5">
        <p className="flex justify-between text-note text-ink-3">
          <span>
            <b className="font-semibold text-ink tabular-nums">{SOLD}</b> de {CAPACITY} cupos
          </span>
          <span>{CAPACITY - SOLD} libres</span>
        </p>
        <Meter value={SOLD} max={CAPACITY} label={`${SOLD} de ${CAPACITY} cupos vendidos`} />
      </div>
    </div>
  );
}

/** El panel de marca del inicio de sesión: lo que gana una agencia, con una salida de ejemplo flotando arriba. */
export default function LoginPanel() {
  return (
    <AuthPanel title="Vende Antioquia al viajero correcto" seed={21} peaks={PEAKS} floating={<SampleDeparture />}>
      <ul className="mt-8 grid gap-3.5">
        {BENEFITS.map((benefit) => (
          <li key={benefit.text} className="flex items-center gap-3.5 text-lead">
            <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-field border border-hero-line bg-on-hero/8">
              <Icon path={benefit.icon} />
            </span>
            {benefit.text}
          </li>
        ))}
      </ul>
    </AuthPanel>
  );
}
