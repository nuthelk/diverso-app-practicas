import type { ScreenName } from '@/lib/images';
import type { PhotoName } from '@/lib/photo-credits';

/** Un destino del hero: al elegirlo cambian juntas la foto grande, su texto y la ficha que muestra el teléfono. */
export interface ShowcaseDestination {
  id: string;
  /** Texto del botón. */
  label: string;
  where: string;
  summary: string;
  photo: PhotoName;
  photoAlt: string;
  screen: ScreenName;
  screenAlt: string;
}

/** El primero es el que se ve al abrir la página, con o sin JavaScript. */
export const SHOWCASE: readonly ShowcaseDestination[] = [
  {
    id: 'rio-claro',
    label: 'Río Claro',
    where: 'Río Claro, Puerto Triunfo',
    summary: 'Duérmete en el cañón: reserva natural, pozas y noches de bosque.',
    photo: 'rio-claro',
    photoAlt: 'Agua verde y rocas de mármol en el cañón del Río Claro',
    screen: 'plan-rio-claro',
    screenAlt: 'Ficha de un plan en Río Claro en la app Diverso, con la agencia verificada, la fecha, los cupos y el precio final',
  },
  {
    id: 'guatape',
    label: 'Guatapé',
    where: 'Embalse de Guatapé',
    summary: 'Hospedaje frente al embalse, bici de agua y noche de faroles.',
    photo: 'guatape-reservoir',
    photoAlt: 'Islas del embalse de Guatapé vistas desde arriba',
    screen: 'plan-guatape',
    screenAlt: 'Ficha de un plan en Guatapé en la app Diverso, con la agencia verificada, la fecha, los cupos y el precio final',
  },
  {
    id: 'puente-de-occidente',
    label: 'Santa Fe de Antioquia',
    where: 'Puente de Occidente, río Cauca',
    summary: 'Puente colgante, tubing por el Cauca y tarde libre en Santa Fe.',
    photo: 'puente-de-occidente',
    photoAlt: 'Puente de Occidente sobre el río Cauca',
    screen: 'plan-puente-occidente',
    screenAlt: 'Ficha de un plan en el Puente de Occidente en la app Diverso, con la agencia verificada, la fecha, los cupos y el precio final',
  },
  {
    id: 'comuna-13',
    label: 'Comuna 13',
    where: 'Comuna 13, Medellín',
    summary: 'Murales, escaleras eléctricas e historias contadas por la gente del barrio.',
    photo: 'comuna-13',
    photoAlt: 'Casas de colores apiladas en la ladera de la Comuna 13, en Medellín',
    screen: 'plan-comuna-13',
    screenAlt: 'Ficha de un recorrido por la Comuna 13 en la app Diverso, con la agencia verificada, la fecha, los cupos y el precio final',
  },
];
