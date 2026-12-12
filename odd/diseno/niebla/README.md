# Mockups del rediseño «Niebla»

Mockups HTML del canvas «Diverso viajero — rediseño y movimiento». Son la fuente de verdad del rediseño de
`apps/viajero` (plan: `odd/tasks/rediseno-niebla.md`).

**Colores reemplazados (2026-12-12):** los de estos mockups ya no valen; la fuente es ahora `apps/viajero/src/ui/theme/colors.ts` (ver `odd/tasks/viajero-neutral-palette.md`).

- Cada archivo `Final*.dc.html` es **una pantalla** (390 × 844). Los estilos inline son la especificación exacta
  (colores, medidas, radios, tipografía, sombras) y el `<script>` de cada archivo trae los datos de ejemplo y las
  interacciones (estados, animaciones, curvas en el `<style>` del `<helmet>`).
- Los textos en español de los mockups son el texto de la interfaz.
- `Escena.dc.html` es solo un **marcador de foto** (ilustración generada): la app usa las fotos reales de cada plan.
- Los archivos piden `./support.js`, que es del runtime del canvas y no forma parte de la exportación: abiertos sueltos
  en un navegador no se ven igual que en el canvas. Para medir, leer los estilos inline.
