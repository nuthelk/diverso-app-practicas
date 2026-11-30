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
- T4 [x] `features/{plans,admin,settlements}` y sus tests + valores internos de estado + barrido final de identificadores — worker — commit: de85a78, 1faef37, 260651f, 2d02a22, 020c68e, 9de7370 (+ este registro)
- T5 [x] Clases y tokens de CSS (`app.css`, `className`) y atributos `data-*` en inglés, con verificación visual — worker — commit: 17581c4, c619ec8 (+ este registro)
- T6 [x] Verificación: tsc, suite completa, navegador; `ARQUITECTURA.md` y `README.md` al día — inline — commit: (este)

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
- L5 (T4) Nombres fuera del glosario. **settlements**: `Settlement`, `SettlementItem`, `SettlementDetail` (filas: conservan
  columnas), `SettlementType`, `SettlementStatus`, `SettlementItemType`, `PayoutAccountSummary` (fila de la vista
  `cuentas_dispersion_resumen`), `PayoutAccount { bank, accountType, accountNumber, holder, documentType, documentNumber }`
  (modelo del formulario; `PayoutAccountRow`, `accountFromRow`, `accountToRow` en `settlements.api.ts`), `AccountType`,
  `DocumentType`, `AccountErrors` (claves de `PayoutAccount`), `ACCOUNT_TYPES`/`DOCUMENT_TYPES` `{ value, label }` (se pasan
  tal cual a `Select`), `BANKS`, `TEST_MODE_NOTICE`, `settlementTypeLabel`, `settlementStatusLabel`, `canExecute` (antes
  `puedeEjecutarse`), `statusNote`, `accountTypeLabel`, `accountText`, `SettlementsFilter` `'pending' | 'paid' | 'all'`,
  `filterSettlements`, `itemTypeLabel`, `ITEM_TYPE_HELP`, `itemTypeHelp`, `periodText`, `maskAccount`, `normalizeAccount`,
  `validateAccount`, `settlementTotals` → `{ pending, paidTest }`, `weekMonday` (antes `lunesDeSemana`), `weekRange` →
  `{ start, end }`, `previousWeek`, `weekEnded`; api `mySettlements`, `settlementDetail`, `myPayoutAccount`,
  `savePayoutAccount`, `payoutAccountSummaries` (antes `cuentasResumen`), `servicesRendered`; hooks `useSettlements` →
  `{ loading, error, data: { agency, settlements, account, services }, reload }`, `useSettlementDetail` → `{ loading, error,
  settlement }`, `usePayoutAccount` → `{ loading, saving, error, agency, exists, account, setAccount, errors, show, save }`;
  `SettlementItems`, `SettlementsPage`, `SettlementDetailPage`, `PayoutAccountPage`; claves de columnas de `DataTable`
  (`booking, plan, date, concept, gross, commission, net` / `period, type, gross, commission, net, advances, toPay, status`);
  ids DOM `suggested-banks`, `account-type-label`, `document-type-label`. **admin**: api `allSettlements`,
  `generateSettlements(week)`, `generateAdvances`, `executeSettlement`, `blockAdvance`, `allAgencies`, `verifyAgency(id,
  validUntil)`, `rejectAgency(id, reason)`, `updateValidity`, `verificationHistory`; `ActionType` `'verify' | 'reject' |
  'renew'`, `initialValidity`, `weekGeneratedNotice`, `advancesGeneratedNotice`, `submitLabel`, `actionConsequence`;
  `useAdminAgencies` (`loading, error, filter, counts, visible, search, setSearch, chooseFilter, reload, action { type,
  agency }, validityDate, setValidityDate, reason, setReason, confirmed, setConfirmed, processing, actionError, open, cancel,
  execute, openHistory, history, toggleHistory`), `useAdminPayouts` (`loading, error, reload, filter, setFilter, counts,
  visible, verified, accountOf, week, setWeek, generating, generateWeek, advancesNow, expanded, items, toggleItems,
  toggleBlock, toConfirm, askConfirmation, cancelConfirmation, executing, actionError, execute`); componentes `AdminHeader
  { active: 'agencies' | 'payouts' }` (`SECTIONS { id, label, href }`), `AgencyAdvances { agencies, accountOf, onToggle }`
  (columnas `agency, account, advances`), `ConfirmPayout { settlement, account, executing, error, onCancel, onConfirm }`,
  `AgencyFilters`/`SettlementFilters { filter, counts, onChoose }` (`FILTERS { value, label }`), `AgencyActionForm`,
  `SettlementGenerator { week, setWeek, generating, onGenerateWeek, onAdvances }`, `AgencyHistory { history }`
  (`ACTION_LABELS`), `AgencyCard { agency, action, historyOpen, …, onOpen, onCancel, onExecute, onHistory }`,
  `SettlementCard { settlement, account, expanded, items, onExecute, onItems }`; `AdminAgenciesPage`, `AdminPayoutsPage`.
  **plans**: `PlanDraft { id, title, destination, category, priceCop, summary, description, durationText, meetingPoint,
  includes, includesTransport, includesFood, includesLodging, itinerary, cancellationPolicy, policyNotes,
  freeCancellationHours, partialRefundHours, partialRefundPercent, departureTime, photos }`, `ItineraryStep { time, activity
  }`; `api/plan-row.ts`: `planToDraft` (antes `draftDesdePlan`), `draftToRow`, `durationHours` (el itinerario jsonb sigue
  con `hora`/`actividad`); `CATEGORIES { value, label, emoji }`, `CategoryValue`, `categoryLabel`, `emptyDraft`,
  `addInclude`, `addPhoto`, `departureOf`, `hasDeparted` (antes `yaSalio`), `bogotaDate` (antes `fechaBogota`),
  `upcomingDates`, `plansSummary`, `priceError`, `BOGOTA_OFFSET_MS`; `model/policy.ts`: `PolicyNumbers`, `PolicyWithNotes`,
  `PolicyErrors` con claves `freeHours | partialHours | partialPercent | departureTime | notes` (son también los valores de
  `data-campo`, junto con `title`, `destination`, `price`), `policyText`, `normalizeNotes`, `fullPolicyText`,
  `RULES_IN_NOTES`, `notesHavePolicy`, `validatePolicy`, `shortTime` (antes `horaCorta`), `withGeneratedPolicy`;
  `model/duration.ts`: `UNITS` `'days' | 'hours' | 'minutes'`, `DurationUnit`, `UNIT_LABELS`, `unitOptions` → `{ value, label
  }[]`, `composeDuration`, `parseDuration` → `{ amount, unit }`; `components/number-input.ts` → `numberFromInput`; api
  `myPlans` (antes `misPlanes`), `createPlan`, `updatePlan`, `publishPlan`, `addPlanDate(planId, date, totalSpots)`,
  `deletePlanDate`; hooks `usePlans` → `{ loading, error, data, reload, retry, togglePublished }`, `usePlanDates(plan,
  onClose)` → `{ date, setDate, spots, setSpots, saving, error, add, remove }`, `usePlanForm` (`PendingIssue { field, message
  }`, `durationAmount`, `durationUnit`, `loading`, `saving`, `loadError`, `serverError`, `attempted`, `policyErrors`,
  `previewText`, `priceErrorText`, `pendingIssues`, `summaryRef`, `goToField`, `save`); componentes `DatesModal { plan,
  onClose }`, `plan-form/{PlanHeader, PlanPhotos, CancellationPolicy, Section { title }, DescriptionSection,
  MeetingPointSection, EssentialsSection, IncludesSection (TOGGLES), ItinerarySection}`, `PlansPage`; ids DOM `plan-form`,
  `duration-label`, `${uid}-summary`; prueba `tests/unit/features/plans/design.test.ts` (glob `/src/features/plans/**`).
  **agencies** (pendiente de T3): `AgencyDetails { name, city, phone, email, whatsapp, description }`, `SavableAgencyDetails`,
  `RegistrationDetails` (+ `rntNumber`, `registration`); `api/agency-row.ts`: `detailsFromAgency`, `detailsToRow`,
  `registrationToRow` (`registerAgency(details: RegistrationDetails)`). **Barrido**: `${uid}-month` en `ActivityCalendar`.
