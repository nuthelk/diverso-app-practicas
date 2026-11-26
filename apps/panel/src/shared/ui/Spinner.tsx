/** Indicador de carga decorativo: quien lo usa pone `role="status"` y el texto accesible. */
export default function Spinner({ className = '' }: { className?: string }) {
  return (
    <div
      className={`size-7 animate-spin rounded-full border-2 border-helecho border-t-transparent ${className}`}
      aria-hidden="true"
    ></div>
  );
}
