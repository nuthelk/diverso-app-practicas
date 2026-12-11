/** Un plan de EJEMPLO: inventado, y la página siempre lo rotula como «Ejemplo». */
export interface ExamplePlan {
  id: string;
  name: string;
  pricePerPerson: number;
  /** Cupos disponibles en este momento. */
  seats: number;
}

/**
 * Los tres planes de EJEMPLO que usan el comparador, el teléfono del hero y la tarjeta de precio de los pilares.
 * El plan B tiene pocos cupos a propósito, para mostrar cómo el comparador lo deja fuera cuando viajan más de tres.
 */
export const EXAMPLE_PLANS: readonly ExamplePlan[] = [
  { id: 'A', name: 'Guatapé y el Peñol, día completo', pricePerPerson: 189_000, seats: 20 },
  { id: 'B', name: 'Guatapé, ruta de colores', pricePerPerson: 145_000, seats: 3 },
  { id: 'C', name: 'Santa Fe de Antioquia, pueblo patrimonio', pricePerPerson: 165_000, seats: 8 },
];
