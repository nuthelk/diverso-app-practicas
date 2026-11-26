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
- T2 [x] `src/shared/**`, `src/app/**`, `src/main.tsx`, `features/auth/**` y sus tests + `tests/*.ts(x)` de soporte — worker — commit: 542f8d2, 483efa0, 8ad57ee, f9cb624, 4c0069b
- T3 [ ] `features/{agencies,legal,sales,reviews,overview}` y sus tests — worker — commit: —
- T4 [ ] `features/{plans,admin,settlements}` y sus tests + valores internos de estado + barrido final de identificadores — worker — commit: —
- T5 [ ] Clases y tokens de CSS (`app.css`, `className`) y atributos `data-*` en inglés, con verificación visual — worker — commit: —
- T6 [ ] Verificación: tsc, suite completa, navegador; `ARQUITECTURA.md` y `README.md` al día — inline — commit: —

## Log

- L1 (T2) Nombres fuera del glosario: `useAfterRender` (hook) y su función `afterRender`; `Question`
  `{ title, message, confirmLabel, cancelLabel, danger }` y `pendingAnswer`/`accepted` en `confirm.ts`;
  `joinNames`, `shortDate`, `longDate`, `proseDate` («fecha dentro de una frase»), `todayISO` en `format.ts`;
  `errorMessage`, `ERROR_MESSAGES`, `NOTES_WITH_POLICY_MESSAGE`; `ThemePreference`, `THEME_STORAGE_KEY`,
  `readPreference`, `chooseTheme`, `initTheme`, `LEGACY_PREFERENCES`; `NOTICE_TONES`, `NOTICE_BADGE_TONES` (el «brote»
  del ícono), `TONE_ICONS`, `TONE_TEXT`; `PageHeader.beside` (antes `junto`), `Card.flush` (antes `sinRelleno`),
  `Icon.path` (antes `trazo`), `labelledBy` (antes `etiquetadoPor`), `ChipOption`/`SegmentOption`/`SelectOption`
  `{ value, label, count?, icon? }` (`Option` choca con el constructor global del DOM); `DataTable.rowKey` (antes
  `clave`: `key` está reservada en React) y `Column { key, title, num, primary }`; claves de `ICONS`: `plus, close, back,
  edit, calendar, publish, trash, warning, offline, receipt, building, map, shield, document, arrow, bank, user, moon,
  sun, logout`; `RootLayout`, `HomePage`, `LoadingScreen`, `ErrorScreen`, `RouteAnnouncer` (id DOM `route-announcer`),
  `handleError` (`app/handle-error.ts`), `LegalRoute`, `EditPlanRoute`, `SettlementDetailRoute`, `createRouter`;
  `AccountMenu { title, status, avatar(size), links: { path, text, icon }[] }`, `useSignOut`,
  `useStarterDestination` → `{ error, retry }`, `currentProfile`, `sessionRedirect`, `DemoAccounts { onSelect }`;
  tests: `renderWithRoute(ui, { route, pattern })` → `{ route(), goTo() }`, `fakeAuth`, `pageSpy`/`propsOf`,
  `recorded`/`reset` (`fake-supabase.ts`), fixtures `text, agency, planDate, plan, sale, settlement, settlementItem,
  payoutAccountSummary, TODAY, TODAY_BOGOTA, inTimeZone, mockScreen`.
- L1 (T2) Valores internos: tema `'system' | 'light' | 'dark'` (se leen y se migran `'sistema'/'claro'/'oscuro'`;
  `index.html` aplica la misma regla); tono de `Notice` `'info' | 'warning' | 'error'`; tono de `Metric`
  `'neutral' | 'accent' | 'warning' | 'ok'`; `Empty.icon` por defecto `'warning'`. Para que compile se cambiaron SOLO
  esos valores en `agencias/model/verificacion.ts` (`TonoAviso`), `resumen/model/resumen.ts` y sus tests, y los
  `icon="…"`/`tone="…"` de las páginas. `StatusPill` conserva sus tonos (`ok|alerta|error|neutra`) porque arman la
  clase `pildora-${tone}`: queda para T5. Ids DOM internos (`${uid}-help`, `-field`, `-button`, `-label`, `-title`,
  `-description`, `-theme`, `demo-title`) ya en inglés.
- L2 (T2) `renombrar.mjs` (copia del scratchpad) se amplió: (1) el mover reescribe también el alias `@tests/`; (2) con
  `RENOMBRAR_LOCALES=1`, al renombrar una propiedad renombra además la variable de cada desestructuración abreviada
  (`const { fallo } = useX()` → `const { error } = useX()`), en todo el proyecto; (3) nunca arranca ni edita sobre un
  nombre con guiones: sin esa guarda, renombrar la prop `principal` cambió el atributo JSX `data-principal` por
  `primary` (el servicio de lenguaje lo liga a la prop). Revisar siempre que `data-*`/`aria-*` queden iguales.
- L2 (T2) Para tipos de opciones (`ChipOption`, `SelectOption`, `SegmentOption`) que T3/T4 arman con objetos sin
  tipo (`{ valor, etiqueta, cantidad }`), se adaptó solo el punto de uso (`FILTROS.map((f) => ({ value: f.valor,
  label: f.etiqueta, … }))`), sin tocar las declaraciones de la feature; T3/T4 pueden simplificarlo al renombrar las
  suyas. Igual con `ENLACES_CUENTA` de `Shell.tsx` (`{ path, text, icon }`).
- L2 (T2) Cosas que el servicio de lenguaje no sigue y se corrigieron a mano: claves de las fábricas de `vi.mock`
  (`{ confirm: vi.fn() }`, `{ sessionRedirect: () => null }`, `currentProfile` en `fake-auth`), `expect.objectContaining`,
  objetos sin tipo (`COLUMNS`/`base` de DataTable.test, `OPTIONS` de Chips/Select.test), valores string de uniones
  (`icon="…"`, `tone="…"`, tema) y el lado propiedad de `({ respuesta: answer } = …)`. `tsc` encuentra casi todo;
  las claves de `vi.mock` y `toMatchObject` solo las encuentra la suite.
- L2 (T2) Para T3/T4: quedan locales en español creados por consumidores de lo compartido (p. ej. `const trasDibujar =
  useAfterRender()`, `let irA = r.goTo`, `{ route: ruta }` en `Shell.test`), los mocks `miAgencia` /
  `consentimientosPendientes` y las cadenas de `pageSpy('auth/pages/LoginPage')` (son rutas de features). Para T5:
  `data-pagina`/`data-envoltorio` de `page-spy`, `data-fondo-dialogo`, `data-contenido`, `data-pie`, `data-cerrar`,
  `data-principal`, `data-th`, los tonos de `StatusPill` y `fuentes.css`/clases de `tokens.test`/`shared-styles.test`.
