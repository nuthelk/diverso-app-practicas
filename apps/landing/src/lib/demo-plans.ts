/** Un plan de la demostración: precios ilustrativos, no el catálogo real. */
export interface DemoPlan {
  id: string;
  name: string;
  pricePerPerson: number;
  /** Cupos disponibles en este momento. */
  seats: number;
}

/**
 * Los tres planes de la demostración del comparador; la tarjeta de precio de los pilares usa el primero.
 * El plan B tiene pocos cupos a propósito, para mostrar cómo el comparador lo deja fuera cuando viajan más de tres.
 */
export const DEMO_PLANS: readonly DemoPlan[] = [
  { id: 'A', name: 'Guatapé y el Peñol, día completo', pricePerPerson: 189_000, seats: 20 },
  { id: 'B', name: 'Guatapé, ruta de colores', pricePerPerson: 145_000, seats: 3 },
  { id: 'C', name: 'Santa Fe de Antioquia, pueblo patrimonio', pricePerPerson: 165_000, seats: 8 },
];
