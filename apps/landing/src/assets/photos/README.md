# Recursos de la landing

## Fotos (`src/assets/photos/`)

Las mismas tres fotos de Unsplash que usa el login de la app (`apps/viajero/assets/login/README.md`), bajadas el
2026-12-10 en alta resolución desde su enlace oficial de descarga. Aquí viven las **fuentes** en JPG (de 1600 a 2000 px
de ancho): `<Picture>` de `astro:assets` genera en cada `npm run build` las variantes AVIF y WebP, con `srcset` y los
anchos que pide cada componente, en `dist/_astro/`. No hay que convertir nada a mano.

| Archivo | Foto | Lugar | Autor | Página |
|---|---|---|---|---|
| `penol.jpg` (2:3, recortada sobre la roca y su escalera) | La Piedra del Peñol con su escalera y casas de colores | Guatapé | Nicole Arango Lang | <https://unsplash.com/es/fotos/el-penol-con-escaleras-empinadas-y-edificios-coloridos-25m6pTLPhcU> |
| `guatape.jpg` (3:2) | Calle empinada de zócalos de colores con una bicicleta | Guatapé | Ricardo Cifuentes T. | <https://unsplash.com/es/fotos/edificios-coloridos-bordean-una-empinada-escalera-en-una-ciudad-HhZwMRixrE4> |
| `santa-fe.jpg` (2:3) | Iglesia blanca colonial con su cruz | Santa Fe de Antioquia | Nicolás Pinilla | <https://unsplash.com/es/fotos/una-gran-iglesia-blanca-con-una-torre-del-reloj--AWvY3lYHy4> |

[Licencia de Unsplash](https://unsplash.com/es/licencia): uso gratuito, comercial y no comercial, sin permiso ni
atribución obligatoria. Igual se da el crédito en el pie de la página (`src/components/site/Footer.astro`).

La foto del Peñol es de día: el «amanecer» del hero es un tratamiento de color en CSS. Si se consigue una foto real al
amanecer, basta con reemplazar `penol.jpg` con el mismo nombre y la misma proporción (2:3).

## Marca (`public/`)

Se sirven tal cual, sin pasar por Astro:

- `hummingbird-{128,512}.png`: el colibrí de `apps/viajero/assets/logo_diverso.png`, recortado. Se usa como máscara CSS,
  así toma el color de la marca en modo claro y en oscuro.
- `favicon-32.png` y `apple-touch-icon.png`: el colibrí en el verde de la marca.
- `og-diverso.jpg` (1200 × 630): la imagen al compartir el enlace (colibrí, titular y la foto del Peñol).

Todo se generó con un script de Pillow a partir de las fotos originales y del logo; para regenerarlo hace falta
volver a bajar las fotos.
