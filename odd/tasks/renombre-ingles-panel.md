# Código del panel de agencias en inglés

Renombrar a inglés los identificadores de `apps/panel` (componentes, funciones, hooks, variables, estados, props,
tipos, constantes, archivos, carpetas, clases y tokens de CSS, atributos `data-*`). Comentarios, textos de la
interfaz y descripciones de los tests quedan en español. Regla general en `CLAUDE.md` (raíz).
Rama `refactor/panel-ingles`.

## Specs

- S1 Pedido: «Me pusiste todos los nombres en español, los componentes, funciones estados y variables, props en
  español, esto es una mala práctica pon todo en inglés y pon la regla de que todo se debe hacer en inglés a
  excepción de los comentarios o la info de la misma app».
- S2 Qué NO cambia:
  - Textos que ve la persona usuaria (incluido `aria-label`), comentarios, descripciones de `describe`/`it`.
  - URLs del router por hash (`#/planes`, `#/liquidaciones/:id`, `#/cuenta-dispersiones`, `#/legal/:doc`…).
  - Columnas, tablas, RPC y valores de enums de Supabase (`'pendiente_pago'`, `comision_pct`…). Se renombra la
    propiedad del modelo cuando el modelo es propio; cuando el tipo ES la fila de Supabase (`VentaRow` con
    `booking_estado`), las claves quedan y solo cambia el nombre del tipo.
  - La clave de `localStorage` `diverso-panel-theme`. Sus valores pasan a `'system' | 'light' | 'dark'`, pero
    se siguen leyendo los guardados `'sistema'/'claro'/'oscuro'` (y `index.html` hace lo mismo antes del render).
  - Los ids de documentos legales en la URL (`privacidad`, `terminos-agencias`, `terminos-viajeros`).
- S3 Archivos: componentes `PascalCase.tsx`, hooks `useXxx.ts`, el resto `kebab-case.ts`; tests con el mismo
  nombre que lo que prueban.
- S4 Herramienta: `renombrar.mjs` (servicio de lenguaje de TypeScript; mover reescribe imports y `vi.mock`).
  Nada de buscar y reemplazar a ciegas en identificadores. Las clases de CSS son strings: van con un mapeo
  explícito y verificación visual.
- S5 Paridad: `tsc` limpio, la suite completa en verde (78 archivos, 1103 casos) y el panel igual en el navegador.

## Glosario (dominio del panel)

| Español | Inglés |
|---|---|
| agencia, perfil de la agencia, datos de la agencia | agency, agency profile, agency details |
| plan, fecha del plan, cupo(s) | plan, planDate, spots |
| reserva, viajero(s), personas | booking, traveler(s), pax |
| venta, comisión, saldo | sale, commission, balance |
| liquidación, ítems de la liquidación | settlement, settlement items |
| dispersión, cuenta de dispersión, anticipo | payout, payout account, advance |
| reseña, calificación | review, rating |
| resumen (tablero) | overview |
| salidas del periodo, quiénes van | departures, attendees |
| cifras del periodo, por resolver, tus planes | period figures, action items, your plans |
| calendario de actividad, periodo | activity calendar, period |
| itinerario, punto de encuentro, política de cancelación | itinerary, meeting point, cancellation policy |
| incluye, lo esencial, descripción, fotos, encabezado, sección | includes, essentials, description, photos, header, section |
| duración, borrador, publicar | duration, draft, publish |
| verificación, onboarding, consentimiento, documento legal | verification, onboarding, consent, legal document |
| sesión, cuenta, menú de cuenta, cuentas demo | session, account, account menu, demo accounts |
| marco (Shell), cambios de la agencia | shell, agency changes |
| tema, preferencia, sistema/claro/oscuro | theme, preference, system/light/dark |
| aviso, toast, confirmar, pendiente, responder | notice, toast, confirm, pending, answer |
| diálogo, campo, tarjeta, tabla de datos, columna, fila, celda | dialog, field, card, data table, column, row, cell |
| franja de métricas, métrica, esqueleto, página, segmentado | metrics strip, metric, skeleton, page, segmented control |
| ícono, tonos, chips, vacío | icon, tones, chips, empty |
| ruta, ruta actual, ir a, volver | route, current route, goTo, goBack |
| tras dibujar | after render (`useAfterRender`) |
| cargar, cargando, recargar, guardar, guardando | load, loading, reload, save, saving |
| filtro, filtrar, historial, generador | filter, filter, history, generator |
| error, mensaje de error, alerta | error, error message, alert |

Carpetas de features: `agencias`→`agencies`, `liquidaciones`→`settlements`, `planes`→`plans`,
`resenas`→`reviews`, `resumen`→`overview`, `ventas`→`sales` (`admin`, `auth`, `legal` quedan).

## Tasks

- T1 [x] Regla en `CLAUDE.md` y este documento — inline — commit: (este)
- T2 [ ] `src/shared/**`, `src/app/**`, `src/main.tsx`, `features/auth/**` y sus tests + `tests/*.ts(x)` de soporte — worker — commit: —
- T3 [ ] `features/{agencies,legal,sales,reviews,overview}` y sus tests — worker — commit: —
- T4 [ ] `features/{plans,admin,settlements}` y sus tests + valores internos de estado + barrido final de identificadores — worker — commit: —
- T5 [ ] Clases y tokens de CSS (`app.css`, `className`) y atributos `data-*` en inglés, con verificación visual — worker — commit: —
- T6 [ ] Verificación: tsc, suite completa, navegador; `ARQUITECTURA.md` y `README.md` al día — inline — commit: —

## Log
