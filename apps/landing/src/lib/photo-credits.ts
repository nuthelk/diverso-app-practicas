/**
 * Crédito de cada foto de `src/assets/photos/`, con el nombre del archivo como clave. Es la única fuente: el pie de la
 * página los muestra todos (Creative Commons exige atribución visible) y `PhotoName` obliga a que toda foto que use un
 * componente tenga el suyo.
 */
export interface PhotoCredit {
  /** Lo que se ve, como sale en el pie. */
  subject: string;
  author: string;
  license: string;
  licenseUrl: string;
  /** Página del archivo en Wikimedia Commons. */
  sourceUrl: string;
}

const byShareAlike = (version: '2.0' | '3.0' | '4.0') => ({
  license: `CC BY-SA ${version}`,
  licenseUrl: `https://creativecommons.org/licenses/by-sa/${version}/`,
});
const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;

export const PHOTO_CREDITS = {
  'rio-claro': { subject: 'Cañón del Río Claro', author: 'Motero colombia', ...byShareAlike('4.0'), sourceUrl: commons('Reserva_Natural_R%C3%ADo_Claro_118.jpg') },
  'guatape-reservoir': { subject: 'Embalse de Guatapé', author: 'Wilc82', ...byShareAlike('3.0'), sourceUrl: commons('Guatap%C3%A9_Colombia.jpg') },
  'puente-de-occidente': { subject: 'Puente de Occidente', author: 'Toalcaraz', ...byShareAlike('4.0'), sourceUrl: commons('Puente_de_Occidente_-_Antioquia.jpg') },
  'comuna-13': { subject: 'Comuna 13', author: 'Bernard Gagnon', ...byShareAlike('4.0'), sourceUrl: commons('Comuna_13,_Medell%C3%ADn_07.jpg') },
  'cerro-tusa': { subject: 'Cerro Tusa', author: 'Alejandro Bayer Tamayo', ...byShareAlike('2.0'), sourceUrl: commons('Desde_la_v%C3%ADa_a_Pueblito_-_Camilo_C._-_Cerro_de_la_Tusa_-_Flickr_-_Alejandro_Bayer.jpg') },
  'salto-del-buey': { subject: 'Salto del Buey', author: 'Marcas1613', ...byShareAlike('4.0'), sourceUrl: commons('Salto_del_Buey.jpg') },
  'guatape-zocalos': { subject: 'Calle de los Zócalos', author: 'Aliman5040', ...byShareAlike('3.0'), sourceUrl: commons('Calle_de_los_z%C3%B3calos_en_Guatap%C3%A9.JPG') },
  'necocli-coast': { subject: 'Necoclí', author: 'Liu Idárraga Orozco', ...byShareAlike('4.0'), sourceUrl: commons('Bajo_Cariban%C3%A1,_vista_desde_el_Cerro_del_%C3%81guila_-_Liu_Id%C3%A1rraga_Orozco.jpg') },
  'cauca-river-kayaks': { subject: 'Río Cauca en La Pintada', author: 'Jaime Henao Támesis', ...byShareAlike('4.0'), sourceUrl: commons('R%C3%ADo_Cauca_(La_Pintada_Antioquia_-_Colombia).jpg') },
  'dormilon-river': { subject: 'Río Dormilón', author: 'SanLuis2522', ...byShareAlike('4.0'), sourceUrl: commons('Charco_y_Casacada_la_Planta.jpg') },
  'jardin-basilica': { subject: 'Basílica de Jardín', author: 'Xemenendura', ...byShareAlike('4.0'), sourceUrl: commons('Catedral_y_plaza.jpg') },
  'sonson-paramo': { subject: 'Páramo de Sonsón', author: 'ElUsuarioDesconocido', ...byShareAlike('4.0'), sourceUrl: commons('P%C3%A1ramo_de_Sons%C3%B3n.jpg') },
  'jardin-plaza': { subject: 'Plaza de Jardín', author: 'Ricardo Macía Lalinde', ...byShareAlike('3.0'), sourceUrl: commons('Vista_a_la_plaza_principal_jardin.JPG') },
  'cock-of-the-rock': { subject: 'Gallito de roca', author: 'Charles J. Sharp', ...byShareAlike('4.0'), sourceUrl: commons('Andean_cock-of-the-rock_(Rupicola_peruvianus_sanguinolentus)_male_Antioquia_2.jpg') },
  'sylph-hummingbird': { subject: 'Colibrí silfo', author: 'Félix Uribe', ...byShareAlike('2.0'), sourceUrl: commons('Aglaiocercus_kingii_Cometa_verdiazul_Long-tailed_Sylph_(female)_(8193682410).jpg') },
} satisfies Record<string, PhotoCredit>;

export type PhotoName = keyof typeof PHOTO_CREDITS;

/** Fotos que solo se ven dentro de las capturas de la app (`src/assets/screens/`): también exigen crédito. */
export const SCREEN_PHOTO_CREDITS: readonly PhotoCredit[] = [
  { subject: 'Jericó', author: 'Melissa Sanchez A.', ...byShareAlike('4.0'), sourceUrl: commons('Jeric%C3%B3,_Antioquia,_Colombia.JPG') },
  { subject: 'Plazuela de la Chinca, Santa Fe de Antioquia', author: 'Jaimerios', ...byShareAlike('3.0'), sourceUrl: commons('Plazoleta_de_la_Chinca._Templo_de_Nuestra_de_Chuiquinquir%C3%A1_01.JPG') },
];
