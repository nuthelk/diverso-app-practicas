# Arquitectura del Panel de Agencias

Este documento explica cómo está organizado `apps/panel`, el panel web donde las agencias de turismo publican planes,
gestionan cupos y concilian sus pagos (y donde el administrador verifica agencias y ejecuta dispersiones).

Está hecho con **React 19 + React Router 7 + Vite + Tailwind CSS 4**, en TypeScript. El documento describe la
estructura, las convenciones que sigue todo el código y las razones detrás de cada una.

---

## 1. Tecnologías

| Pieza | Elección | Para qué |
| --- | --- | --- |
| Lenguaje | TypeScript (modo `strict`) | Tipos en todo el código y los tests |
| Interfaz | React 19 | Componentes y hooks |
| Empaquetador | Vite 7 (`@vitejs/plugin-react`) | Servidor de desarrollo y build estático (`dist/`) |
| Rutas | React Router 7 (`createHashRouter`, modo «data») | URLs con hash: `#/planes`, `#/liquidaciones/123` |
| Estilos | Tailwind CSS 4 (`@tailwindcss/vite`) + `src/app.css` | Tokens de diseño por rol (rediseño: blanco y casi negro con un acento verde), claro y oscuro |
| Tipografía | `@fontsource/barlow` + fuente del sistema | Barlow autoalojada para títulos y cifras (sin peticiones a Google); el texto usa la fuente del equipo |
| Datos | `@supabase/supabase-js` | Autenticación, tablas, funciones SQL y almacenamiento |
| Pruebas | Vitest 5 + jsdom + Testing Library (React) | Pruebas unitarias y de componentes |

**¿Por qué URLs con hash?** El panel se publica como sitio estático. El hosting solo entrega `index.html` en la raíz; si
la URL fuera `/planes`, el servidor respondería 404. Con `#/planes` el servidor siempre entrega `index.html` y es el
router del navegador el que lee lo que va después del `#`.

Comandos (desde `apps/panel`):

```bash
npm install      # dependencias
npm run dev      # servidor de desarrollo
npm test         # todas las pruebas (vitest run)
npm run check    # chequeo de tipos (tsc --noEmit)
npm run build    # chequeo de tipos + build estático en dist/
```

---

## 2. La idea central: arquitectura «que grita» (Screaming Architecture)

Al abrir `src/features/` lo primero que se ve es **de qué trata el negocio**, no qué framework se usa:

```
src/features/
  auth/           crear cuenta, entrar, salir, decidir a dónde va cada quien (y cerrar el panel a cuentas de viajero)
  agencies/       registro (onboarding), perfil, y el `Shell` de la agencia (su menú y su cuenta sobre el marco compartido)
  plans/          crear, editar y publicar planes con sus fechas y cupos
  plan-insights/  vista de un plan: compradores, medios de pago y reseña más reciente
  departures/     detalle de una salida: reservas y viajeros
  overview/       tablero operativo: por resolver, cifras, salidas del período
  sales/          reservas vendidas y conciliación de comisión
  statistics/     estadísticas de ingresos, ocupación, cancelaciones y calificaciones
  reviews/        reseñas de los viajeros
  settlements/    pagos semanales a la agencia (liquidaciones) y su cuenta bancaria
  legal/          términos, privacidad y consentimientos
  admin/          verificación de agencias y dispersiones (rol administrador)
```

Una analogía de construcción: en vez de organizar un edificio por materiales («todo el cemento en un piso, todos los
cables en otro»), se organiza por **apartamentos**. Cada apartamento (feature) tiene su propia cocina, baño y
habitaciones (capas), y comparte con los demás solo lo común: la estructura y las tuberías generales (`shared/`).

Ventajas que se pueden defender:

- **Cambios localizados**: un cambio en las liquidaciones (`settlements/`) toca casi siempre una sola carpeta.
- **Equipos en paralelo**: cada feature se puede construir o mantener sin pisar a las demás.
- **Se lee el dominio**: una persona nueva entiende qué hace el sistema mirando nombres de carpetas.

---

## 3. Estructura completa

