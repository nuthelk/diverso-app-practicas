/** La paginación de la tabla de compradores: qué filas van en la página pedida y qué rango dice el pie («1–7 de 22»). */

export interface Page<T> {
  rows: T[];
  /** La página que se ve, ya acotada a la primera o a la última (se cuenta desde 1). */
  page: number;
  pages: number;
  /** Posición de la primera y de la última fila de la página dentro del total; 0–0 sin filas. */
  from: number;
  to: number;
  total: number;
}

export function pageOf<T>(rows: T[], page: number, size: number): Page<T> {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(page, 1), pages);
  const start = (current - 1) * size;
  const shown = rows.slice(start, start + size);
  return {
    rows: shown,
    page: current,
    pages,
    from: shown.length > 0 ? start + 1 : 0,
    to: start + shown.length,
    total: rows.length,
  };
}