- L5 (T4) Quedan en español a propósito: claves de filas y RPC (`Plan`, `PlanDate`, `Settlement*`, `PayoutAccountSummary`,
  `Agency`, el resultado de `generar_liquidaciones` `{ periodo_inicio, periodo_fin, liquidaciones, items }`), valores de
  enums de la base (`PlanStatus`, `SettlementStatus`, `AccountType`, `VerificationLog['accion']`, categorías), el parámetro
  `estado` de `attendeeRow` (T3), nombres propios de fixtures (`eco`, `guatape`, `rio`, `san`) y las descripciones de
  `describe`/`it` aunque nombren funciones viejas (`describe('draftDesdePlan')`). Para T5: el id DOM `principal`
  (`AdminHeader`, páginas de admin, `Shell`), los `data-*` en español (`data-campo` —sus valores ya están en inglés—,
  `data-principal`, `data-th`, `data-vacio`, `data-pagina`, `data-nivel`, `data-dia`, `data-cifras`, `data-semana`,
  `data-resena(s)`, `data-viajeros`, `data-tus-planes`, `data-total`, `data-salida-id`, `data-fondo-dialogo`,
  `data-extremo`, `data-reserva(s)`, `data-q-vacio`, `data-q-fecha`, `data-q-error`, `data-q-cupos`, `data-plan-btn`,
  `data-mostrando`, `data-envoltorio`, `data-detalle`, `data-cuenta`, `data-aviso`, `data-sin-resenas`, `data-sin-carga`,
  `data-quienes`, `data-pie`, `data-pendiente`, `data-leyenda`, `data-frase`, `data-contenido`, `data-cerrar`,
  `data-al-dia`, `data-plan`, `data-periodo`, `data-migas`, `data-mes`, `data-estado`, `data-error-periodo`,
  `data-dinero`), el `data-testid="politica-texto"`, las clases de `app.css` (`aparecer`, `boton-icono`, `btn-chico`,
  `btn-peligro`, `btn-primario`, `btn-secundario`, `btn-texto`, `btn-urgente`, `campo`, `cifra`, `enlace`,
  `etiqueta-campo`, `etiqueta-seccion`, `franja`, `monte`, `pildora*`, `prueba`, `pulso`, `saltar`, `tabla`,
  `tabla-datos`, `tarjeta`, `titulo-seccion`), los tokens de `@theme` (colores `bosque`, `helecho`, `heliconia`,
  `niebla`, `tinta`, `linea`, `contorno`, `relleno`, `musgo`, `pico`, `bruma`, `superficie`, `foco`, `anillo`,
  `sobre-*`, `prueba-*`; textos `cuerpo`, `detalle`, `destacado`, `seccion`, `pagina`, `nota`, `cifra-grande`; radios
  `brote`, `campo`, `hoja*`, `pildora`; breakpoint `ancho`) y los tonos de `StatusPill` (`alerta`, `neutra`).