```
apps/panel/
  index.html              Documento base: idioma, metadatos, manifest PWA y el script de tema (sin destello)
  public/                 Archivos servidos tal cual: favicon, íconos PWA, logo_diverso.png, manifest
  src/
    main.tsx              Punto de entrada: crea el router y lo monta en <div id="root">
    app.css, fonts.css    Tokens de diseño, clases compartidas (.btn, .field, .card…) y fuentes
    app/                  CAPA DE APLICACIÓN: une las features
      router.tsx          Árbol de rutas (todas las URLs del panel)
      layouts/
        RootLayout.tsx    Envuelve TODO: tema, guard de sesión, spinner inicial, Toast y Confirmación
        PanelLayout.tsx   Envuelve las secciones de la agencia con el marco (Shell, con el riel lateral); a una cuenta de viajero le muestra el aviso, no el panel
        FocusedLayout.tsx La misma guarda que PanelLayout, sin el riel: pantallas con barra propia (el registro de la agencia)
      RouteAnnouncer.tsx  Anuncia el cambio de página a lectores de pantalla
      ErrorPage.tsx       Página de error (404 y errores inesperados)
      HomePage.tsx        «/»: con sesión manda al Starter
      handle-error.ts     Registra los errores inesperados (no los 404)
      params/doc.ts       Valida el documento legal de /legal/:doc
    features/<feature>/   CAPA DE NEGOCIO, una carpeta por funcionalidad (ver §4)
      api/                Acceso a datos (Supabase)
      model/              Reglas de negocio y estado
      hooks/              Lógica con estado de React (cargar datos, navegar…)
      components/         Componentes de presentación de la feature
      pages/              Pantallas completas (contenedores)
    shared/               CAPA COMPARTIDA: lo que usan varias features
      api/                Cliente de Supabase y traducción de errores
      lib/                Formato (moneda, fechas), tema, toast, confirmación, store, useAfterRender
      ui/                 Sistema de diseño: Dialog, Select, DataTable, Pager, Card, Field, Metric, Meter, Stars, Sparkline, Topography…
        rail/             El marco del panel (`PanelFrame`, riel, barras del celular, tema) y los tipos de navegación (`NavItem`, `NavGroup`)
  tests/
    unit/                 Pruebas, con la MISMA estructura de carpetas que src/
    fixtures.ts           Datos de ejemplo (agency, plan, sale, settlement…)
    fake-supabase.ts      Supabase simulado para probar la capa api/ sin red (tablas, RPC y Edge Functions)
    fake-auth.ts          Sesión simulada para probar pantallas
    render.tsx            renderWithRoute(): dibuja un componente dentro de un router en memoria
    page-spy.tsx          Reemplaza una página por un espía que muestra sus props
```

Alias de importación (configurados en Vite, Vitest y TypeScript):

- `@/…` → `src/…` (por ejemplo `import Card from '@/shared/ui/Card'`)
- `@tests/…` → `tests/…`

### Reglas de dependencia entre capas

```
app/  ──usa──▶  features/  ──usa──▶  shared/
                    │
                    └── una feature puede usar el api/ o model/ de otra (p. ej. sales lee plans),
                        pero shared/ NUNCA importa de features/ ni de app/
```

`shared/` es la base del edificio: no sabe qué apartamentos hay encima. Lo que una feature tiene de propio entra al
componente compartido por props, callbacks o ranuras (`ReactNode`): el marco del panel (`shared/ui/rail/PanelFrame`)
recibe el menú, la cuenta (con su `onSignOut`) y el aviso desde `agencies/components/Shell` y desde
`admin/components/AdminShell`, y ninguna de las dos features depende de la otra por el marco. `tests/unit/shared/layering.test`
lee el código y falla si `shared/` importa de `features/` o `app/`, o si `admin/` importa la interfaz o el menú de `agencies/`.

---

## 4. Capas dentro de una feature

Cada feature se divide en capas con una responsabilidad clara. Ejemplo con `auth`:

| Capa | Qué contiene | ¿Conoce React? | Ejemplo |
| --- | --- | --- | --- |
| `api/` | Llamadas a Supabase y el mapeo fila ↔ modelo (los modelos que se editan tienen claves en inglés; las filas, las columnas de la base). Reciben y devuelven datos, lanzan errores. | No | `agencies.api.ts → myAgency()`, `agency-row.ts → detailsFromAgency()` |
| `model/` | Reglas de negocio puras (cálculos, validaciones, textos) y el estado global de la feature. | No (salvo el hook del store) | `session.ts → sessionRedirect()` |
| `hooks/` | Lógica con estado de React: cargar datos, reaccionar a cambios, navegar. | Sí | `useStarterDestination()` |
| `components/` | Piezas visuales de la feature. Reciben props y avisan con callbacks. | Sí | `PlanCard` |
| `pages/` | Pantallas completas: usan hooks y arman componentes. | Sí | `StarterPage` |

