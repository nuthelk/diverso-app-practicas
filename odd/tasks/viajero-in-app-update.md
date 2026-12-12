# Aviso de versión nueva y actualización desde la app del viajero

La app del viajero (APK fuera de Play Store) avisa cuando hay una versión nueva y la descarga e instala sin salir de la app.
Rama `feat/viajero-in-app-update` (worktree `.worktrees/viajero-update`), sobre `build/viajero-1.0.1` (PR #27).
La landing publica la versión vigente en `version.json`; la app la consulta y la compara con su `versionCode`.

## Specs

- **S1** — «tambien quiero saber como podemos indicar desde la app que se acaba de publicar una nueva version y que haya un boton de descarga y se instale la nueva version de la manera mas optima y facil»
- **S2** — Opción elegida: «Aviso + descarga e instalación en la app» — «Recomendado: version.json en la landing, aviso con notas y opción de versión obligatoria, descarga con progreso y apertura del instalador de Android.»

## Tasks

- [ ] **T1** (S1, S2) Landing: `version.json` estático generado desde `apps/landing/src/config/site.ts`, con tests — writer — commit: —
- [ ] **T2** (S1, S2) App: comprobar la versión, aviso (opcional u obligatorio), descarga con progreso y apertura del instalador, con tests y la guía de release al día — writer — commit: —
- [ ] **T3** (S1, S2) Verificación completa, revisión y pull request — inline — commit: —

## Log

- **L1** — Pedido original: «tambien quiero saber como podemos indicar desde la app que se acaba de publicar una nueva version y que haya un boton de descarga y se instale la nueva version de la manera mas optima y facil». Respuesta elegida a «¿Qué implementamos para las actualizaciones de la app?»: «Aviso + descarga e instalación en la app».
- **L2** — Contexto: la app no usa `expo-updates` ni Play Store; el APK se publica en GitHub Releases como `diverso.apk` (`https://github.com/nuthelk/diverso-app-practicas/releases/latest/download/diverso.apk`), firmado con la llave de Diverso. Desde la 1.0.1 `app.json` lleva `android.versionCode` (1.0.0 = 1, 1.0.1 = 2). La landing está en `https://diverso-landing.vercel.app` (Astro estático en Vercel). Android exige la misma firma para actualizar y siempre pide confirmar la instalación; la primera vez pide permitir «instalar apps desconocidas» desde Diverso.
- **L3** — Contrato compartido entre T1 y T2 (decisión de diseño):
  - URL: `https://diverso-landing.vercel.app/version.json`, generado en el build de la landing (endpoint estático de Astro, prerenderizado) a partir de `site.ts`, que suma `VERSION_CODE` (2), `MIN_VERSION_CODE` (1) y `RELEASE_NOTES` (texto corto en español) a las constantes que ya tiene (`VERSION`, `APK_URL`).
  - Forma: `{ "version": "1.0.1", "versionCode": 2, "minVersionCode": 1, "apkUrl": "https://github.com/nuthelk/diverso-app-practicas/releases/latest/download/diverso.apk", "notes": "…", "publishedAt": "2026-12-11" }` (`publishedAt` en ISO, aunque `site.ts` guarde la fecha en texto: agregar la constante ISO que haga falta).
  - Reglas en la app: hay versión nueva si `versionCode` remoto > `versionCode` instalado; es obligatoria si el `versionCode` instalado < `minVersionCode`. Un JSON inválido, sin red o con `apkUrl` que no empiece por `https://github.com/nuthelk/diverso-app-practicas/releases/` se ignora sin molestar a la persona. Se consulta al abrir la app y al volver a primer plano, como máximo una vez cada 6 horas salvo al abrir. «Más tarde» oculta el aviso de esa versión (`versionCode`) en el dispositivo; una versión obligatoria no se puede posponer.
  - Instalación: descarga del APK a la caché con progreso, apertura del instalador de Android (`ACTION_VIEW` con `content://` y permiso de lectura) y permiso `REQUEST_INSTALL_PACKAGES` en `app.json`; si la descarga falla, «Reintentar» sin perder el aviso.
