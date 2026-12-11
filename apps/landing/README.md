# Landing de Diverso

Página pública para promocionar la app del viajero y que la persona descargue el APK para Android. Es un sitio
estático hecho con [Astro](https://astro.build): `npm run build` genera `dist/`, listo para cualquier hosting estático.
Brief y decisiones: `odd/tasks/landing-page.md`.

## Comandos

Desde `apps/landing/` (Node 22.23 o superior):

| Comando | Qué hace |
|---|---|
| `npm install` | Instala las dependencias |
| `npm run dev` | Servidor de desarrollo con recarga |
| `npm run build` | Genera el sitio estático en `dist/` |
| `npm run preview` | Sirve `dist/` para revisarlo antes de publicar |
| `npm run check` | `astro check`: tipos de TypeScript y de los `.astro` |
| `npm test` | Pruebas unitarias con Vitest |

## Variables que se cambian: `src/config/site.ts`

Es el único archivo que hay que tocar para publicar. Los componentes lo importan y los valores quedan escritos en el
HTML al construir. Lo que está entre llaves (`{FECHA}`) es un marcador que la página muestra tal cual hasta que lo
reemplaces.

| Constante | Nombre en el brief | Qué es |
|---|---|---|
| `APK_URL` | `{APK_URL}` | Enlace de descarga del APK; también es lo que codifica el QR |
| `VERSION` | `{VERSION}` | Versión de la app |
| `SIZE_MB` | `{TAMAÑO}` | Peso del APK en MB |
| `RELEASE_DATE` | `{FECHA}` | Fecha de publicación del APK |
| `ANDROID_MIN` | `{ANDROID_MIN}` | Requisito mínimo de Android |
| `PANEL_URL` | `{URL_PANEL}` | Panel de agencias, al que lleva «Quiero publicar» |
| `TERMS_URL` | | Términos y condiciones |
| `PRIVACY_URL` | | Política de tratamiento de datos (Ley 1581 de 2012) |
| `CONTACT_EMAIL` | | Correo de contacto |
| `SITE_URL` | `{URL_SITIO}` | Dominio donde se publica, con `https` y sin barra final |

## Estructura

```
src/
  config/site.ts        las variables de arriba
  pages/index.astro     compone el layout, el marco y las 12 secciones, en orden
  layouts/              BaseLayout.astro: <head>, SEO, fuente, script previo al pintado
  styles/               tokens.css (paleta clara y oscura) y global.css (base, botones, reveal, movimiento reducido)
  assets/photos/        fotos fuente (Astro genera AVIF y WebP) y sus créditos; assets/screens/ para las capturas
  sections/<sección>/   TODO lo que usa solo esa sección: componente, piezas, modelo y script
  components/site/      el marco de la página: Nav, Footer, IconSprite y el colibrí guía
  components/ui/        piezas que usan dos o más secciones (o el marco)
  lib/                  TypeScript puro, sin DOM, con pruebas
  scripts/              comportamiento del navegador que comparten varias secciones
tests/                  espeja src/
public/                 favicons, colibrí y la imagen de Open Graph (se sirven tal cual)
```

Reglas de colocación:

1. Un archivo vive en la carpeta de la sección que lo usa. Si lo usan dos o más secciones (o el marco), sube a
   `components/ui/` (Astro) o a `lib/` y `scripts/` (TypeScript).
2. `*.client.ts` corre en el navegador y toca el DOM; un `*.ts` sin `client` es lógica pura, sin `document` ni `window`,
   y lleva pruebas en `tests/`.
3. Componentes Astro en PascalCase, archivos TypeScript en kebab-case. Sin archivos `index.ts` que reexporten.
4. Imports explícitos: `@/…` (alias de `src/`) para todo lo que está fuera de la carpeta del archivo y `./…` para sus
   vecinos.
5. Los estilos de un componente van en su `<style>`; solo lo compartido va en `styles/`.

## Agregar las capturas de la app

El carrusel «La app por dentro» usa capturas reales de la app del viajero, tomadas en web con un teléfono simulado de
390 × 844 px a escala ×3 (1170 × 2532 px, proporción 9:19,5, tema claro y cuenta demo). Si falta alguna imagen, el
carrusel muestra un marcador `{CAPTURA: …}` en su lugar. Para cambiarlas o repetirlas, guarda cada captura en
`src/assets/screens/` con estos nombres y esa misma proporción:

| Archivo (`.png`, `.jpg` o `.webp`) | Pantalla |
|---|---|
| `explore` | Explorar |
| `plan-detail` | Ficha del plan |
| `compare` | Comparador |
| `payment` | Pago con Wompi |
| `bookings` | Mis reservas |

No hay que tocar código para reemplazar una imagen: `AppTour.astro` las detecta y Astro las optimiza (AVIF y WebP).
El texto alternativo de cada una está en `slides` de `AppTour.astro`.

Las capturas muestran la app tal cual está, con los datos del catálogo demo: algunas fotos de portada no corresponden
al plan y los precios y fechas cambian con el catálogo. La pantalla de pago incluye el aviso «Modo de prueba».
Conviene repetirlas cuando el catálogo tenga fotos definitivas.

## Publicar

1. En `src/config/site.ts` reemplaza al menos `APK_URL` y `SITE_URL`, y los demás marcadores que sigan entre llaves
   (`RELEASE_DATE`, `PANEL_URL`, `TERMS_URL`, `PRIVACY_URL`, `CONTACT_EMAIL`).
2. Con `SITE_URL` real, Astro define `site`, las URLs de Open Graph y Twitter quedan absolutas y sale el `canonical`.
3. Pon las capturas en `src/assets/screens/` (ver arriba).
4. `npm run check && npm test && npm run build`.
5. Sube el contenido de `dist/` a cualquier hosting estático.

## Reglas de honestidad (no se rompen)

- La app es una **versión piloto** y los **pagos están en modo de prueba**: no se cobra dinero real. El aviso va visible
  cerca de cada botón de descarga y en las preguntas frecuentes.
- Todo plan, precio, agencia y reseña de ejemplo lleva el rótulo **«Ejemplo»**.
- **No** se inventan testimonios, nombres de usuarios, cifras, calificaciones ni logos. Donde falta un dato real queda
  un marcador visible.
- **No** se usa la insignia oficial «Disponible en Google Play»: la app todavía no está en la tienda.

## Créditos de las fotos

Fotos de Unsplash. Autores, enlaces y licencia en [`src/assets/photos/README.md`](src/assets/photos/README.md); el
crédito también aparece en el pie de la página.