La capa `model/` es **TypeScript puro**: es el corazón del negocio y no depende de React ni del router, así que sus
reglas se prueban sin dibujar nada.

---

## 5. Patrón Contenedor / Presentacional con hooks propios

Las pantallas se dividen en dos tipos de componentes:

- **Contenedor** (las `pages/`): sabe **de dónde** salen los datos. Usa hooks, decide qué mostrar (cargando, error,
  datos) y pasa todo por props.
- **Presentacional** (`components/` y `shared/ui/`): sabe **cómo** se ve. Recibe props y avisa con callbacks
  (`onChange`, `onClose`…). No llama a la API ni al router.

La lógica con estado se extrae a **hooks propios** en `hooks/`. Ejemplo real (`auth`):

```tsx
// hooks/useStarterDestination.ts — la lógica: a dónde va quien entra
export function useStarterDestination() {
  const { ready, userId } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  // …lee el perfil, la agencia y los consentimientos y navega a /admin, /onboarding, /consentimiento o /dashboard
  return { error, travelerAccount, retry };
}

// pages/StarterPage.tsx — el contenedor: usa el hook y dibuja
export default function StarterPage() {
  const { error, travelerAccount, retry } = useStarterDestination();
  const signOut = useSignOut();
  if (travelerAccount) return <TravelerAccountNotice />;
  return error ? <…mensaje y botones…/> : <…«Preparando tu panel…»…/>;
}
```

Para cargar datos, los hooks siguen una forma común: `{ loading, error, data, reload }`.

```tsx
const { loading, error, data, reload } = useSales();
if (loading) return <PageSkeleton />;
if (error) return <ErrorAlert>{error}</ErrorAlert>;
return <SalesTable rows={data} />;
```

Beneficios: los componentes de presentación se prueban solo con props; la lógica se prueba en el hook o en la página; y
si mañana cambia la fuente de datos, la vista no se entera.

---

## 6. Estado global sin librerías: `createStore` + `useSyncExternalStore`

Hay pocos estados que viven fuera de una pantalla: la **sesión**, el **tema**, el **toast**, la **confirmación** en
curso y la señal **«la agencia cambió»**. No hace falta Redux ni Zustand para eso; basta un store mínimo
(`src/shared/lib/store.ts`, unas 40 líneas):

```ts
const toast = createStore({ message: '' });     // valor inicial
toast.get();                                    // leer (fuera de React: modelo, tests)
toast.set({ message: 'Plan guardado.' });       // cambiar (mezcla un objeto parcial)
toast.set((previous) => ({ ...previous }));     // o con una función
const { message } = useStore(toast);            // leer DESDE React: el componente se redibuja al cambiar
```

`useStore` usa `useSyncExternalStore`, el hook oficial de React para suscribirse a datos externos. El valor es
inmutable (cada `set` crea un objeto nuevo), así React detecta el cambio comparando referencias.

Cada módulo de estado expone sus funciones y suma un hook para los componentes:

| Módulo | Estado | Funciones | Hook |
| --- | --- | --- | --- |
| `features/auth/model/auth.ts` | `auth` `{ ready, userId, email }` | `signIn`, `signOut`, `currentProfile` | `useAuth()` |
| `shared/lib/theme.ts` | `theme` `{ preference, dark }` | `initTheme`, `chooseTheme`, `readPreference`, `THEME_STORAGE_KEY` | `useTheme()` |
| `shared/lib/rail.ts` | `rail` `{ open }` (riel lateral extendido, recordado en el dispositivo) | `initRail`, `setRailOpen`, `readRailOpen`, `RAIL_STORAGE_KEY` | `useRail()` |
| `shared/lib/toast.ts` | `toast` `{ message }` | `notify` | `useToast()` |
| `shared/lib/confirm.ts` | `pending` `{ question }` | `confirm` (promesa true/false), `answer` | `usePending()` |
| `features/agencies/model/agency-changes.ts` | `agencyChanges` `{ version }` | `notifyAgencyChange` | `useAgencyChanges()` |
| `features/reviews/model/review-changes.ts` | `reviewChanges` `{ version }` (recuenta las reseñas sin responder) | `notifyReviewChange` | `useReviewChanges()` |