- L6 (T4) Lecciones: (1) un modelo que se esparce sobre una fila (`setAgency({ ...agency, ...details })`) deja de
  actualizarla en silencio al pasar sus claves a inglés: `tsc` no lo marca (un spread no tiene chequeo de propiedades de
  más); solo lo encontró la prueba de la página. Buscar los `...` de cada modelo renombrado. (2) `Pick<X, 'a'>`/`Omit` sí
  los sigue el servicio de lenguaje en las referencias (`p.a`), pero la cadena dentro de `Pick<…>` y las claves de
  `Partial<Record<'a' | 'b', …>>` son texto: a mano (las encuentra `tsc`). (3) `perl -pi -e 'if ($. <= 13) …' a b` no
  reinicia `$.` por archivo: el segundo archivo no se tocó; con varios archivos, un bucle de shell. (4) Con número de línea
  el renombre arranca en la PRIMERA coincidencia del nombre en esa línea: en `x.map((it) => it.tipo).flatMap((tipo) => …)`
  tomó `it.tipo` (propiedad de la fila) y renombraba `SettlementItem.tipo` en todo el proyecto; el `--dry` lo mostró en
  `fixtures.ts`. Elegir una línea donde el nombre aparezca solo como lo que se quiere renombrar. (5) Un objeto que una
  prueba usa a la vez como entrada y como fila esperada (`expect(rec.update).toEqual(details)`) se parte en entrada del
  modelo y fila esperada, para no tocar el payload esperado. (6) `toEqual`, `toMatchObject`, `expect.objectContaining` y los
  `it.each` con claves o valores de unión no los sigue el renombre: la suite los encuentra; los negativos
  (`not.toMatchObject`) pasarían en falso, revisarlos a mano. (7) Los comentarios con nombres viejos se encuentran
  escaneando solo los tokens de comentario con el escáner de TypeScript contra la lista de nombres viejos de los specs
  (`oldc.mjs`/`stale.mjs` en el scratchpad de T4); un `rg` simple se ahoga en la prosa en español.
