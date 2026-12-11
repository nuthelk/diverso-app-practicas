/** Ícono de línea decorativo: el texto que lo acompaña (o el `aria-label` del botón) lo nombra. */
export default function Icon({ path, className = 'size-[18px]' }: { path: string; className?: string }) {
  return (
    <svg
      className={`${className} shrink-0`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}