Ejemplo de uso de la confirmación global desde cualquier pantalla:

```ts
if (await confirm({ title: '¿Eliminar la fecha?', confirmLabel: 'Eliminar', danger: true })) { … }
```

---

## 7. Rutas, guard de sesión y errores

### 7.1 Árbol de rutas (`src/app/router.tsx`)

```
RootLayout                         (tema, guard, spinner inicial, Toast, ConfirmDialog, RouteAnnouncer)
└── (errorElement: ErrorPage)      los errores y 404 se dibujan DENTRO del layout raíz
    ├── /                          HomePage → con sesión va a /starter
    ├── /login                     LoginPage (enlaza a /registro)
    ├── /registro                  SignUpPage (crea la cuenta de agencia; enlaza a /login)
    ├── /starter                   StarterPage (reparte por rol)
    ├── /consentimiento            AcceptDocumentsPage
    ├── /legal/:doc?               LegalPage (doc debe existir; si no, 404)
    ├── /admin                     AdminAgenciesPage
    ├── /admin/dispersiones        AdminPayoutsPage
    ├── FocusedLayout              misma guarda que el panel, sin el riel
    │   └── /onboarding            OnboardingPage
    ├── PanelLayout (Shell)        secciones de la agencia, con el riel lateral
    │   ├── /perfil                AgencyProfilePage
    │   ├── /resenas               ReviewsPage
    │   ├── /dashboard             OverviewPage
    │   ├── /planes                PlansPage
    │   ├── /planes/nuevo          PlanFormPage
    │   ├── /planes/editar/:id?    PlanFormPage planId={id}
    │   ├── /planes/:id            PlanInsightsPage planId={id}
    │   ├── /salidas/:id           DeparturePage planDateId={id}
    │   ├── /ventas                SalesPage
    │   ├── /estadisticas          StatisticsPage
    │   ├── /liquidaciones         SettlementsPage
    │   ├── /liquidaciones/:id     SettlementDetailPage id={id}
    │   └── /cuenta-dispersiones   PayoutAccountPage
    └── *                          404
```

Las páginas **no leen la URL**: reciben los parámetros como props. Un pequeño envoltorio de ruta los saca con
`useParams()`:

```tsx
export function EditPlanRoute() {
  const { id } = useParams();
  return <PlanFormPage key={id ?? ''} planId={id} />;   // key: otro plan = página nueva, sin estado arrastrado
}
```

Así una página se prueba dibujándola con sus props, sin router. `routes/tree.test` fija el árbol completo.

### 7.2 Guard de sesión

La regla vive en `features/auth/model/session.ts` (TypeScript puro, probado aparte):

- sin sesión, toda ruta que no sea `/login`, `/registro`, `/starter` o `/legal/…` → `/login`;
- con sesión, `/login` y `/registro` → `/starter`.

`RootLayout` la aplica en un efecto cada vez que cambia la sesión o la ruta. Mientras Supabase no confirma si hay
sesión (`auth.ready` falso) se muestra un spinner en vez de la página.

**Cuentas de viajero.** El panel es solo para agencias. El guard de sesión no mira el rol; lo hacen dos sitios: el
Starter (`useStarterDestination` marca `travelerAccount` y `StarterPage` dibuja `TravelerAccountNotice`) y `PanelLayout`
(`usePanelAccess` lee el perfil antes de dibujar el marco), para que una cuenta de viajero tampoco entre escribiendo
`#/onboarding` o `#/planes`. En ambos ve el aviso «Esta es una cuenta de viajero» y el botón de cerrar sesión. El
admin no pasa por este bloqueo. Si el perfil no se puede leer no se bloquea: la RLS de la base protege los datos.

### 7.3 Errores

