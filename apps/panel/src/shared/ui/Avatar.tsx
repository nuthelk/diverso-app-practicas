/**
 * Las iniciales de una cuenta sobre helecho, con la esquina «brote»; `round` la vuelve un círculo (el botón de la
 * cuenta en la barra superior).
 */
export default function Avatar({ initials, size = 34, round = false }: { initials: string; size?: number; round?: boolean }) {
  const letters =
    initials
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join('') || '?';

  return (
    <div
      className={`flex shrink-0 items-center justify-center ${round ? 'rounded-full' : 'rounded-block'} bg-primary font-bold text-on-primary`}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {letters}
    </div>
  );
}
