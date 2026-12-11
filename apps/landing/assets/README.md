# Recursos de la landing

## Fotos (`img/`)

Las mismas tres fotos de Unsplash que usa el login de la app (`apps/viajero/assets/login/README.md`), bajadas el
2026-12-10 en alta resolución (2400 px de ancho) desde su enlace oficial de descarga y convertidas a WebP en varios
anchos para `srcset`.

| Archivos | Foto | Lugar | Autor | Página |
|---|---|---|---|---|
| `penol-{480,800,1200}.webp` (2:3), `penol-4x5-{600,1000}.webp` | La Piedra del Peñol con su escalera y casas de colores | Guatapé | Nicole Arango Lang | <https://unsplash.com/es/fotos/el-penol-con-escaleras-empinadas-y-edificios-coloridos-25m6pTLPhcU> |
| `guatape-{600,1000,1400}.webp` (3:2) | Calle empinada de zócalos de colores con una bicicleta | Guatapé | Ricardo Cifuentes T. | <https://unsplash.com/es/fotos/edificios-coloridos-bordean-una-empinada-escalera-en-una-ciudad-HhZwMRixrE4> |
| `santa-fe-{480,800}.webp` (2:3) | Iglesia blanca colonial con su cruz | Santa Fe de Antioquia | Nicolás Pinilla | <https://unsplash.com/es/fotos/una-gran-iglesia-blanca-con-una-torre-del-reloj--AWvY3lYHy4> |

[Licencia de Unsplash](https://unsplash.com/es/licencia): uso gratuito, comercial y no comercial, sin permiso ni
atribución obligatoria. Igual se da el crédito en el pie de la página.

La foto del Peñol es de día: el «amanecer» del hero es un tratamiento de color en CSS. Si se consigue una foto real al
amanecer, basta con reemplazar los archivos `penol-*` con los mismos nombres y proporción (2:3).

## Marca

- `colibri-{128,512}.png`: el colibrí de `apps/viajero/assets/logo_diverso.png`, recortado. Se usa como máscara CSS,
  así toma el color de la marca en modo claro y en oscuro.
- `favicon-32.png` y `apple-touch-icon.png`: el colibrí en el verde de la marca.
- `og-diverso.jpg` (1200 × 630): la imagen al compartir el enlace (colibrí, titular y la foto del Peñol).

Todo se genera con un script de Pillow a partir de las fotos originales y del logo; para regenerarlo hace falta
volver a bajar las fotos.