- Una ruta que no existe, o `/legal/<documento-que-no-existe>`, produce un **404** (el router lanza `data(null, { status: 404 })`).
- Un error inesperado al cargar o dibujar produce un **500**.
- `ErrorPage` (contenedor) lee el error con `useRouteError()`, lo registra con `handleError` (solo si no es 404) y se lo
  pasa a `ErrorScreen` (presentacional), que muestra un título, un mensaje legible (los códigos de Supabase se traducen
  con `errorMessage`) y el camino de vuelta: «Ir al resumen» con sesión o «Iniciar sesión» sin ella.

### 7.4 Edge Functions

Casi todo es PostgREST y RPC. La única Edge Function que llama el panel es `salidas-cancelar` (cancelar una salida y
reintentar sus reembolsos: la llave de Wompi vive solo en el servidor), desde `features/plans/api/plans.api.ts →
cancelDeparture()`:

- `supabase.functions.invoke` no lee el cuerpo de una respuesta no-2xx: la deja en `error.context` (la `Response`).
  `functionError()` la convierte en un `Error` con el código de `{ error, mensaje }` para que `errorMessage` lo
  traduzca. Un 401 es siempre `NO_AUTENTICADO` («Tu sesión expiró…»): el gateway responde con su propio cuerpo. Sin
  código reconocible, `ERROR_INTERNO`.
- En las pruebas, `tests/fake-supabase.ts` trae `functions.invoke`: graba `[nombre, cuerpo]` en `recorded.invoke` y
  responde en orden lo que haya en `recorded.invokeResponses` (`functionOk`, `functionHttpError(estado, cuerpo)` con el
  `FunctionsHttpError` real de supabase-js, `functionNetworkError`).

---

## 8. Diseño visual

- `src/app.css` y `src/fonts.css` contienen los tokens (colores claro/oscuro, escala tipográfica de 7 pasos, radios)
  y las clases compartidas (`.btn`, `.field`, `.card`, `.chip`, `.ledger`, `.pill`…) dentro de `@layer components`.
  Los valores salen de `design/panel-redesign/_source/base.css` (claro en `:root`, oscuro en `.dark`); dos del claro se
  oscurecen para llegar al contraste: `edge` (`#8b8b85`, 3:1 sobre `canvas`) y `star` (`#a66300`, AA sobre `surface`).
- Nombres de los tokens: son de **rol**, no de color; cambia el valor, nunca el nombre. El oscuro es casi negro con el
  bloque `hero` en verde muy oscuro; la acción principal (`primary`) es negra en claro y casi blanca en oscuro, y el
  verde (`accent`, `ok`) es el único color de marca.

  | Grupo | Tokens |
  |---|---|
  | Fondos (`bg-*`, `border-*`) | `canvas` (página), `surface` (tarjeta), `surface-2` (cabeceras de tabla, avisos), `sunken` (pistas, píldoras neutras), `hover`, `line` (borde decorativo), `line-strong`, `edge` (contorno de controles, ≥ 3:1) |
  | Tinta (`text-*`) | `ink`, `ink-2`, `ink-3` (≥ 4,5:1), `ink-4` (solo decorativa) |
  | Acción principal | `primary`, `on-primary`, `primary-hover` |
  | Bloque oscuro | `hero` (barra superior, tarjeta de dinero), `hero-line`, `on-hero`, `on-hero-2` |
  | Acento verde | `accent`, `accent-soft`, `on-accent`, `accent-bright` (interruptor, selección, marcas) |
  | Estados | `ok`, `ok-soft`, `on-ok` (éxito: confirmado, pagado, llegó), `warn`, `warn-soft` («Modo de prueba», avisos), `bad`, `bad-soft`, `on-bad` (hoy, urgente, errores), `info`, `info-soft`, `star` (estrellas de reseñas) |
  | Gráficas y etiquetas | `bar`, `bar-hi`, `c1`…`c5`, `tint-{green,blue,amber,rose}` y `tint-*-ink`, `knob` (perilla del interruptor) |
  | Foco | `focus` (anillo sobre claro) |
  | Variables sin utilidad | `--focus-on-hero` (foco sobre el bloque oscuro), `--haze` (bruma), `--focus-ring` (el anillo que toca: `.hero` lo cambia), `--shadow-card`, `--shadow-pop`, `--strip-columns` |
  | Tipografía | `font-sans`: la fuente del sistema (Segoe UI Variable, SF Pro, Roboto…) para el texto; `font-display`: Barlow 500 y 600 (autoalojada) con Bahnschrift / DIN Alternate de respaldo, para títulos (`h1`–`h4`, `.section-title`) y cifras (`.figure`, con números de ancho fijo) |
  | Texto (`text-*`) | `note` 12, `detail` 13, `body` 14, `lead` 16, `section` 18, `page` 28, `figure-lg` 27 |
  | Radios (`rounded-*`) | `soft` 8, `block` 12 (avatares y avisos), `card` 16 (tarjetas), `sheet` 24 (diálogos), `field` 10 (campos y botones de ícono), `pill` (botones, chips y etiquetas) |
  | Breakpoint | `wide:` (86rem) |
  | Clases | `.appear`, `.breathe`, `.field`, `.field-label`, `.btn-primary`/`-secondary`/`-danger`/`-urgent`/`-text`/`-sm`, `.icon-button`, `.link`, `.section-title`, `.section-label`, `.figure` (cifras), `.ledger` + `.ledger-stack` (tabla compacta de `DataTable`), `.strip` (`MetricsStrip`), `.pill` + `.pill-{ok,warning,error,neutral,today}` (etiqueta con punto), `.skip-link`, `.card`, `.sandbox` (aviso «Modo de prueba»), `.hero` (el bloque oscuro: barra superior y tarjeta de dinero) |

  Ningún nombre choca con Tailwind 4: ni con una utilidad o un variant propios, ni con una
  paleta por defecto, ni con una clave por defecto de `--text-*`/`--radius-*`/`--breakpoint-*` (`sm`, `md`, `lg`, `xl`,
  `full`, `base`…): por eso los radios son `soft`, `block`, `card` y `sheet`. Las utilidades que fijan la
  misma propiedad se ordenan por nombre en el CSS generado, así que ningún elemento lleva a la vez dos de ellas
  (van en ramas excluyentes de un ternario).
