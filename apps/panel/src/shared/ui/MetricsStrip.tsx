import type { CSSProperties, ReactNode } from 'react';

/** Las cifras del período en una sola franja (5 en escritorio, 3 y 2 en pantallas más angostas), separadas por líneas finas. */
export default function MetricsStrip({ columns = 5, children }: { columns?: number; children: ReactNode }) {
  return (
    <dl className="franja" style={{ '--franja-columnas': columns } as CSSProperties}>
      {children}
    </dl>
  );
}
