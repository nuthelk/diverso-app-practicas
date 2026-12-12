import type { ScreenName } from '@/lib/images';

/** Un paso del viaje y la pantalla de la app donde se hace. */
export interface TourStep {
  title: string;
  text: string;
  screen: ScreenName;
  alt: string;
}

export const STEPS: readonly TourStep[] = [
  {
    title: 'Explora',
    text: 'Busca por categoría o por destino. Todos los planes son de agencias verificadas.',
    screen: 'explore',
    alt: 'Pantalla Explorar de la app Diverso: buscador, categorías, «Lo más reservado» y planes para hacer en pocas horas',
  },
  {
    title: 'Compara',
    text: 'Pon hasta tres planes lado a lado según cuántas personas viajan. El total ya viene calculado.',
    screen: 'compare',
    alt: 'Comparador de la app Diverso con tres planes para dos personas; el del Puente de Occidente tiene el mejor precio',
  },
  {
    title: 'Reserva y paga',
    text: 'Aparta tus cupos y paga dentro de la app con Wompi: tarjeta, PSE, Nequi, Daviplata o Bancolombia.',
    screen: 'checkout',
    alt: 'Pantalla Confirmar y pagar de la app Diverso: el plan de Río Claro, cuántas personas viajan, los medios de pago de Wompi y el total',
  },
  {
    title: 'Viaja y cuenta cómo te fue',
    text: 'Tus viajes quedan en Mis reservas. Al volver, tu reseña le sirve a quien sigue.',
    screen: 'bookings',
    alt: 'Pantalla Mis reservas de la app Diverso, en Historial, con los viajes completados y el botón para reseñarlos',
  },
];