- Ganchos del DOM en inglés: `id="main-content"` del `<main>` (el «Saltar al contenido» lo enfoca), atributos `data-*`
  (`data-primary` y `data-th` de `DataTable`, `data-dialog-backdrop`/`data-content`/`data-footer`/`data-close` de
  `Dialog`, `data-field` del formulario de plan, `data-day`/`data-week`/`data-level`/`data-edge` del calendario,
  `data-page`/`data-wrapper` de `page-spy`…) y `data-testid="policy-text"`.
- El tema se decide en un `<script>` dentro de `index.html` **antes** del primer dibujo, para que no haya destello
  blanco en modo oscuro. Después, `initTheme()` lo mantiene en vivo. Los valores guardados son `system` / `light` / `dark`; los viejos
  en español (`sistema` / `claro` / `oscuro`) se siguen leyendo y `initTheme()` los reescribe con el valor nuevo.
- Las pruebas `tokens.test` y `shared-styles.test` fijan el sistema de diseño: que los tokens existan en ambos
  temas, que el contraste llegue a AA y que ningún componente redeclare una clase compartida.

---

## 9. Pruebas

Cada archivo de código tiene su prueba en `tests/unit/`, con la misma estructura de carpetas que `src/`. Los patrones
que se usan:

| Necesidad | Patrón |
| --- | --- |
| Dibujar con props | `render(<Comp {...props} />)` |
| Contenido hijo de un componente | JSX directo: `<Comp><b>x</b></Comp>` |
| Esperar a que se redibuje | No hace falta tras un evento (Testing Library lo envuelve en `act`); para cambios fuera de un evento: `await act(async () => …)` |
| Sesión simulada | `vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ userId: 'u-1' }))` y `auth.set({...})` |
| Comprobar una navegación | `const { route } = renderWithRoute(<Page />, { route: '/login' })` + `expect(route()).toBe('/x')` |
| Cambiar de ruta | `await goTo('/ventas')` (lo devuelve `renderWithRoute`) |
| Supabase sin red | `vi.mock('@/shared/api/supabase', () => import('@tests/fake-supabase'))` |

Herramientas en `tests/`: `renderWithRoute`, `fakeAuth`, `pageSpy`/`propsOf`, `fake-supabase`, `fixtures`.

Dos reglas para las pruebas:

