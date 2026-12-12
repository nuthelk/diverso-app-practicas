# Recursos de la landing

## Fotos (`src/assets/photos/`)

Quince fotos de Antioquia tomadas de [Wikimedia Commons](https://commons.wikimedia.org), bajadas el 2026-12-12. Aquí
viven las **fuentes** en JPG (lado largo de 1400 a 2000 px, sin datos EXIF): `<Picture>` de `astro:assets` genera en
cada `npm run build` las variantes AVIF y WebP con los anchos que pide cada componente. No hay que convertir nada a mano.

**El autor, la licencia y la página de cada foto están en [`src/lib/photo-credits.ts`](../../lib/photo-credits.ts)**, la
única fuente: de ahí salen los créditos del pie (`src/components/site/Footer.astro`).

Todas tienen licencia Creative Commons **Atribución-CompartirIgual** (CC BY-SA 2.0, 3.0 o 4.0), que permite el uso
comercial con dos condiciones:

- **El crédito es obligatorio y visible**, con autor, licencia y enlace a la fuente. Por eso no se puede quitar del pie.
- **Las versiones modificadas conservan la misma licencia.** Las que se recortaron lo dicen en el título de los créditos:
  Cerro Tusa, embalse de Guatapé, río Dormilón y Comuna 13.

Para agregar o cambiar una foto: guarda el JPG con un nombre en inglés y kebab-case, agrega su crédito en
`photo-credits.ts` con ese mismo nombre y úsala con `photoOf('nombre')`. El tipo `PhotoName` no deja usar una foto sin
crédito y `tests/lib/photo-credits.test.ts` falla si sobra o falta alguno.

Las capturas de la app (`src/assets/screens/`) también muestran fotos: varias de estas y dos más (Jericó y la plazuela de la
Chinca), que están en `SCREEN_PHOTO_CREDITS`. Si repites las capturas con otras fotos, actualiza esa lista.

## Marca (`public/`)

Se sirven tal cual, sin pasar por Astro:

- `hummingbird-128.png`: el colibrí de `apps/viajero/assets/logo_diverso.png`, recortado. Se usa como máscara CSS, así
  toma el verde del token `--accent`.
- `favicon-32.png` y `apple-touch-icon.png`: el colibrí en el verde de la marca.
- `og-diverso.jpg` (1200 × 630): la imagen al compartir el enlace (logo, titular, el Río Claro y la app en un teléfono).
