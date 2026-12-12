# Aviso de versión nueva y actualización desde la app del viajero

La app del viajero (APK fuera de Play Store) avisa cuando hay una versión nueva y la descarga e instala sin salir de la app.
Rama `feat/viajero-in-app-update` (worktree `.worktrees/viajero-update`), sobre `build/viajero-1.0.1` (PR #27).
La landing publica la versión vigente en `version.json`; la app la consulta y la compara con su `versionCode`.

## Specs

- **S1** — «tambien quiero saber como podemos indicar desde la app que se acaba de publicar una nueva version y que haya un boton de descarga y se instale la nueva version de la manera mas optima y facil»
- **S2** — Opción elegida: «Aviso + descarga e instalación en la app» — «Recomendado: version.json en la landing, aviso con notas y opción de versión obligatoria, descarga con progreso y apertura del instalador de Android.»

## Tasks

- [x] **T1** (S1, S2) Landing: `version.json` estático generado desde `apps/landing/src/config/site.ts`, con tests — writer — commit: 7b326cf
- [x] **T2** (S1, S2) App: comprobar la versión, aviso (opcional u obligatorio), descarga con progreso y apertura del instalador, con tests y la guía de release al día — writer — commit: a092ec7, 4b99fb0, cac59cd, ea6a7ff
- [ ] **T3** (S1, S2) Verificación completa, revisión y pull request — inline — commit: —

## Log

- **L1** — Pedido original: «tambien quiero saber como podemos indicar desde la app que se acaba de publicar una nueva version y que haya un boton de descarga y se instale la nueva version de la manera mas optima y facil». Respuesta elegida a «¿Qué implementamos para las actualizaciones de la app?»: «Aviso + descarga e instalación en la app».
- **L2** — Contexto: la app no usa `expo-updates` ni Play Store; el APK se publica en GitHub Releases como `diverso.apk` (`https://github.com/nuthelk/diverso-app-practicas/releases/latest/download/diverso.apk`), firmado con la llave de Diverso. Desde la 1.0.1 `app.json` lleva `android.versionCode` (1.0.0 = 1, 1.0.1 = 2). La landing está en `https://diverso-landing.vercel.app` (Astro estático en Vercel). Android exige la misma firma para actualizar y siempre pide confirmar la instalación; la primera vez pide permitir «instalar apps desconocidas» desde Diverso.
- **L3** — Contrato compartido entre T1 y T2 (decisión de diseño):
  - URL: `https://diverso-landing.vercel.app/version.json`, generado en el build de la landing (endpoint estático de Astro, prerenderizado) a partir de `site.ts`, que suma `VERSION_CODE` (2), `MIN_VERSION_CODE` (1) y `RELEASE_NOTES` (texto corto en español) a las constantes que ya tiene (`VERSION`, `APK_URL`).
  - Forma: `{ "version": "1.0.1", "versionCode": 2, "minVersionCode": 1, "apkUrl": "https://github.com/nuthelk/diverso-app-practicas/releases/latest/download/diverso.apk", "notes": "…", "publishedAt": "2026-12-11" }` (`publishedAt` en ISO, aunque `site.ts` guarde la fecha en texto: agregar la constante ISO que haga falta).
  - Reglas en la app: hay versión nueva si `versionCode` remoto > `versionCode` instalado; es obligatoria si el `versionCode` instalado < `minVersionCode`. Un JSON inválido, sin red o con `apkUrl` que no empiece por `https://github.com/nuthelk/diverso-app-practicas/releases/` se ignora sin molestar a la persona. Se consulta al abrir la app y al volver a primer plano, como máximo una vez cada 6 horas salvo al abrir. «Más tarde» oculta el aviso de esa versión (`versionCode`) en el dispositivo; una versión obligatoria no se puede posponer.
  - Instalación: descarga del APK a la caché con progreso, apertura del instalador de Android (`ACTION_VIEW` con `content://` y permiso de lectura) y permiso `REQUEST_INSTALL_PACKAGES` en `app.json`; si la descarga falla, «Reintentar» sin perder el aviso.
- **L4** — Mientras se hacía esta tarea, la 1.0.1 publicada resultó sin conexión («la app en su nueva version la descargue y no funciona el internet por que?»): se compiló con la llave publicable más 41 caracteres pegados (se extrajo del bytecode de Hermes del APK anterior). Se publicó la 1.0.2 (`versionCode` 3) con la llave validada y la 1.0.1 quedó retirada (preliminar). Por eso `site.ts` queda en `VERSION` 1.0.2, `VERSION_CODE` 3, `MIN_VERSION_CODE` 1, y esta rama se rebasó sobre `build/viajero-1.0.1` (PR #27). Quien tiene la 1.0.1 no puede leer `version.json` (sin conexión): tiene que instalar la 1.0.2 a mano.
- **L5** — Verificación independiente (riesgos 2 y 5): dependencias correctas (`expo-application ~58.1.2`, `expo-intent-launcher ~58.0.3`, solo esas en el lockfile) y reglas de L3 cumplidas; dos bloqueos corregidos con prueba en rojo primero: (B1) `AppUpdateView` se importaba en `AppRoot` pero no se dibujaba — ahora se monta y hay un mock global de AsyncStorage para Jest; (B2) la validación de `apkUrl` solo comparaba el prefijo del texto y aceptaba `releases/../../otro/repo`, `%2e%2e` y barras invertidas — ahora se parsea con `URL` de `react-native-url-polyfill` (el `URL` de React Native no normaliza) y se exige https, host `github.com`, sin puerto ni usuario, `href` igual al texto, sin `\` ni `%2e`, y ruta bajo `/nuthelk/diverso-app-practicas/releases/`. El commit de la función se partió en reglas, dispositivo e interfaz; los intermedios compilan y pasan sus tests solos. Sin dispositivo no se verificó la descarga real, la apertura del instalador ni el aviso de «instalar apps desconocidas». El aviso llega a la gente solo desde la primera versión que lo incluya (1.0.3), que hay que instalar a mano.