- Describen comportamiento: cada `it(…)` dice qué ve o qué hace la persona usuaria, y sus aserciones comprueban textos,
  foco, roles y `aria-*` reales.
- **Una prueba nunca se adapta para tapar una diferencia del componente**: si el texto o el foco no salen como deben,
  se corrige el componente (ver los puntos 12 y 13 de §10).

---

## 10. Convenciones

1. **`api/*.ts` y `model/*.ts` no dependen de React ni del router.** El estado global usa `createStore` + un hook
   `useX()` en el mismo módulo (`auth.ts`, `theme.ts`, `toast.ts`…); nunca un `useState` compartido por un contexto
   improvisado.
2. **Estado local y derivado**: `useState` para el estado de una pantalla; lo derivado se calcula directo en el cuerpo
   del componente (o con `useMemo` si es costoso). Un efecto que carga datos va en un hook propio de `hooks/` que
   devuelve `{ loading, error, data, reload }` y lo usa la página (contenedor). Los efectos asíncronos ignoran la
   respuesta si el efecto se repitió o el componente se desmontó (una bandera local que el `return` del efecto apaga).
3. **Navegación**:
   - Los enlaces son `<a href="#/planes">` (el router por hash los entiende). **No se usa `<Link>`.**
   - Navegar desde código: `useNavigate()` y rutas **sin** `#`: `navigate('/planes')`.
   - Ruta actual: `useLocation().pathname`.
   - Parámetros: SOLO en los envoltorios de `app/router.tsx` (`useParams()`); las páginas los reciben como props
     (`planId`, `id`, `doc`).
4. **Cerrar sesión**: `signOut()` no navega (el modelo no conoce el router). Desde la interfaz se usa
   `useSignOut()` (`features/auth/hooks/`), que cierra la sesión y lleva a `/login`. Además, el guard del layout
   raíz manda a `/login` a quien quede sin sesión en una ruta privada. (El hook hace falta porque `/starter` es una
   ruta pública: ahí el guard no redirige.)
5. **Contenido de un componente**: el contenido hijo es `children: ReactNode`; las zonas con nombre son props
   `ReactNode` (`action`, `footer`, `empty`, `context`, `beside`, `status`); cuando el componente decide qué dibujar
   por cada fila o ítem, la prop es una función (`cell: (row: T, c: Column) => ReactNode`).
6. **Clases y diseño**: `className` con las clases de Tailwind y las propias; las condicionales se arman en el string
   (`` `a ${cond ? 'b' : ''}` ``). Una prop que recibe clases se llama `className`. Los valores dinámicos van en
   `style={{ width: n }}` o `style={{ '--var': v }}`.
7. **Listas y llaves**: `lista.map((x) => <X key={x.id} />)`; una `key` también sirve para rehacer un componente
   cuando cambia lo que representa (`ConfirmDialog`, los envoltorios de ruta).
8. **Referencias, portales e identificadores**: un elemento del DOM se alcanza con `useRef` + `ref={el}`; lo que debe
   salir a `<body>` (`Dialog`, `Select`) usa `createPortal(…, document.body)`; el foco y el Tab atrapado del `Dialog`,
   un `useLayoutEffect`; los ids para `aria-*` y `label`, `useId()`; un oyente global (`window`), un `useEffect` que lo
   agrega y lo quita (`PanelFrame`, el marco del riel en `shared/ui/rail/`, con la tecla Escape del menú del celular).
9. **Eventos y callbacks**: `onClick`, `onChange`, `onBlur`; los campos son controlados (`value` + `onChange`). Las
   props de callback van en inglés y en camelCase (`onClose`, `onChange`…), como todo el código (ver `CLAUDE.md`).
10. **Valores que el hijo edita**: el hijo recibe el valor y su función de cambio con el nombre del setter de React
    (`query` + `setQuery`, tipo `Dispatch<SetStateAction<T>>`, así el padre pasa directamente su `setX` de
    `useState`). Para un objeto que los hijos editan (`d: PlanDraft`), el hijo llama `setD((d) => ({ ...d, title }))`.
11. **Nombres en inglés y comentarios en español** (regla de `CLAUDE.md`); los textos de la interfaz y las
    descripciones de los tests siguen en español.
