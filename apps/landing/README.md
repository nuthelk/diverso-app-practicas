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
HTML al construir. Hoy todos tienen su valor de producción; si alguno vuelve a quedar entre llaves (`{FECHA}`), la
página muestra ese marcador tal cual.

| Constante | Nombre en el brief | Qué es |
|---|---|---|
| `APK_URL` | `{APK_URL}` | Enlace de descarga del APK; también es lo que codifica el QR |
| `VERSION` | `{VERSION}` | Versión de la app |
| `SIZE_MB` | `{TAMAÑO}` | Peso del APK en MB |
| `VERSION_CODE` | | `versionCode` del APK (`android.versionCode` de `apps/viajero/app.json`); la app avisa si es mayor que el suyo |
| `MIN_VERSION_CODE` | | Versión más vieja permitida: con un `versionCode` menor, la actualización es obligatoria |
| `RELEASE_NOTES` | | Qué cambió, en una o dos frases; es el texto del aviso en la app |
| `RELEASE_DATE` | `{FECHA}` | Fecha de publicación del APK |
| `RELEASE_DATE_ISO` | | Misma fecha en ISO (`AAAA-MM-DD`); cámbiala junto con `RELEASE_DATE` |
| `ANDROID_MIN` | `{ANDROID_MIN}` | Requisito mínimo de Android |
| `PANEL_URL` | `{URL_PANEL}` | Panel de agencias, al que lleva «Iniciar sesión» (abre en el login) |
| `SIGNUP_URL` | | «Quiero publicar»: `PANEL_URL` + `/#/registro`, donde la agencia crea su cuenta |
| `TERMS_URL` | | Términos y condiciones para viajeros (página pública del panel) |
| `PRIVACY_URL` | | Política de tratamiento de datos, Ley 1581 de 2012 (página pública del panel) |
| `CONTACT_EMAIL` | | Correo de contacto; con `null` la página no muestra correo |
| `SITE_URL` | `{URL_SITIO}` | Dominio donde se publica, con `https` y sin barra final |

## Estructura

```
src/
  config/site.ts        las variables de arriba
  pages/index.astro     compone el layout, el marco y las 12 secciones, en orden
  pages/version.json.ts publica `/version.json` (`lib/version-manifest.ts`) con la versión vigente para la app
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
carrusel muestra un marcador `{CAPTURA: …}` en su lugar. `explore` también es el teléfono del hero (`Hero.astro` la importa
directo), así que esa no puede faltar. Para cambiarlas o repetirlas, guarda cada captura en
`src/assets/screens/` con estos nombres y esa misma proporción:

| Archivo (`.png`, `.jpg` o `.webp`) | Pantalla |
|---|---|
| `explore` | Explorar |
| `plan-detail` | Ficha del plan |
| `compare` | Comparador |
| `payment` | Pago con Wompi |
| `bookings` | Mis reservas |

No hay que tocar código para reemplazar una imagen: `AppTour.astro` y `Hero.astro` las sirven con `<Picture>` y Astro las optimiza (AVIF y WebP).
El texto alternativo de cada una está en `slides` de `AppTour.astro`.

Las capturas muestran la app tal cual está, con los datos del catálogo demo: algunas fotos de portada no corresponden
al plan y los precios y fechas cambian con el catálogo. La captura de pago (`payment`) muestra en sus
píxeles el aviso «Modo de prueba»: repítela cuando los pagos sean reales. Conviene repetirlas todas cuando el catálogo tenga
fotos definitivas.

## Publicar

La landing está en **Vercel**, proyecto `diverso-landing` (cuenta `nuthelk`), conectado a GitHub:

- **Producción:** <https://diverso-landing.vercel.app>. Cada fusión a `main` la publica sola.
- **Vistas previas:** cada PR recibe su propia URL de vista previa en Vercel.
- **Proyecto:** raíz `apps/landing`, framework Astro, `npm ci` y `npm run build`, salida `dist/`. No necesita variables
  de entorno: todo está en `src/config/site.ts`.

Antes de fusionar un cambio: `npm run check && npm test && npm run build`.

### Publicar una versión nueva del APK

`APK_URL` apunta a `releases/latest/download/diverso.apk`, así que **la landing no cambia** al publicar otra versión:

1. Genera el APK release y fírmalo con `tools/release/sign-apk.sh` (ver `apps/viajero/README.md`).
2. Crea el release en GitHub con el archivo llamado exactamente `diverso.apk`, por ejemplo
   `gh release create v1.0.1 diverso.apk --title "Diverso 1.0.1" --latest`.
3. Actualiza aquí `VERSION`, `VERSION_CODE`, `RELEASE_NOTES`, `SIZE_MB`, `RELEASE_DATE` y `RELEASE_DATE_ISO` en
   `src/config/site.ts` (y `MIN_VERSION_CODE` solo si la versión nueva debe ser obligatoria), y fusiona. El build
   publica `/version.json` con esos valores; la app del viajero lo consulta para avisar de la versión nueva. Su
   `apkUrl` apunta al release con etiqueta `v${VERSION}` (`.../releases/download/v1.0.2/diverso.apk`), no al «latest»
   (`APK_URL`, solo para la página y el QR): por eso el release debe llamarse `v<VERSION>` y existir antes de fusionar.
   `VERSION_CODE` debe ser el `android.versionCode` del APK publicado.

## Reglas de honestidad (no se rompen)

La página tiene tono de lanzamiento: la app se presenta como lista. Aun así:

- **Pagos en el sandbox de Wompi.** Mientras sea así, quedan exactamente dos menciones, y solo esas:
  la línea «Por ahora los pagos de la app no cobran dinero real.» de `src/sections/download/Download.astro` y la respuesta
  de «¿Me van a cobrar de verdad?» en `src/sections/faq/Faq.astro`. **Cuando los pagos sean reales, bórralas** (y repite la
  captura de pago).
- **No** se inventan testimonios, nombres de personas, cifras, calificaciones ni logos de medios o aliados. La cara de atrás
  de «Reseñas de quien viajó» es solo la interfaz (estrellas, «Reseña verificada» y líneas en gris), sin palabras de nadie.
- El comparador es una **demostración con precios ilustrativos** (`src/lib/demo-plans.ts`) y lo dice en una línea bajo las
  tarjetas. Si cambian los números, cambian también las pruebas de `tests/`.
- **No** se usa la insignia oficial «Disponible en Google Play»: la app todavía no está en la tienda, y el FAQ lo dice sin
  prometer fechas.
- Donde falta un dato real queda un marcador visible entre llaves.

## Créditos de las fotos

Fotos de Unsplash. Autores, enlaces y licencia en [`src/assets/photos/README.md`](src/assets/photos/README.md); el
crédito también aparece en el pie de la página.
