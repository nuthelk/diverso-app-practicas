import type { PhotoName } from '@/lib/photo-credits';

export type CategoryId = 'adventure' | 'nature' | 'culture' | 'food' | 'relax' | 'urban';

/** Filtro sin categoría elegida. */
export const ALL = 'all';

/** Las seis categorías de la app, en su mismo orden. */
export const CATEGORIES: readonly { id: CategoryId; label: string }[] = [
  { id: 'adventure', label: 'Aventura' },
  { id: 'nature', label: 'Naturaleza' },
  { id: 'culture', label: 'Cultura' },
  { id: 'food', label: 'Gastronomía' },
  { id: 'relax', label: 'Relax' },
  { id: 'urban', label: 'Urbano' },
];

export interface Place {
  photo: PhotoName;
  name: string;
  alt: string;
  category: CategoryId;
  /** Punto que no se puede perder al recortar la foto, como `object-position`. */
  focus?: string;
}

export const PLACES: readonly Place[] = [
  { photo: 'cerro-tusa', name: 'Cerro Tusa, Venecia', alt: 'Cerro Tusa, una montaña con forma de pirámide entre colinas verdes', category: 'adventure' },
  { photo: 'salto-del-buey', name: 'Salto del Buey, La Ceja', alt: 'Cascada alta que cae entre paredes de roca y bosque', category: 'nature' },
  { photo: 'guatape-zocalos', name: 'Calle de los Zócalos, Guatapé', alt: 'Calle empedrada con casas de colores y zócalos pintados', category: 'culture' },
  { photo: 'necocli-coast', name: 'Necoclí, mar Caribe', alt: 'Palmeras y olas en la costa de Necoclí', category: 'relax' },
  { photo: 'cauca-river-kayaks', name: 'Río Cauca, La Pintada', alt: 'Kayaks en el río Cauca con los Farallones de La Pintada al fondo', category: 'adventure' },
  { photo: 'comuna-13', name: 'Comuna 13, Medellín', alt: 'Casas de colores apiladas en la ladera de la Comuna 13', category: 'urban' },
  { photo: 'dormilon-river', name: 'Río Dormilón, San Luis', alt: 'Cascada que cae en un pozo verde rodeado de selva', category: 'nature', focus: '85% 50%' },
  { photo: 'jardin-basilica', name: 'Cafés de la plaza, Jardín', alt: 'Cafés con sombrillas junto a la basílica de piedra de Jardín', category: 'food', focus: '10% 50%' },
  { photo: 'sonson-paramo', name: 'Páramo de Sonsón', alt: 'Nubes rosadas al atardecer sobre el páramo de Sonsón', category: 'nature' },
  { photo: 'jardin-plaza', name: 'Plaza de Jardín', alt: 'Sillas y mesas pintadas de colores en la plaza de Jardín', category: 'culture', focus: '30% 50%' },
  { photo: 'cock-of-the-rock', name: 'Gallito de roca, Jardín', alt: 'Gallito de roca, un ave de cabeza naranja, posado en una rama', category: 'nature', focus: '42% 50%' },
  { photo: 'sylph-hummingbird', name: 'Colibrí silfo, Jardín', alt: 'Colibrí silfo de cola larga posado en una rama', category: 'nature' },
];

/** ¿Un lugar de esta categoría queda dentro del filtro elegido? */
export const matchesFilter = (category: string, filter: string): boolean => filter === ALL || category === filter;

/** Resultado del filtro en palabras: el atenuado de las fotos no se oye en un lector de pantalla. */
export const filterStatus = (count: number, label: string): string => `${count} ${count === 1 ? 'lugar' : 'lugares'} en ${label}`;
