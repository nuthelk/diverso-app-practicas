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
- T3 [x] `features/{agencies,legal,sales,reviews,overview}` y sus tests — worker — commit: c4d70b2, 6030915, 8fbc9de, 0395d6f, 83bc657, 83936db, fa61747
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
- L3 (T3) Nombres fuera del glosario. **sales**: `agencySales(agencyId, from?, to?)` (antes `ventas`), `mySales({ from, to })`
  → `{ agency, plans, sales }`, `SaleRow`, `SalesFilter` `'all' | 'paid' | 'pending'`, `paidSales`, `salesTotals` →
  `{ total, commission, balance }`, `filterSales`, `useSales` → `{ loading, error, data: { sales, commissionPct }, reload }`,
  `FILTERS { value, label, emptyTitle }`. **reviews**: `agencyReviews({ limit, offset })`, `AgencyReview`, `PAGE_SIZE`,
  `useReviews` → `{ loading, error, reviews, hasMore, loadingMore, loadMoreError, list, reload, loadMore }`. **legal**:
  `pendingConsents`, `recordConsent(kind)`, `ConsentType`, `LEGAL_VERSION`, `LegalDocument { id, title, summary, sections }`,
  `Section { title, paragraphs }`, `DOCUMENTS`, `PRIVACY_POLICY`, `AGENCY_TERMS`, `TRAVELER_TERMS`; `Consent { privacy,
  setPrivacy, terms, setTerms, termsDoc, privacyError, termsError }` (ids DOM `${uid}-privacy`/`-terms`);
  `useAcceptDocuments`, `useLegalBack`, `backDestination` → `'back' | '/dashboard' | '/login'` (`model/back.ts`).
  **agencies**: `myAgency`, `registerAgency`, `updateAgencyDetails`, `uploadLogo`, `removeLogo`; `RntValidity`
  `'valid' | 'expiring' | 'expired' | 'missing'` (`rntValidity`, `daysUntilExpiry`, `suggestedValidity`; `StatusPill` y su
  test pasan a esas claves); `AgencyFilter` `'pending' | 'attention' | 'verified' | 'rejected' | 'all'` (`agencyCounts`,
  `filterAgencies`; en `admin/` se cambiaron solo esos valores); `NoticeTone`, `verificationNotice` → `{ tone, text }`,
  `validityText` → `{ text, className }`; `AgencyDetails`/`SavableAgencyDetails`/`RegistrationDetails` (conservan las
  claves de columna de `agencies`: son proyecciones de la fila y se esparcen sobre ella), `FieldIssue { field, summary,
  message }` con `field` `'name' | 'rnt' | 'registration' | 'city' | 'phone' | 'email'` (+ `'privacy' | 'terms'` en el
  registro), `RegistrationFields { name, rntNumber, registration, city, phone, email, whatsapp, description }`;
  `useShellAgency`, `useMyAgency` → `{ loading, error, data, setData, reload }`, `useAgencyDetailsEditor` (`draft`,
  `change`, `issues`, `errorFor`, `missing`, `saveError`, `editButton`, `startEditing`, `stopEditing`, `handleKeyDown`,
  `save`), `useAgencyLogo(agency, onUpdated)` → `{ busy: '' | 'uploading' | 'removing', fileInput, chosen, remove, choose }`,
  `useAgencyRegistration`; `AgencyAvatar { agency, size, decorative }`, `AgencyLogo { agency, onUpdated }`,
  `AgencyProfilePage`, `NavSection { path, label, short, icon }`, `SECTIONS`, `isActive`, `currentSection`,
  `ACCOUNT_LINKS`, `agencyChanges`/`notifyAgencyChange`/`useAgencyChanges` (`model/agency-changes.ts`), `LOGO_BUCKET`,
  `validateLogo`, `newLogoPath`, `logoPath`, `agencyInitials`, `agencyColor`. **overview**: `Period { kind, from, to }`,
  `Preset` `'today' | 'thisWeek' | 'thisMonth' | 'next30'`, `PeriodKind` = `Preset | 'day' | 'week' | 'range'`, `PRESETS`,
  `presetPeriod`, `initialPeriod`, `dayPeriod`, `weekPeriod`, `rangePeriod`, `chipText`, `periodTitle`, `periodPhrase`
  (antes `viajesDe`); `model/dates.ts`: `toDate`, `toISO`, `addDays`, `addMonths`, `longDay(iso, 'long' | 'short')`,
  `shortDay`, `dayAbbr`, `rangeText`, `shortRange`, `longRange`, `monthStart`, `monthEnd`, `DAYS`, `SHORT_DAYS`, `MONTHS`,
  `SHORT_MONTHS`; `Departure { id, planId, date, time, title, booked, total, free, percent, departed, today, pending,
  sold }`, `agencyDepartures`, `periodDepartures`, `DeparturesFilter` `'upcoming' | 'past' | 'all'`, `countsByFilter`,
  `initialFilter`, `departuresTotals`, `DEPARTURES_PER_PAGE`, `showingText`; `OverviewNotice { key: 'verification' | 'rnt'
  | 'departures' | 'account', tone, urgent, label, text, action: { text, path } | { text, url } }` (el valor llega a
  `data-aviso`), `overviewNotices`, `RNT_RENEWAL_URL`, `nextPayout` → `{ date, amount }`, `PeriodFigures { departures,
  departed, upcoming, travelers, spots, occupancy, pending, toCollect, sold, commission, toReceive }`, `periodFigures`,
  `Kpi { key: 'departures' | 'travelers' | 'pending' | 'yours', label, value, sub, tone, primary }`, `periodKpis`,
  `nextPayoutKpi`; calendario: `Activity { departures, travelers }`, `DailyActivity`, `MonthDay { date, dayNumber, inMonth,
  today, level, selected, edge, label }`, `MonthWeek { monday, sunday, selected, label, days }`, `calendarMonth` →
  `{ title, weeks }`, `moveFocus`, `pickDay` → `{ period, anchor }`, `calendarStatus`; `Attendee` y `RecentReview` (filas
  de RPC, claves intactas), `AttendeesStatus` `'loading' | 'ok' | 'error'`, `DepartureBooking { id, name, pax, text,
  pending }`, `bookingsByDate`, `spotsText`, `DisplayedReview { id, stars, text, name, plan, when, date }`, `timeAgo`,
  `filledStars`, `reviewsForDisplay`, `PlanSales`, `yourPlans`; `listAttendees`, `recentReviews(limit)`; componentes
  `ActivityCalendar`, `PeriodFiguresStrip` (no `PeriodFigures`: choca con el tipo del modelo), `PeriodSelector`,
  `ActionItems` (`NOTICE_ICONS`: `ICONS` ya es el de `shared/ui/icons`), `Attendees { departure, status, bookings,
  onRetry }`, `ReviewItem { review }`, `RecentReviews`, `PeriodDepartures { departures, period, onClearFilter, attendees,
  onLoadAttendees }`, `YourPlans`; hooks `useAttendees` → `{ attendees, loadAttendees }`, `useOverview` (`OverviewState`:
  `shownPeriod`, `shownTurn`, `loadingPeriod`, `periodError`, `selectPeriod`, `retryPeriod`, `salesList`, `hasAccount`).
