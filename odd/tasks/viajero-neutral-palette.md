# Paleta neutra en la app del viajero

La app del viajero deja los fondos y grises teñidos de verde: fondo blanco en claro, casi negro en oscuro, y el verde solo en lo importante.
Rama `feat/viajero-neutral-palette`, sobre `main` (después de la 1.0.3). Sale en la versión 1.0.4.
Diseño aprobado (canvas): https://claude.ai/artifact/KrwYTr4tjrugr6aQeec2iX. La fuente de los colores es `apps/viajero/src/ui/theme/colors.ts`.

## Specs

- **S1** — «no me gusto que todo sea de color verde con distintas tonalidades, llega a ser muy saturado mas bien fondo blanco y fondo negro en modo oscro y obvio con algunos tintes verdes en ciertas secciones»
- **S2** — Sobre la propuesta del canvas: «Sí, aplicala»
- **S3** — «ya termino de revisar yo, asi que haz commit y PR push y nueva version»

## Tasks

- [x] **T1** (S1, S2) App: paleta neutra en claro y oscuro, verde solo en la acción principal, los estados positivos, la marca y una sección teñida por pantalla, con tests — writer — commit: 789318a
- [x] **T2** (S3) Versión 1.0.4 (`versionCode` 5): subir la versión, compilar, firmar y verificar el APK — writer — commit: e02315c
- [x] **T3** (S3) Landing: anunciar la 1.0.4 en `site.ts` (y `version.json`), con tests — writer — commit: el de este archivo
- [ ] **T4** (S3) Pull request, release `v1.0.4` en GitHub y fusión (en ese orden: la landing no debe anunciar un APK que aún no existe) — inline

## Log

- **L1** — Pedido original: S1. Se mostró la propuesta en el canvas y la respuesta fue S2. Los valores son los del panel (`apps/panel/src/app.css`); las medidas, la tipografía y el movimiento siguen siendo los de «Niebla» (`odd/tasks/rediseno-niebla.md`).
- **L2** — Verificación de T1: 3326 tests en verde (6 omitidos) y `typecheck` con 0 errores. Visto en un Samsung S23 Ultra con Expo Go: en claro, catálogo, agencias, página de agencia, plan, hoja de fechas, checkout, filtros, comparador vacío, historial de reservas y perfil; en oscuro, catálogo, agencias, reservas y perfil. El agente **no** vio: plan y checkout en oscuro, detalle de reserva, confirmación de pago y la tarjeta del próximo viaje.
- **L3** — La persona terminó su propia revisión y pidió publicar (S3).
- **L4** — APK de la 1.0.4 compilado desde `e02315c` con `expo prebuild` previo (el fondo oscuro del splash, `#0B0B0B`, es un recurso nativo). Llave tomada del JS público del panel (46 caracteres), validada contra la API (200) y comprobada exacta en el bundle plano; el bundle lleva `#1C7A4A` y ya no `#0E6E4F`. Firma de Diverso (`88:DE:83:9A…84:0E:22`, un firmante), solo arm64, no depurable y los mismos permisos que la 1.0.3. Pesa 34 740 063 bytes, sha256 `351ff60a…`: el mismo tamaño que la 1.0.3 porque la firma rellena a bloques de 4096 bytes; el contenido sí cambió (el bundle creció 752 bytes). El ícono de la app conserva su fondo `#0E6E4F` (`adaptiveIcon` en `app.json`). Sin prueba del APK en dispositivo.
