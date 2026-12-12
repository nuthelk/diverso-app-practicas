const TONES = {
  ink: 'bg-primary text-on-primary',
  neutral: 'bg-sunken text-ink-2',
  green: 'bg-tint-green text-tint-green-ink',
  blue: 'bg-tint-blue text-tint-blue-ink',
  amber: 'bg-tint-amber text-tint-amber-ink',
  rose: 'bg-tint-rose text-tint-rose-ink',
} as const;

const TINTS = ['green', 'blue', 'amber', 'rose'] as const;

export type AvatarTone = keyof typeof TONES | 'auto';

/** Un color de la paleta de tintes que siempre es el mismo para el mismo nombre (así una persona no cambia de color). */
function tintOf(name: string) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return TINTS[hash % TINTS.length];
}

/**
 * Las iniciales de una persona o agencia sobre un color. Con `round` van en un círculo (el botón de la cuenta en la barra
 * superior); sin él, en un bloque de esquinas redondeadas. `tone` es `ink` (negro, la cuenta propia) por defecto; con `auto`
 * toma un tinte (verde, azul, ámbar o rosa) según el nombre, para distinguir a quienes salen en una lista.
 */
export default function Avatar({
  initials,
  size = 34,
  round = false,
  tone = 'ink',
}: {
  initials: string;
  size?: number;
  round?: boolean;
  tone?: AvatarTone;
}) {
  const letters =
    initials
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join('') || '?';

  return (
    <div
      className={`flex shrink-0 items-center justify-center ${round ? 'rounded-full' : 'rounded-block'} ${TONES[tone === 'auto' ? tintOf(initials) : tone]} font-bold tracking-wide`}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {letters}
    </div>
  );
}
