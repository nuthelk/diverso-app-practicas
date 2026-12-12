/** Paginación en el cliente: la página de filas que se ve y el tramo que dice el paginador («1–12 de 52»). */

export interface Paged<T> {
  items: T[];
  /** Página mostrada, desde 1 (acercada al rango válido). */
  page: number;
  pages: number;
  /** Primera y última fila del tramo, desde 1 (0 y 0 sin filas). */
  from: number;
  to: number;
  total: number;
}

export function paginate<T>(rows: T[], page: number, size: number): Paged<T> {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(page, 1), pages);
  const start = (current - 1) * size;
  const items = rows.slice(start, start + size);
  return { items, page: current, pages, from: items.length ? start + 1 : 0, to: start + items.length, total: rows.length };
}