- L3 (T3) Quedan en español a propósito: las claves de columna (`AgencyDetails`, `SaleRow`, `Attendee`, `RecentReview`,
  `VerificationLog`), los parámetros de `attendeeRow(plan_date_id, booking_id, nombre_corto, pax, estado)` de
  `OverviewPage.test` (arman la fila de la RPC), los ids de documentos legales y el texto `export const VERSION_LEGAL` que
  `legal.test` busca en `apps/viajero/src/core/legal/documento-legal.ts` (otra app, otra rama). Para T5: el id DOM
  `principal` del `<main>` de `Shell`, `data-aviso`, `data-dia`, `data-semana`, `data-nivel`, `data-extremo`,
  `data-salida-id`, `data-q-cupos`, `data-cifras`, `data-resena` y las clases. Para T4: `cuentasResumen`,
  `misLiquidaciones`, `misPlanes`, `fechaBogota`, `lunesDeSemana`, `yaSalio`, `horaCorta`, `puedeEjecutarse` y los locales de
  sus features (`FILTROS { valor, etiqueta }` de `admin/components/FiltrosAgencias.tsx` ya usa los valores nuevos de
  `AgencyFilter`).
- L4 (T3) Lecciones: (1) `"todos"` en un archivo que lee filas de la base arrastra columnas: `fecha`/`titulo` con `"todos"`
  en `salidas.ts` renombraba `PlanDate.fecha`, `Plan.titulo` y `SaleRow.fecha` en todo el proyecto (el `--dry` lo mostró en
  `planes/`); ahí van ops por línea. Mirar en el `--dry` que no aparezcan archivos fuera del alcance esperado.
  (2) Renombrar una clave de un arreglo literal SIN tipo desde un acceso (`p.titulo`) cambia solo el primer elemento
  (`PASOS[0]`): `tsc` no lo ve (unión de tipos) y la prueba tampoco; revisar cada elemento a mano. (3) Objetos que devuelve
  un hook sin tipo: primera tanda renombra los locales (en el hook y en la desestructuración del consumidor; quedan
  `{ viejo: nuevo }`), segunda tanda renombra la propiedad desde la línea del `return` y el consumidor la sigue; luego
  colapsar `{ a: a }`. (4) `.map((s) => ({ ...s, clave: x }))` y los literales por defecto (`?? { salidas: 0 }`) no están
  tipados por contexto: `tsc` los marca como errores de asignación. (5) `Pick<X, 'a' | 'b'>` y `'ruta' in obj` son
  strings: a mano. (6) El valor de una clave interna puede llegar a un `data-*` (`data-aviso`): la prueba que lo consulta
  cambia el valor, no el nombre del atributo. (7) `departures.ts` tiene un `\0` literal como separador dentro de una
  plantilla: `rg` lo trata como binario (usar `rg -a`). (8) En Git Bash, `rg -l` devuelve rutas con `\`: pasarlas por
  `tr '\\' '/'` antes de `xargs sed`.
