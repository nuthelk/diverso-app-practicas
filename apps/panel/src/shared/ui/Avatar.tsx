export default function Avatar({ initials, size = 34 }: { initials: string; size?: number }) {
  const letters =
    initials
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join('') || '?';

  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-brote bg-helecho font-bold text-sobre-helecho"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {letters}
    </div>
  );
}