- L7 (T5) Mapeo (fuente única: `mapping.mjs` en el scratchpad de T5; lo aplicó `apply.mjs`, que tokeniza el CSS y, en TS/TSX,
  solo los strings de clases, los nombres `data-*` de JSX y de selectores, y los ids). **Colores** (`--color-*` y la
  variable `--x` de `:root`/`.dark`): `niebla`→`fog`, `niebla-2`→`fog-2`, `superficie`→`surface`, `linea`→`line`,
  `contorno`→`edge`, `tinta(-2,-3)`→`ink(-2,-3)`, `bosque(-2)`→`forest(-2)`, `sobre-bosque(-2)`→`on-forest(-2)`,
  `helecho`→`fern`, `sobre-helecho`→`on-fern`, `musgo`→`moss`, `relleno`→`filled`, `heliconia` y `heliconia-bg` (igual),
  `sobre-heliconia`→`on-heliconia`, `pico`→`peak`, `prueba-bg/-ink`→`sandbox-bg/-ink`, `foco`→`halo`. **Variables sin
  utilidad**: `--foco-bosque`→`--halo-forest`, `--bruma`→`--haze`, `--anillo`→`--focus-halo`, `--franja-columnas`→
  `--strip-columns`. **Texto**: `nota`→`note`, `detalle`→`detail`, `cuerpo`→`body`, `destacado`→`lead`, `seccion`→`section`,
  `pagina`→`page`, `cifra-grande`→`figure-lg`. **Radios**: `hoja`→`leaf`, `hoja-chica`→`leaf-sm`, `hoja-grande`→`leaf-lg`,
  `brote`→`bud`, `pildora`→`pill`, `campo`→`field`. **Breakpoint**: `ancho`→`wide`. **Keyframes**: `aparecer`→`appear`,
  `pulso`→`breathe`. **Clases**: `aparecer`→`appear`, `pulso`→`breathe`, `boton-icono`→`icon-button`, `btn-chico`→`btn-sm`,
  `btn-peligro`→`btn-danger`, `btn-primario`→`btn-primary`, `btn-secundario`→`btn-secondary`, `btn-texto`→`btn-text`,
  `btn-urgente`→`btn-urgent`, `campo`→`field`, `cifra`→`figure`, `enlace`→`link`, `etiqueta-campo`→`field-label`,
  `etiqueta-seccion`→`section-label`, `franja`→`strip`, `monte`→`canopy` (también en `in-[.canopy]:`), `pildora`→`pill`,
  `pildora-{ok,alerta,error,neutra,hoy}`→`pill-{ok,warning,error,neutral,today}`, `prueba`→`sandbox`, `saltar`→`skip-link`,
  `tabla`→`ledger`, `tabla-datos`→`ledger-stack`, `tarjeta`→`card`, `titulo-seccion`→`section-title`, `td.fecha`→`td.date`
  (selector muerto: ningún componente usa esa clase). Tonos de `StatusPill`: `alerta`→`warning`, `neutra`→`neutral`.
  **`data-*`**: `al-dia`→`all-clear`, `aviso`→`notice`, `campo`→`field`, `cerrar`→`close`, `cifras`→`figures`,
  `contenido`→`content`, `cuenta`→`count`, `detalle`→`detail`, `dia`→`day`, `dinero`→`money`, `envoltorio`→`wrapper`,
  `error-periodo`→`period-error`, `estado`→`status`, `extremo`→`edge`, `fondo-dialogo`→`dialog-backdrop`, `frase`→`phrase`,
  `leyenda`→`legend`, `mes`→`month`, `migas`→`breadcrumbs`, `mostrando`→`showing`, `nivel`→`level`, `pagina`→`page`,
  `pendiente`→`pending`, `periodo`→`period`, `pie`→`footer`, `principal`→`primary`, `q-cupos/-error/-fecha/-vacio`→
  `attendees-spots/-error/-date/-empty`, `quienes`→`attendees`, `resena(s)`→`review(s)`, `reserva(s)`→`booking(s)`,
  `salida-id`→`departure-id`, `semana`→`week`, `sin-carga`→`load-error`, `sin-resenas`→`no-reviews`, `tus-planes`→
  `your-plans`, `vacio`→`empty`, `viajeros`→`travelers`. Ya estaban en inglés `data-th`, `data-total`, `data-plan`,
  `data-plan-btn`, `data-kpi`, `data-spark`, `data-pax`, `data-autofocus`, y los valores de `data-notice`, `data-field` y
  `data-page`. **Ids**: `principal`→`main-content` (`<main>` de `Shell` y de las páginas de admin; `AdminHeader` lo enfoca
  con `getElementById`), `h-avisos`→`h-notices`, `h-salidas`→`h-departures`, `h-cifras`→`h-figures`, `detalle-${id}`→
  `detail-${id}` (con su `aria-controls`), `data-testid="politica-texto"`→`"policy-text"`. **Archivo**: `src/fuentes.css`→
  `src/fonts.css`.
