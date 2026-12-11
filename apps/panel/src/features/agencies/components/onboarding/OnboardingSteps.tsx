const STEPS = [
  { title: 'Registra tus datos', text: 'Nombre, RNT y matrícula mercantil de tu agencia.' },
  { title: 'Verificamos', text: 'Revisamos tu RNT y te avisamos por correo.' },
  { title: 'Publica y vende', text: 'Crea planes con fechas y cupos, y recibe pagos.' },
];

/** Colores de la lista sobre el fondo de la página (`plain`) o sobre el bloque oscuro (`hero`). */
const TONES = {
  plain: { edge: 'border-line-strong', ink: 'text-ink', sub: 'text-ink-3', line: 'after:bg-line-strong', gap: 'pb-6', title: 'text-body', text: 'text-detail' },
  hero: { edge: 'border-on-hero-2', ink: 'text-on-hero', sub: 'text-on-hero-2', line: 'after:bg-hero-line', gap: 'pb-7', title: 'text-lead', text: 'text-body' },
} as const;

/**
 * Los tres pasos para empezar a vender (Registra tus datos, Verificamos, Publica y vende) en una lista vertical
 * numerada. `current` marca el paso en el que está la persona; sin él, la lista solo informa.
 */
export default function OnboardingSteps({ label, current, tone = 'plain' }: { label: string; current?: number; tone?: keyof typeof TONES }) {
  const t = TONES[tone];

  return (
    <ol aria-label={label}>
      {STEPS.map((step, i) => (
        <li
          key={step.title}
          aria-current={i === current ? 'step' : undefined}
          className={`relative grid grid-cols-[30px_minmax(0,1fr)] gap-x-3.5 ${t.gap} last:pb-0 after:absolute after:top-9 after:bottom-1.5 after:left-[15px] after:w-px last:after:hidden ${t.line}`}
        >
          <span
            aria-hidden="true"
            className={`grid size-[30px] place-items-center rounded-full border font-display text-body font-semibold ${
              i === current ? 'border-primary bg-primary text-on-primary' : `${t.edge} ${t.ink}`
            }`}
          >
            {i + 1}
          </span>
          <div>
            <b className={`block pt-1 font-semibold ${t.title} ${t.ink}`}>{step.title}</b>
            <p className={`mt-0.5 ${t.text} ${t.sub}`}>{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
