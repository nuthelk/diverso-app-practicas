import { Fragment, type ReactNode } from 'react';

export interface Column {
  /** Campo de la fila que muestra la celda cuando no se dibuja a medida. */
  key: string;
  title: string;
  /** Cifras: alineadas a la derecha. */
  num?: boolean;
  /** La celda que encabeza la tarjeta en pantallas angostas (sin título delante). */
  primary?: boolean;
}

/** El texto de una celda sin `cell`: nada para null/undefined y el texto de cualquier otra cosa (también el 0 y false). */
const asText = (v: unknown) => (v == null ? '' : String(v));

/**
 * Tabla de datos. Con ancho suficiente es una tabla; en pantallas angostas (≤ 820 px) cada fila pasa a ser una tarjeta:
 * la columna `primary` arriba y las demás como «título: valor», sin ocultar ningún dato.
 * Si se da `cell`, esa función dibuja TODAS las celdas (recibe la fila y la columna).
 *
 * Al pasar a tarjetas la tabla deja de ser `display: table`; los roles explícitos conservan su semántica para el lector de pantalla.
 */
export default function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  cell,
  empty,
  footer,
  detail,
  className = '',
}: {
  /** Qué contiene la tabla, para el lector de pantalla. */
  caption: string;
  columns: Column[];
  rows: T[];
  rowKey: (row: T) => string;
  cell?: (row: T, column: Column) => ReactNode;
  /** Qué se ve cuando no hay filas (con el motivo y, si se puede, qué hacer). */
  empty?: ReactNode;
  /** Filas de totales (`<tr>`s) dentro del `<tfoot>`. */
  footer?: ReactNode;
  /**
   * Una fila de detalle justo debajo de la fila, de todo el ancho (lo que se despliega al pedir «Ver datos»). Sin nada
   * (null) no se dibuja la fila extra.
   */
  detail?: (row: T) => ReactNode;
  className?: string;
}) {
  return (
    <div className={`ledger-stack overflow-x-auto ${className}`}>
      <table className="ledger" role="table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={c.num ? 'num' : undefined}>
                {c.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.length > 0 ? (
            rows.map((row) => {
              const extra = detail?.(row);
              return (
                <Fragment key={rowKey(row)}>
                  <tr role="row">
                    {columns.map((c) => (
                      <td
                        key={c.key}
                        role="cell"
                        data-th={c.title}
                        data-primary={c.primary ? '' : undefined}
                        className={c.num ? 'num' : undefined}
                      >
                        {cell ? cell(row, c) : asText((row as Record<string, unknown>)[c.key])}
                      </td>
                    ))}
                  </tr>
                  {extra != null && extra !== false && (
                    <tr role="row">
                      {/* `data-primary`: en tarjetas ocupa todo el ancho, sin título delante. */}
                      <td role="cell" colSpan={columns.length} data-primary="">
                        <div className="text-left font-normal">{extra}</div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })
          ) : (
            <tr role="row">
              <td role="cell" colSpan={columns.length} data-primary="" className="text-center text-ink-2">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
        {footer != null && footer !== false && <tfoot role="rowgroup">{footer}</tfoot>}
      </table>
    </div>
  );
}