- L7 (T5) Choques con Tailwind 4 (`collisions.mjs`: compila `@import "tailwindcss"` solo con los valores por defecto y lee
  `theme.css` y el design system): ninguna clase nueva genera CSS por sí sola ni es raíz de utilidad o variant (se evitaron
  `table`, `ring`, `outline`, `fill` y `focus`: por eso `tabla`→`ledger`, `relleno`→`filled`, `foco`→`halo`, `anillo`→`focus-halo`,
  y `pulso`→`breathe` en vez de `pulse`, que es un keyframes de Tailwind); ningún color, texto, radio o breakpoint coincide con
  una clave por defecto (`sm`, `lg`, `full`, `base`…) ni con una paleta. `mist` SÍ chocaba (`--color-mist-50…950` existe desde
  Tailwind 4.2): por eso la niebla es `fog`. Único aviso restante: existe `--tracking-wide`, pero es otro espacio
  (`tracking-wide`); el variant `wide:` no choca con nada.
- L7 (T5) Verificación sin servidor: `twbuild.mjs` compila `app.css` con `@tailwindcss/node` y el escáner de `@tailwindcss/oxide`
  (el mismo motor del plugin de Vite) antes y después; `compare.mjs`/`compare2.mjs` renombran el CSS viejo con el mapeo y lo
  comparan bloque a bloque con el nuevo: 632 = 632 bloques con las mismas declaraciones; la única diferencia es el selector
  muerto `td.fecha`→`td.date`. Cambia el ORDEN de 69 pares de utilidades que fijan la misma propiedad (Tailwind desempata por
  nombre), pero `cooccur.mjs` mostró que ningún elemento lleva a la vez las dos de un par (van en ramas excluyentes de un
  ternario o de un mapa de tonos). Conteo 1:1 (`counts.mjs`): las 149 formas con prefijo (`bg-x`, `--x`, `data-x`…) tienen
  tantas apariciones nuevas como viejas había, y cero viejas.
- L8 (T5) Lecciones: (1) una palabra suelta en strings toca textos: `prueba` es una clase y también «Modo de prueba». La clase
  suelta solo se cambia en `className`, en un string que ya tiene otra clase real (sacada del CSS compilado) o como único
  token de `toContain`/`classList.contains`, y nunca en títulos de `describe`/`it`; el `--dry` mostró
  `not.toContain('Modo de prueba')` convertido en «Modo de sandbox» con la primera regla. (2) Buscar en un objeto literal con
  `MAP[x]` devuelve lo de `Object.prototype`: el string `'toString'` se volvió el código de la función; los mapas van con
  `Object.create(null)`. (3) Las clases dentro de un variant arbitrario (`in-[.monte]:`) no son tokens sueltos: lo delató el CSS
  compilado (`:where(:is(.monte))` en el nuevo). (4) Los regex literales (`/var\(--text-cuerpo\)/`) no son strings para el
  escáner: a mano. (5) Tailwind escanea también los `.md` de la app: escribir `ring` entre comillas invertidas en
  `ARQUITECTURA.md` generó una utilidad `.ring` de más, y un comentario con `--color-ink` emitía esa variable. (6) El chequeo
  `--color-(slate|brand|ink|paper)` de `tokens.test` vigilaba la escala vieja `ink-50…900`; con la tinta nueva llamada `ink` se
  acotó a `ink-\d{2,3}`. (7) Con autocrlf, `sed -i` de Git Bash pasa el archivo a LF; Git lo normaliza, pero conviene escribir
  con Node conservando el fin de línea. (8) Quedan títulos de `it` que nombran la clase vieja («su envoltura lleva
  .tabla-datos…»): son descripciones y quedan en español, como en T4.
- L9 (T6, verificación): tsc limpio; vitest 80 archivos / 1111 casos. En el navegador, contra Supabase local y la cuenta demo verificada, se tomó antes de T5 una línea base de 10 rutas (texto + 34 propiedades computadas de cada elemento) y después de T5 la comparación dio 0 diferencias en 1886 elementos. El formulario de edición de plan y el editor de datos de la agencia cargan con el mapeo fila ↔ modelo nuevo.