12. **Espacios entre etiquetas: `{' '}`**. JSX **borra** el salto de línea entre dos etiquetas, así que el mismo marcado
    que en HTML da «Ventas pagadas $ 300.000» da en JSX «Ventas pagadas$ 300.000»:

    ```html
    <dt>Ventas pagadas</dt>
    <dd>$ 300.000</dd>
    ```

    En pantalla casi nunca se nota (entre bloques, o dentro de un `flex` o un `grid`, ese espacio no se dibuja), pero
    sí en lo que lee un lector de pantalla, en lo que se copia y pega, y en las pruebas (`text(container)`). Regla:
    **donde deba haber un espacio entre dos elementos con texto, se escribe `{' '}` en ese mismo lugar**:

    ```tsx
    <dt className="…">{label}</dt>{' '}
    <dd className="mt-1">…</dd>
    ```

    No hace falta junto a un ícono (no tiene texto). Está aplicado en `shared/ui` (`Metric`, `Notice`, `Field`,
    `Dialog`, `ConfirmDialog`, `Empty`, `PageHeader`, `Select`, `Card`, `Chips`) y en las features donde el
    texto lo necesita (`YourPlans`, `SettlementsPage`, `Shell`…).
13. **Enfocar después de dibujar: `useAfterRender`**. En React, `setX(…)` no dibuja en el momento: el cambio se
    ve cuando termina el evento. Si justo después se hace `ref.current.focus()`, el elemento todavía no existe (o es el
    viejo). Hay dos casos:
    - **El foco depende de un estado** («al abrir, el foco entra»): un `useEffect` que mira ese estado
      (`useEffect(() => { if (open) … }, [open])`). Así lo hacen `Select` y `PanelFrame` (el menú deslizable del
      celular), porque el menú se puede abrir de varias formas y siempre hay que enfocar.
    - **El foco lo pide una acción concreta** (guardar con errores, cambiar de mes, «Cargar más»): el hook compartido
      `shared/lib/useAfterRender.ts`.

    ```ts
    const afterRender = useAfterRender();
    function save() {
      setAttempted(true);                                  // marca los campos inválidos…
      afterRender(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    }                                                      // …y el foco va al primero, ya dibujado
    ```

    Por dentro guarda la función en un estado (eso provoca un dibujo) y un `useEffect` la ejecuta cuando React ya
    dibujó. La usan, entre otros, `ActivityCalendar`, `PeriodSelector`, `PeriodDepartures`, `DatesModal`,
    `usePlanForm`, `useAgencyRegistration`, `useAgencyDetailsEditor`, `useAcceptDocuments` y `useReviews`. La función
    debe leer el DOM por refs (no estado del componente), porque corre una sola vez con lo que vio al pedirse.

---

## 11. Flujo completo de un caso real: «entrar al panel»

1. La persona abre `https://…/#/`. `index.html` ya aplicó el tema guardado.
2. `main.tsx` crea el router por hash y dibuja `RootLayout`. Supabase aún no responde: se ve el spinner.
3. Supabase avisa que no hay sesión (`auth.set({ ready: true, userId: null })`). El guard ve `/` sin sesión → `/login`.
4. `LoginPage` envía correo y contraseña con `signIn()` (`model/auth.ts`). Al entrar navega a `/starter`. Una agencia
   nueva llega antes por `#/registro`: `SignUpPage` llama a `signUp()` (mismo módulo, con `rol: 'agencia'`) y, si la
   cuenta queda con sesión, también navega a `/starter` (sin sesión avisa que revise el correo; con el correo ya
   registrado ofrece iniciar sesión).
5. `StarterPage` usa `useStarterDestination()`: lee el perfil (`currentProfile`), la agencia (`agencies.api`) y los
   consentimientos (`legal.api`), y navega a `/onboarding` (agencia sin registro), a `/consentimiento` o a `/dashboard`. Una cuenta de viajero se queda
   en el aviso.
6. `/dashboard` está dentro de `PanelLayout`: se dibuja el `Shell` (el riel lateral con la navegación, el tema y la
   cuenta; en el celular, barra inferior y menú deslizable) y, dentro, `OverviewPage`.
7. Desde el pie del riel la persona elige «Oscuro» (`chooseTheme('dark')`: guarda la preferencia y pone la clase `dark`)
   o «Cerrar sesión» (`useSignOut`: `signOut()` y vuelta a `/login`).
