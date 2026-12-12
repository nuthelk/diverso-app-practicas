import type { ReactNode } from 'react';

export interface BarRow {
  key: string;
  label: ReactNode;
  /** Largo de la barra, de 0 a 1 (con `aside`, sobre el total; con `after`, quien llama suele medirlo contra la mayor). */
  ratio: number;
  /** Lo que se escribe: a la derecha del nombre (`aside`) o a continuación de la barra (`after`). */
  value: ReactNode;
  /** Relleno de la barra (token del tema): `bg-primary` por defecto. */
  fill?: string;
}

/**
 * Barras horizontales hechas con HTML (el texto se ajusta solo al ancho de la tarjeta, en claro y oscuro). Todo el
 * grupo es una imagen para el lector de pantalla: [label] dice los valores; lo de adentro es solo visual.
 * `aside`: nombre y valor arriba, barra debajo (con [mark], una raya vertical de referencia, p. ej. la media).
 * `after`: nombre arriba y, debajo, la barra con el valor pegado a su punta.
 */
export default function BarRows({
  label,
  rows,
  layout = 'after',
  mark,
}: {
  label: string;
  rows: BarRow[];
  layout?: 'aside' | 'after';
  /** Posición (0 a 1) de la raya de referencia sobre cada barra. */
  mark?: number | null;
}) {
  return (
    <div role="img" aria-label={label} className="grid gap-3.5">
      {rows.map((r) => {
        const ratio = Math.max(0, Math.min(1, r.ratio));
        const fill = r.fill ?? 'bg-primary';
        // Sin nada: una raya mínima, para que se vea que la fila está y vale cero.
        const zero = <div className="h-full w-0.5 shrink-0 bg-edge"></div>;
        return layout === 'aside' ? (
          <div key={r.key}>
            <div className="flex items-baseline justify-between gap-3 text-detail">
              <span className="min-w-0">{r.label}</span>
              <span className="figure shrink-0 font-bold">{r.value}</span>
            </div>
            <div className="relative mt-1.5 h-4 rounded-[3px] bg-line">
              {ratio > 0 ? <div className={`h-full rounded-[3px] ${fill}`} style={{ width: `${ratio * 100}%` }}></div> : zero}
              {mark != null && (
                <span
                  className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 bg-ink ring-2 ring-surface"
                  style={{ left: `${mark * 100}%` }}
                ></span>
              )}
            </div>
          </div>
        ) : (
          <div key={r.key}>
            <div className="text-detail">{r.label}</div>
            <div className="mt-1 flex h-5 items-center gap-2">
              {/* La barra se mide sobre lo que queda tras dejar sitio al valor, que va pegado a su punta. */}
              {ratio > 0 ? (
                <div className={`h-full shrink-0 rounded-[3px] ${fill}`} style={{ width: `calc((100% - 8rem) * ${ratio})` }}></div>
              ) : (
                zero
              )}
              <span className="figure shrink-0 text-detail whitespace-nowrap">{r.value}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
