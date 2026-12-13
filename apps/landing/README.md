# Landing de Diverso

Página pública para promocionar la app del viajero y que la persona descargue el APK para Android. Es un sitio
estático hecho con [Astro](https://astro.build): `npm run build` genera `dist/`, listo para cualquier hosting estático.
Diseño vigente y decisiones: `odd/tasks/landing-app-first.md` (el brief original, en `odd/tasks/landing-page.md`).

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
| `VERSION` | `{VERSION}` | Versión de la app; de aquí sale el enlace de descarga |
| `APK_URL` | `{APK_URL}` | Enlace de descarga del APK, también en el QR y en `/version.json`; se arma con `VERSION`, no se edita |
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
  pages/index.astro     compone el layout, el marco y las 7 secciones, en orden
  pages/version.json.ts publica `/version.json` (`lib/version-manifest.ts`) con la versión vigente para la app
  layouts/              BaseLayout.astro: <head>, SEO, fuente, script previo al pintado
  styles/               tokens.css (paleta neutra de la app) y global.css (base, botones, capas, movimiento reducido)
  assets/photos/        fotos fuente (Astro genera AVIF y WebP) y sus créditos; assets/screens/ para las capturas
  sections/<sección>/   TODO lo que usa solo esa sección: componente, piezas, modelo y script
  components/site/      el marco de la página: Nav y Footer
  components/ui/        piezas que usan dos o más secciones (o el marco)
  lib/                  TypeScript puro, sin DOM: fotos y capturas (images.ts), créditos, dispositivo y manifiesto de versión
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

## Diseño

La página presenta **la app**, no solo los lugares, con la paleta neutra de la app del viajero (`tokens.css` copia los
valores de `apps/viajero/src/ui/theme/colors.ts`): blanco y casi negro, con el verde solo en la acción principal, lo
verificado y una sección. Es clara siempre; la banda de descarga usa los valores del modo oscuro de la app (`.on-night`).

- **Hero:** al elegir un destino cambian juntas la foto, su texto y la ficha que muestra el teléfono. Los datos están en
  `src/sections/hero/showcase.ts`.
- **Cuatro pasos:** cada paso cambia la pantalla del teléfono (`src/sections/app-tour/steps.ts`).
- **Destinos:** doce fotos con las categorías de la app (`src/sections/destinations/gallery.ts`).

Sin JavaScript se ven el primer destino, el primer paso y todas las fotos; los botones que no harían nada se ocultan.

## Capturas de la app

Los teléfonos muestran capturas **reales** de la app del viajero, no dibujos. Son de 1170 × 2532 px (390 × 844 a escala
×3), tomadas en web con un teléfono simulado. Cuando cambie el diseño de la app, repítelas con el mismo nombre en
`src/assets/screens/`; no hay que tocar código.

| Archivo (`.png`) | Pantalla | Dónde se ve |
|---|---|---|
| `plan-rio-claro`, `plan-guatape`, `plan-puente-occidente`, `plan-comuna-13` | Ficha de un plan | Hero, uno por destino |
| `explore` | Explorar | Paso 1 |
| `compare` | Comparador | Paso 2 |
| `checkout` | Confirmar y pagar | Paso 3 |
| `bookings` | Mis reservas | Paso 4 |
| `explore-dark` | Explorar en modo oscuro | Descarga |

Son planes de demostración y la página lo dice bajo el hero. La captura `checkout` muestra en sus píxeles el aviso
«Modo de prueba»: repítela cuando los pagos sean reales. Ninguna debe mostrar textos sobre devolver dinero ni anular
una reserva (ver las reglas de abajo).

## Publicar

La landing está en **Vercel**, proyecto `diverso-landing` (cuenta `nuthelk`), conectado a GitHub:

- **Producción:** <https://diverso-landing.vercel.app>. Cada fusión a `main` la publica sola.
- **Vistas previas:** cada PR recibe su propia URL de vista previa en Vercel.
- **Proyecto:** raíz `apps/landing`, framework Astro, `npm ci` y `npm run build`, salida `dist/`. No necesita variables
  de entorno: todo está en `src/config/site.ts`.

Antes de fusionar un cambio: `npm run check && npm test && npm run build`.

### Publicar una versión nueva del APK

`APK_URL` sale de `VERSION`: el botón, el QR y `/version.json` apuntan a `diverso_<VERSION>.apk` del release
`v<VERSION>`. Si fusionas la versión nueva **antes** de publicar su release, la descarga da 404:

1. Genera el APK release y fírmalo con `tools/release/sign-apk.sh` (ver `apps/viajero/README.md`).
2. Crea el release en GitHub con el mismo archivo y los dos nombres, `diverso_<VERSION>.apk` y `diverso.apk`, por
   ejemplo `gh release create v1.0.5 diverso_1.0.5.apk diverso.apk --title "Diverso 1.0.5" --latest`. El segundo es
   para los enlaces y QR repartidos hasta la 1.0.4, que usan `releases/latest/download/diverso.apk`.
3. Actualiza aquí `VERSION`, `VERSION_CODE`, `RELEASE_NOTES`, `SIZE_MB`, `RELEASE_DATE` y `RELEASE_DATE_ISO` en
   `src/config/site.ts` (y `MIN_VERSION_CODE` solo si la versión nueva debe ser obligatoria), y fusiona. El build
   publica `/version.json` con esos valores; la app del viajero lo consulta para avisar de la versión nueva. Su
   `apkUrl` es `APK_URL`, del release con etiqueta `v<VERSION>` y no del «latest», que se mueve: por eso el release debe
   llamarse `v<VERSION>` y existir antes de fusionar.
   `VERSION_CODE` debe ser el `android.versionCode` del APK publicado.

## Reglas de honestidad (no se rompen)

La página tiene tono de lanzamiento: la app se presenta como lista. Aun así:

- **Pagos en el sandbox de Wompi.** Mientras sea así, quedan exactamente dos menciones, y solo esas:
  la línea «Por ahora los pagos de la app no cobran dinero real.» de `src/sections/download/Download.astro` y la respuesta
  de «¿Me van a cobrar de verdad?» en `src/sections/faq/Faq.astro`. **Cuando los pagos sean reales, bórralas** (y repite la
  captura de pago).
- **No** se inventan testimonios, nombres de personas, cifras, calificaciones ni logos de medios o aliados. La reseña de
  «Reseñas de quien viajó» es solo la interfaz (estrellas, «Viaje realizado» y líneas en gris), sin palabras de nadie.
- Los planes que se ven en las capturas y en «Lo que ves es lo que hay» son de **demostración**, y la página lo dice.
- **No** se usa la insignia oficial «Disponible en Google Play»: la app todavía no está en la tienda, y el FAQ lo dice sin
  prometer fechas.
- Donde falta un dato real queda un marcador visible entre llaves.

## Regla de contenido

La página **no habla de reembolsos ni de cancelaciones**, por decisión de producto. `tests/copy.test.ts` falla si alguna de
esas palabras entra en `src/`.

## Créditos de las fotos

Fotos de Wikimedia Commons con licencia CC BY-SA. El crédito del pie es obligatorio: sale de
[`src/lib/photo-credits.ts`](src/lib/photo-credits.ts) y las reglas están en
[`src/assets/photos/README.md`](src/assets/photos/README.md).
