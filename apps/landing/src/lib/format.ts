/** Pesos colombianos con punto de miles: `$ 1.234.000`. Redondea, porque la animación pasa por valores intermedios. */
export function formatCOP(amount: number): string {
  return '$ ' + String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
