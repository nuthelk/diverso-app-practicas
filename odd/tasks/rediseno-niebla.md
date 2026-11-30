# Rediseño «Niebla» de la app del viajero (apps/viajero)

Rediseño visual y de movimiento de toda la app del viajero según los mockups «Final*», sin perder funcionalidad.
Rama `feat/viajero-rediseno` (worktree `.worktrees/migracion-expo`, sale de 8d34402). Una tarea = un commit revisable
(conventional commits en inglés, sin líneas de atribución). TDD estricto: cada tarea escribe primero los tests que lista.

Referencia de diseño (fuente de verdad; estilos inline = especificación exacta, el script de cada archivo = datos e
interacciones):
`odd/diseno/niebla/Final*.dc.html`
(FinalLogin, FinalRegistro, FinalDatos, FinalConsentimiento, FinalExplorar, FinalPlan, FinalFiltros, FinalCheckout,
FinalPago, FinalConfirmacion, FinalResena, FinalReservas, FinalReservaDetalle, FinalAgencias, FinalAgencia,
FinalPlanesAgencia, FinalPerfil, FinalComparar, FinalTabBar). `Escena.dc.html` es solo un marcador de foto: la app usa
las fotos reales de cada plan. Los textos en español de los mockups son el texto de la interfaz. Ver
`odd/diseno/niebla/README.md` (copiados al repo desde la carpeta temporal del canvas, OK-5).

## Specs

- S1 Pedido: rediseño completo de la UI con el sistema «Niebla» (tokens, tipografía Manrope, barra de pestañas
  flotante, hojas inferiores, movimiento) en claro y oscuro, conservando MVVM + repositorios + DI por Context.
- S2 Tokens «Niebla» (claro = mockup; oscuro = derivado, ver tabla). Fuente Manrope 400–800.

  | Token (`theme.palette.*`) | Claro | Oscuro | Uso |
  |---|---|---|---|
  | `background` | #F2F5F2 | #0E1613 | fondo de pantalla, relleno de campos en tarjetas blancas |
  | `surface` | #FFFFFF | #16211C | tarjetas, barras inferiores, hojas |
  | `tonal` | #E3EAE5 | #22312A | botón ícono redondo, pista del segmentado, tarjeta de política |
  | `border` | #DDE5DF | #273630 | borde 1 px de tarjetas |
  | `borderStrong` | #D5E0D9 | #2F4038 | borde de buscador, chips, pasos −/+ |
  | `outline` | #B9C9BF | #4A5E55 | botón contorneado («Limpiar», «Mantener», «Ver plan») |
  | `divider` | #E8EEEA | #22302A | separadores internos |
  | `ink` | #10261D | #E7EFEA | texto principal, chip activo (fondo) |
  | `inkSecondary` | #2C4037 | #CBD8D1 | texto sobre `tonal` |
  | `body` | #3E5048 | #B9C8C0 | párrafos |
  | `muted` | #4F5F57 | #9DAFA6 | metadatos, etiquetas de campo, ícono inactivo |
  | `brand` / `onBrand` | #0E6E4F / #FFFFFF | #5CC79E / #05261B | CTA, acentos, enlaces |
  | `brandPressed` | #0A5039 | #47B088 | CTA presionado |
  | `mint` / `onMint` | #CFEBDD / #0A4A37 | #1E4536 / #BDE9D3 | píldora activa, estado «Confirmada», íconos de confianza |
  | `selectedTint` | #EEF7F2 | #18332A | opción elegida (fecha, columna «Mejor precio») |
  | `warning` / `onWarning` | #FDEBC8 / #7A4A00 | #3D2F10 / #F3D08A | «Últimos N cupos» |
  | `danger` / `dangerBorder` | #B3261E / #F1C9C4 | #FFB4AB / #6B2A24 | «Cancelar», «Cerrar sesión» |
  | `dangerContainer` / `onDangerContainer` | #FBE3E0 / #8C1D18 | #4A1D19 / #FFDAD5 | estado «Cancelada» |
  | `inverse` / `onInverse` / `onInverseMuted` | #10261D / #FFFFFF / #B7CFC3 | #E7EFEA / #10261D / #3E5048 | snackbar, tarjeta del código |
  | `handle`, `starOff` | #CBD5CF | #3A4B43 | asa de la hoja, estrella apagada |
  | `checkboxBorder` | #8A9A92 | #6F827A | casilla sin marcar |
  | `scrim` | rgba(16,38,29,.45) | rgba(0,0,0,.60) | velo de hojas |
  | `photoBadge` | rgba(16,38,29,.72) | igual | insignias sobre foto («Verificada RNT», código) |
  | `glassButton` | rgba(255,255,255,.94) | rgba(22,33,28,.92) | botones sobre foto (volver, comparar) |

  Radios: 28 tarjetas/hojas/CTA 56 px · 26 tarjetas de lista · 24 barras inferiores (solo esquinas de arriba), tarjeta
  compacta · 22 tarjetas internas y fotos de carril · 20 fotos dentro de tarjeta · 18 campos · 16 snackbar · 14
  insignias · 12 chips de «Incluye» · 7 casilla · píldoras = alto/2.
  Sombras (`boxShadow` de RN, solo en flotantes): `floating` = `0 1px 2px rgba(16,38,29,.06), 0 8px 24px
  rgba(16,38,29,.09), 0 24px 48px rgba(16,38,29,.09)`; `tabBar` = `…06, 0 8px 24px …12, 0 20px 40px …10`; `thumb`
  (segmentado) = `0 1px 2px …08, 0 4px 10px …08`; `menu` = `0 1px 2px …08, 0 12px 32px …16`; `barUp` = `0 -8px 24px
  …06`. En oscuro: `0 1px 2px rgba(0,0,0,.4), 0 8px 24px rgba(0,0,0,.35)` + el borde.
  Tipografía (px, peso, interlínea, tracking): 30/800/36/−2 % «Crea tu cuenta» · 28/800/36/−2 % título de pestaña ·
  26/800/31 título del plan · 24/800/30 · 22/800 título de hoja · 19/800/24/−1 % título de sección y de barra ·
  17/800 subtítulo de ficha · 16/800/21 título de tarjeta · 15/500/23 párrafo · 15/700 etiqueta · 13/600 meta ·
  12/600–800 caption · 10–11/800 caja de fecha. Tracking en RN = em × tamaño.
  Movimiento: curva enfática `cubic-bezier(.2,0,0,1)`; resortes CSS con rebase: segmentado `(.3,1.25,.5,1)` 420 ms,
  hojas `(.3,1.2,.5,1)` 520 ms, «Elige la fecha» `(.3,1.12,.5,1)` 460 ms, pop del check y estrellas `(.3,1.6,.5,1)`
  620/260 ms, abanico del login `(.3,1.3,.5,1)`; entradas escalonadas opacidad + translateY 12–18 px, 420–760 ms,
  50–60 ms por ítem (máx. 5); presión: carriles .97, listas .985, chips .96, CTA .98; snackbar 3,2–3,8 s.
  Reduce motion: duraciones ~0, sin demoras, transformaciones → fundido.
- S3 Pestañas: barra flotante (píldora blanca 64 px, inset 16, radio 32, sombra `tabBar`); la activa es una píldora
  menta con ícono + etiqueta 14/800, las demás solo ícono (21 px, trazo 2). Orden Explorar · Agencias · Reservas · Perfil.
- S4 Movimiento a reproducir: abanico de fotos del login que se reúne al entrar; carriles horizontales con snap;
  tarjeta de plan → ficha como *container transform* desde CUALQUIER tarjeta y posición de scroll, y vuelta inversa;
  entradas escalonadas; segmentados con thumb deslizante; hojas con resorte («Elige la fecha», cancelar reserva,
  editar perfil, filtros); pop del check de confirmación; calificación con estrellas; reduce motion respetado.
- S5 Datos nuevos del perfil: foto, fecha de nacimiento, tipo de documento (CC, CE, TI, Pasaporte, PPT) y número.
  Hoy `profiles` = `id, rol, nombre, telefono, created_at`. Nombres de BD en español snake_case (contrato externo).

## Inventario (mockup → código actual → qué cambia)

| Mockup | Ruta | Vista / ViewModel | Componentes de hoy | Cambio |
|---|---|---|---|---|
| FinalTabBar | `(tabs)/_layout` | `AppShell` | `BottomBar` | `FloatingTabBar` nuevo (T4) |
| FinalLogin | `/login` | `LoginView` / `useLoginViewModel` | `LoginForm`, `BrandPanel`, `WelcomeHummingbird` | `LoginPhotoFan` nuevo; el modo «crear cuenta» sale a `/registro`; el guard espera la animación (T16) |
| FinalRegistro | **`/registro` (nueva)** | `SignUpView` / `useSignUpViewModel` (nuevos, salen del modo registro de `useLoginViewModel`) | `ConsentCheckboxes` | T17 |
| FinalDatos | **`/registro/datos` (nueva)** | `TravelerDetailsView` / `useTravelerDetailsViewModel` (nuevos) | — | `ProfileRepository` nuevo (T17, T19) |
| FinalConsentimiento | `/consentimiento` | `ConsentView` / `consent-view-model` | `ConsentCheckboxes` | restilo (T16) |
| FinalExplorar | `/` | `CatalogView` / `useCatalogViewModel` | `PlanCard`, `Grid`, `CategoryChip`, `CompareTray`, `FiltersButton`, `ResultsSkeleton` | secciones + carriles + modo resultados; `Grid` sale (T6, T7) |
| FinalFiltros | hoja en `/` y en las listas | `FiltersSheet` | `DatePicker`, `PriceSlider` | sobre `BottomSheet`, destino con buscador (T7) |
| FinalPlanesAgencia | **`/agencia/[id]/planes` y `/planes/[seccion]` (nuevas)** | `PlanListView` / `usePlanListViewModel` (nuevos) | — | lista genérica con búsqueda, chips, filtros y orden (T8) |
| FinalPlan | `/plan/[id]` | `PlanDetailView` / `usePlanDetailViewModel` | `PlanGallery`, `PlanDetailParts`, `PlanAgencyCard`, `BookingBar`, `ReviewItem`, `CollapsibleHeader` | hoja sobre foto, `DateSheet` nuevo (T9), presentación `transparentModal` + transform (T10); `CollapsibleHeader` sale |
| FinalComparar | `/comparar` | `ComparatorView` / `useComparatorViewModel` | `PlanComparator`, `ComparisonTable` | personas, fila «Total para N», «Mejor precio» (T11) |
| FinalCheckout | `/checkout/[planId]/[fechaId]`, `/checkout` | `CheckoutWithPlanView`, `CheckoutView` / `useCheckoutViewModel`, `useCheckoutPlanViewModel` | `PlanSummary`, `TravelersPicker`, `WompiPaymentCard`, `PaymentSummary`, `PayBar`, `PendingBookingNotice` | restilo (T12) |
| FinalPago | `/pago/resultado` | `PaymentResultView` / `usePaymentResultViewModel` | `PaymentErrorNotice` | pasos + spinner (T12) |
| FinalConfirmacion | `/reserva/[bookingId]`, `/exito` | `BookingConfirmationView`, `BookingSuccessView` / `useBookingConfirmationViewModel` | `BookingCode`, `ConfirmedItinerary`, `Appear` | pop del check (T12) |
| FinalReservas | `/reservas` | `BookingsView` / `useBookingsViewModel` | `BookingTabs`, `BookingCard`, `Badges`, `BookingPhoto`, `BookingsSkeleton` | segmentado + tarjeta nueva (T13) |
| FinalReservaDetalle | `/reservas/[bookingId]` | `BookingDetailView` / `useBookingDetailViewModel`, `useBookingActionsViewModel` | `BookingHeader`, `BookingDetail`, `InfoRow`, `CancellationDialog` | `CancelBookingSheet` reemplaza al diálogo (T13, T14) |
| FinalResena | `/resena/[bookingId]` | `ReviewView` / `useReviewViewModel` | `ReviewForm`, `Rating` | estrellas con resorte (T14) |
| FinalAgencias | `/agencias` | `AgenciesView` / `useAgenciesViewModel` | `AgencyCard` | segmentado + tarjeta con portada (T15) |
| FinalAgencia | `/agencia/[id]` | `AgencyView` / `useAgencyViewModel` | `AgencyContent`, `AgencyAvatar` | carril + «Ver todos» (T15) |
| FinalPerfil | `/perfil` | `ProfileView` / `useProfileViewModel` | `InfoCard`, `AppearancePicker` | avatar + `EditProfileSheet` (T18) |
| (sin mockup) | `/legal/[doc]`, `+not-found`, `/resena`, avisos de checkout | `LegalView`, `NotFoundView`… | — | solo tokens y `ScreenHeader` (en la tarea de su flujo) |

Componentes compartidos nuevos (`src/ui/components/`): `Card`, `Button` (primary · outline · tonal · dangerOutline ·
text), `IconButton` (tonal 44 · glass 48), `Field` (relleno 58–60 con etiqueta y anillo de foco), `Checkbox`, `Chip`,
`StatusPill`, `Stepper`, `ScreenHeader`, `BottomActionBar`, `Snackbar` (restilo de `features/shared/snackbar`),
`PressableScale`, `Appear`/`Stagger` (se mueve desde `features/checkout`), `SegmentedControl`, `BottomSheet`, `Rail`;
de plan: `PlanRailCard` (220×260), `PlanWideCard` (296, foto 278×156), `PlanCompactCard` (296×104), `PlanListCard`
(ancho completo, foto 168 + próxima salida), `CategoryTile` (140×100 con degradado), `CompareToggle`.

Necesidades de datos:
- Perfil: `created_at` («Viajero desde noviembre de 2026») ya existe, falta en `Profile`; foto, nacimiento y documento
  son columnas nuevas (D-f, T19).
- Agencia: el RNT («Registro Nacional de Turismo 71932») no viene en `agencias_publicas`; se toma de
  `plans[0].agency.rntNumber` (la agencia solo aparece si tiene planes publicados, así que siempre hay uno). Sin backend.
- Secciones de Explorar: todo sale de `catalog.search({})` (D-e). Comparador: personas y total, en cliente.
- Reservas y confirmación: método y referencia de pago, reembolso e itinerario ya vienen en `Booking`.
- Fotos del login: el login no tiene sesión y `plans_select_published` es solo `to authenticated`: no se pueden pedir
  fotos del catálogo. Van 3 fotos locales en `assets/login/` (OK-4).

## Decisiones (investigadas; versiones verificadas en `node_modules` y en las fuentes)

- D-a **Tarjeta → ficha: overlay medido, no Shared Element Transitions.** La ficha `plan/[id]` se presenta como
  `presentation: 'transparentModal'`, `animation: 'none'`, `gestureEnabled: false`. Al tocar la tarjeta se mide la foto
  con `measureInWindow` (hilo JS, sin saltos a worklet) y el rectángulo se guarda en un almacén en memoria por `planId`
  (mismo patrón que `features/bookings/between-screens.ts`). La ficha monta a pantalla completa y Reanimated anima
  480 ms `cubic-bezier(.2,0,0,1)`: un contenedor con `overflow: hidden` va del rectángulo de la tarjeta (radio 20) a la
  ventana (radio 0) y el contenido escala/traslada como el mockup (`s = max(w/W, h/340)`, centro de la foto sobre el
  de la tarjeta); un velo color `background` 0 → .65 «apaga» la lista de abajo (equivale a su opacidad .35); la hoja,
  la barra y los botones entran después (200/280/300 ms). La vuelta: `usePreventRemove` (exportado por expo-router 58)
  intercepta atrás, botón y back de Android, corre la animación inversa y recién entonces despacha la acción. Sin
  origen (deep link, recarga web, comparador) entra con fundido + subida de 24 px. Reduce motion: fundido de 150 ms.
  - Por qué no `sharedTransitionTag`: en Reanimated 4.7.1 sigue «experimental, no recomendado para producción»
    (docs 4.7, release 4.7.0 del 2026-09-18), está apagado por la bandera estática `ENABLE_SHARED_ELEMENT_TRANSITIONS:
    false` (`react-native-reanimated/src/featureFlags/staticFlags.json`; con la bandera apagada el tag se ignora sin
    aviso) y prenderla exige rebuild nativo; necesita `SharedTransitionBoundary` por pantalla vía `screenLayout`, que
    nuestro Stack raíz ya usa para el guard y que no debe envolver navegadores (la raíz contiene `(tabs)`); no soporta
    pestañas y `transparentModal` falla en iOS. 4.8.0 (2026-11-19) lo arregla y lo prende por defecto, pero pide
    worklets 0.14 y SDK 58 fija 4.7.1 / 0.13.0 (`npm view react-native-reanimated@4.8.0 peerDependencies`,
    `node_modules/expo/bundledNativeModules.json`). Se revisa al pasar a SDK 59.
  - Por qué no un overlay dentro de Explorar (como el mockup): a la ficha se llega desde 7 lugares (carriles,
    resultados, listas, agencia, comparador, reservas, deep link); duplicaría URL, atrás, guard y la barra de pestañas.
  - Costo: animar `top/left/width/height` del recorte hace layout por cuadro (si en Android gama baja se nota, se
    pasa a recorte solo con `transform` + `borderRadius`); y el empuje de checkout sobre un `transparentModal` en iOS
    se valida primero (spike de T10, R1).
  - Fuentes: docs.swmansion.com/react-native-reanimated/docs/shared-element-transitions/{overview,screens-and-boundaries,limitations};
    `react-native-screens/src/types.tsx:585` (transparentModal deja montada la pantalla anterior, Android e iOS);
    `expo-router/build/exports.d.ts:33` (`usePreventRemove`); Reanimated `measure` funciona en Fabric
    (`src/platformFunctions/measure.native.ts`) pero no hace falta.
- D-b **Pestañas: `Tabs` de `expo-router/tabs` (= `expo-router/js-tabs`) con `tabBar` propio flotante.** El
  `Tabs` de `'expo-router'` está `@deprecated` (`build/exports.d.ts:53`); el import actual (`expo-router/tabs`) es el
  correcto. La barra se posiciona `absolute` (left/right 16, bottom `max(16, insets.bottom)`); como en
  `BottomTabView.js:196-299` las escenas son `absoluteFill` y la barra es hermana, una barra absoluta no ocupa lugar y
  el contenido pasa por debajo. La barra informa su alto con `BottomTabBarHeightCallbackContext` en `onLayout` (como
  `BottomTabBar.js:211`) y las pantallas usan `useTabBarClearance()` = `useBottomTabBarHeight()` + offset inferior +
  32 de aire (≈112 del mockup). Ojo: las props son `{state, descriptors, emitter, navigateToTab, insets}` del fork de
  expo-router, no las de React Navigation. Descartadas: `NativeTabs` (`expo-router/native-tabs`: barra del sistema, no
  admite la píldora ni se puede medir) y `expo-router/ui` (headless, «experimental» en docs.expo.dev/router/advanced/custom-tabs).
- D-c **Hojas inferiores: componente propio `BottomSheet`, sin librería.** RN `Modal` (`transparent`,
  `statusBarTranslucent`, `navigationBarTranslucent`; `onRequestClose` = back de Android) + Reanimated (entrada con la
  curva del mockup, velo en fundido) + arrastre para cerrar con la API de hooks de RNGH 3.3 (`usePanGesture`; el
  builder `Gesture.*` está `@deprecated`, `handlers/gestures/gestureObjects.ts:19-60`), con su propio
  `GestureHandlerRootView` dentro del Modal; al soltar, `withSpring` con la velocidad del gesto. Rol `dialog`,
  `accessibilityViewIsModal`, foco al título. Descartadas: `@gorhom/bottom-sheet` 5.2.14 (peers RNGH ≥2.16.1 y
  reanimated ≥4 sobre el papel, sin declaración para RNGH 3 ni worklets; bugs abiertos en este stack exacto: #2781 el
  back de Android cierra la pantalla y no la hoja, #2793) y `presentation: 'formSheet'` (una ruta por hoja, resorte
  del sistema sin el velo ni la curva del mockup, y «Elige la fecha» devuelve un valor a la pantalla). Cero
  dependencias nuevas.
- D-d **Fuentes: `@expo-google-fonts/manrope@^0.4.3`** (última; exporta 200–800, sin 900 ni itálicas) cargada con
  `useFonts` en `useDiversoFonts` (solo JS, sin rebuild), en TODAS las plataformas (hoy iOS usa SF). Cada peso es su
  propia familia (`Manrope_800ExtraBold`): Android no elige archivo por `fontWeight` salvo que se embeban con el plugin
  de expo-font (`android.fonts[].fontDefinitions`), que pide rebuild y queda como mejora opcional. Íconos: `Feather` de
  `@expo/vector-icons` (ya instalado; trazo 2 redondeado como el mockup: compass, file-text, user, sliders, search,
  map-pin, clock, calendar, shield, copy, camera, log-out…) + `MaterialCommunityIcons` para `storefront-outline` y la
  estrella llena. Sin `react-native-svg`: el «tick» del check se dibuja con un recorte que crece y el arco del pago es
  un borde que rota. Degradados y sombras con `backgroundImage: 'linear-gradient(…)'` y `boxShadow` de RN 0.88
  (`Libraries/StyleSheet/StyleSheetTypes.js:891-895`): sin `expo-linear-gradient`.
- D-e **Secciones de Explorar: en cliente**, con una función pura `buildCatalogSections(plans, now)` sobre lo que ya
  trae `catalog.search({})` (60 planes por calificación con `rating_promedio`, `reviews_count`, `duracion_horas`,
  `incluye_hospedaje` y `plan_dates` desde hoy con `cupo_disponible`). Solo cuentan las salidas reservables
  (`plan.availableDatesAt(now)`: con cupos y aún no salió, hora de Bogotá). Una sección vacía no se pinta. Máx. 10 por
  carril; «Ver todos» abre `/planes/[seccion]` con todas.

  | Sección | Regla | Orden | Tarjeta |
  |---|---|---|---|
  | «Para este fin de semana» | tiene salida el sábado o domingo de esta semana (lun–vie: los próximos; sáb: hoy y mañana; dom: hoy) | primera salida del finde ↑, calificación ↓ | `PlanRailCard`, insignia «N cupos» de esa salida |
  | «Lo más reservado» | con reseñas (proxy, ver OK-6) | `reviewsCount` ↓, calificación ↓ | `PlanWideCard` + «Verificada RNT» + comparar |
  | «En pocas horas» | `durationHours <= 6 && !includesLodging` | calificación ↓, horas ↑ | `PlanCompactCard` |
  | «Explora por categoría» | categorías con al menos un plan; foto = la del mejor calificado de esa categoría | orden de `ExperienceCategory` | `CategoryTile`: toca = elige el chip |
  | «Mejor calificados» | `reviewsCount >= 3 && averageRating >= 4.8` | calificación ↓, reseñas ↓ | `PlanWideCard` + insignia de puntaje + comparar |

  Subtítulos calculados: finde «Salen el domingo 29 de noviembre» si todas salen el mismo día, si no «Salen el sábado
  28 y el domingo 29 de noviembre» (con cambio de mes, los dos meses); mejor calificados «5 estrellas en reseñas
  verificadas» solo si todos redondean a 5.0, si no «4.8 estrellas o más en reseñas verificadas». Con texto, chip de
  categoría o filtros activos Explorar pasa a «modo resultados» (`PlanListCard` + cantidad + orden). No hace falta RPC
  ni vista. «Lo más reservado» con reservas reales sí la necesita: las reservas ajenas están ocultas por RLS, haría
  falta una función `security definer` que solo devuelva conteos (OK-6).
- D-f **Backend: migración `0019_datos_viajero.sql` + bucket privado `profile-photos`.** Tipo
  `public.document_type as enum ('cc', 'ce', 'ti', 'pasaporte', 'ppt')` (tipos en inglés y valores en español, como
  `payment_status`); en `profiles`: `fecha_nacimiento date`, `tipo_documento public.document_type`, `numero_documento
  text`, `foto_path text`; checks `profiles_documento_completo` (tipo y número van juntos),
  `profiles_numero_documento_formato` (`^[A-Z0-9]{4,20}$`, se guarda sin puntos y en mayúsculas) y fecha ≥ 1900-01-01;
  trigger `guard_profile_datos` (fecha de nacimiento no futura en hora de Bogotá; `foto_path` null o un objeto que
  existe en `profile-photos/<id>/…` con extensión de imagen; mismo patrón que `guard_agency_logo_url` de 0010). Bucket
  `profile-photos` (sigue a `plan-photos`/`agency-logos`) **privado**, 5 MB, png/jpeg/webp; políticas `select/insert/
  update/delete` `to authenticated` con `(storage.foldername(name))[1] = auth.uid()::text` y extensión de imagen: cada
  quien lee y escribe solo su carpeta. Privado porque la foto es dato personal (Ley 1581) y nadie más la necesita hoy;
  costo: URL firmada (`createSignedUrl`, 1 h) y `expo-image` con `cacheKey = foto_path` para no re-descargar. Cada
  subida usa un nombre nuevo (`<uid>/<timestamp>.jpg`) y borra la anterior al guardar (cambió en L27: una sola foto
  `<uid>/avatar` que se pisa, y la clave de caché es ruta + versión del objeto). La política `profiles_update_own`
  existente ya permite editar las columnas nuevas; `profiles_select_own` deja el documento visible solo al titular y al
  admin. Los datos del paso 2 se escriben con `update` de `profiles` después del `signUp`, **no** en los metadatos del
  `signUp`: `user_metadata` viaja dentro del JWT y el número de documento iría en cada token.
  Foto: **`expo-image-picker@~58.0.10`** (la de SDK 58 en `bundledNativeModules.json`; `latest` en npm). Módulo nativo:
  pide rebuild del dev build de Android (y de iOS). Plugin con `photosPermission` y `cameraPermission` en español
  («Desde la cámara o tu galería»). API: `launchImageLibraryAsync` / `launchCameraAsync` con `mediaTypes: ['images']`
  (`MediaTypeOptions` está deprecado), `allowsEditing: true`, `aspect: [1, 1]` (solo Android; iOS recorta cuadrado),
  `quality: 0.5`. Subida: `await new File(asset.uri).arrayBuffer()` de **`expo-file-system`** (API nueva `File`; la vieja
  lanza salvo desde `expo-file-system/legacy`) → `storage.from('profile-photos').upload(path, buf, { contentType })`.
  `expo-file-system ~58.0.15` ya está en `node_modules` y enlazado, pero no es dependencia directa: se declara (OK-2).
  Fuente: docs.expo.dev/versions/latest/sdk/imagepicker/.
- D-g **Curvas exactas**: las animaciones de tiempo usan `withTiming` + `Easing.bezier` con los mismos puntos del CSS
  (incluido el rebase, y > 1); `withSpring` solo al soltar un gesto (necesita velocidad). Con React Compiler, los
  shared values se leen y escriben con `.get()` / `.set()`.
- D-h **Reduce motion reactivo**: `useReduceMotion()` propio sobre `AccessibilityInfo` (+ listener), porque
  `useReducedMotion()` de Reanimated lee el valor al arrancar y no reacciona; los builders de layout animations quedan
  con `ReduceMotion.System` (default, `BaseAnimationBuilder.ts:14,95`).
- D-i **Fecha de nacimiento: campo con máscara `DD/MM/AAAA`** y teclado numérico + `parseBirthDate` puro; sin
  `@react-native-community/datetimepicker` (otra dependencia nativa) ni el calendario por meses (inservible para
  décadas).
- D-j **Registro en dos rutas**: `/registro` crea la cuenta (igual que hoy: `signUpTraveler` + consentimiento por el
  trigger) y `/registro/datos` completa el perfil. Si alguien abandona en el paso 2, la cuenta existe sin datos:
  Perfil muestra «Completa tus datos» que lleva a la misma ruta, y el checkout la exige antes de pagar (OK-8, T17).
  Alternativa descartada: crear la cuenta al final con
  todo en los metadatos (ver D-f: el documento iría en el JWT).
- D-k **Migración del tema por capas**: T1 agrega `theme.palette` (Niebla claro/oscuro) y deriva temporalmente el
  `colorScheme` Material de hoy desde ella, así las pantallas aún no migradas compilan y se ven coherentes; T20 borra
  la capa vieja.
- D-l **Guard con pausa para las animaciones de acceso**: `sessionRedirect` recibe `holdAuthScreen`; mientras es true
  no saca a nadie de `/login` ni `/registro`. El login lo prende antes de `signIn` y lo apaga al terminar la reunión
  del abanico (o al fallar, o a los 2 s como tope, o al instante con reduce motion). Con sesión, `/registro` →
  `/registro/datos`. Sigue siendo función pura y testeable.

## Tasks

- T1 [x] Tokens Niebla claro/oscuro, Manrope, íconos Feather, base de movimiento, Jest con Reanimated/RNGH y `GestureHandlerRootView` — S2, D-d, D-g, D-h, D-k — worker — commit: e38032a, 90b8880, e1453c2, 67feb0c, 1ef3803, 3ef73cf (ver L4)
- T2 [x] Primitivas compartidas (Card, Button, IconButton, Field, Checkbox, Chip, StatusPill, Stepper, ScreenHeader, BottomActionBar, Snackbar) — S2 — worker — commit: d1f5611, 1a7bef2, 80bcd58, 4553351, 68e70c3, 62ce097 (ver L5)
- T3 [x] Componentes con movimiento (PressableScale, Appear/Stagger, SegmentedControl, BottomSheet, Rail) — S4, D-c — worker — commit: 669f415, ccf630d, bfe1a70, 6f95d46, 391adf7 (ver L6)
- T4 [x] Barra de pestañas flotante + `useTabBarClearance` — S3, D-b — worker — commit: fa2d30a, 8781735, 888e104 (ver L7)
- T5 [x] Tarjetas de plan y de categoría + `CompareToggle` + `openPlan()` sin animación — S2 — worker — commit: bd3ae33, 15f838b, 27474ad, d6446b7 (ver L8)
- T6 [x] Reglas puras de las secciones de Explorar — D-e — worker — commit: cdf1d25 (ver L9)
- T7 [x] Explorar (secciones, chips, búsqueda, modo resultados, bandeja de comparar) + hoja de Filtros — S4, D-e — worker — commit: 1d225f0, 502ee17, 9b0d9af (ver L10)
- T8 [x] Lista de planes genérica: `/planes/[seccion]` y `/agencia/[id]/planes` — D-e — worker — commit: e25a3e0, 3ce2182, 2565502, 04edb86, 72aec9e (ver L11)
- T9 [x] Ficha del plan + hoja «Elige la fecha» + barra de reserva — S4 — worker — commit: c86b92c, 48bdc92, 3b56282, fa9fb2b, 5d4ffc5, 2079457, e8a77ac, 708a250, a10277f, 6c96d66, 2a3f614, 9f5ba44 (ver L12)
- T10 [x] Container transform tarjeta → ficha (spike en Android; iOS con el plan B, pendiente de validar en iOS real) — S4, D-a — worker — commit: 1c5d70f, 169c0a7, 8cc7524, c91f4cc, 48bc8f0 (ver L13)
- T11 [x] Comparador (personas, total, «Mejor precio») + comparar desde las listas de T8 — S2 — worker — commit: 01a0262, b516874, 8c86064, a81474f, b85ac18 (ver L14)
- T12 [x] Checkout, resultado del pago y confirmación (pop del check); `pay()` como único punto de entrada (OK-8) — S4 — worker — commit: 8359ea3, 9c1263d, 803da78, 1704fb3, eda8fab, 551d368, 5f68319, 5199b13 (ver L15; el pago de prueba de punta a punta queda para el orquestador)
- T13 [x] Mis reservas (segmentado, tarjeta nueva) + `CancelBookingSheet` — S4 — worker — commit: 42f5284, 5fc39a8, fdd5882, 0742b0c, b3e9ab6 (ver L16)
- T14 [x] Detalle de reserva + reseña con estrellas — S4 — worker — commit: 915c38f, d1c76cf, 2908381 (ver L17)
- T15 [x] Agencias + página de agencia (carril y «Ver todos») — S4 — worker — commit: f9db15a, e71a3e0, 66e0772, 1074e9b (ver L18)
- T16 [x] Login con abanico + pausa del guard + consentimiento — S4, D-l — worker — commit: 022bf7e, 22cc8f5, 30659c7, 1d37654, ef451d3, e2ec382, 155e743, 6f779db (ver L19)
- T17 [x] Registro `/registro` + «Completa tus datos» `/registro/datos` (se puede saltar; obligatoria para pagar, OK-8) — S5, D-i, D-j — worker — commit: cb61a1d, 5828e05, 2423dd5, 271d511, 58bd4b7, 1624888, 15c5b4c, 76529e9, 7ca3b65, ba7b3b2 (ver L20; `profiles` va sobre un adaptador provisional de solo lectura hasta T19)
- T18 [x] Perfil + hoja «Editar perfil» + foto — S5, D-f — worker — commit: 6e51517, ed4b3b8, 83325e3, 32484d8, 7ddfc66, 3340317, 72d4ea2, 3a7356e, f160ee3 (ver L21; OK-2 instalado; el rebuild del dev build de Android (OK-3) queda para el orquestador; guardar y la foto, de punta a punta tras T19)
- T19 [x] Backend: migración 0019, bucket `profile-photos`, pruebas SQL, `ProfileApi` real, política de privacidad + `LEGAL_VERSION` nueva (OK-9), aplicado en local — S5, D-f — worker — commit: 677f0b5, 78b5696, 95ca677, 3eb27c0, d286e36, 8a41302 (ver L22; el push a la nube (OK-1) y el despliegue del panel con `v3-2026-11` quedan para el orquestador: «Para el push a la nube» de L22)
- T20 [x] Limpieza: capa Material vieja, componentes muertos, Roboto — D-k — worker — commit: e11d8fd, 924ce40, 08d68b6, 047ba31, ec67aca, 7622504, 2ba4c40, 091686c, 3acfad6, da6a230, 77231a3, eaae248, 8cf46a5, 1c09061, 67a2ded, 64d9eb9, ee0fa0c, 6d08c52 (ver L23; horas en Bogotá, atrás de Android en frío y el aviso de la foto incluidos; sin rebuild: Roboto no estaba en `app.json`)
- T21 [x] Verificación final: tsc, jest, dev build reconstruido, recorrido claro/oscuro/reduce motion/lector de pantalla — S1 — inline + usuario — commit: 7ed59a0, 5f9162c, aea4806, 1c5e961, 3d99782, 2fe1ccf, 61c3365, 4850753 (ver L24, L25 y la verificación del orquestador al final de L25, y L26; sin rebuild: desde 73a6a4d no cambió nada nativo)

## Detalle de tareas

Comunes a todas: archivos nuevos y código en inglés, textos y comentarios en español; ningún texto de la interfaz
cambia salvo lo que dicta el mockup; `npm run typecheck` limpio y `npm test` verde; la pantalla se compara contra su
mockup en claro y oscuro; con reduce motion no hay movimiento. Los tests van en `tests/` espejando `src/`.

### T1 Tokens, fuentes, íconos y base de movimiento
- Alcance: `theme.palette` (tabla S2) claro/oscuro; radios, sombras, tipografía (tamaños, pesos → familia Manrope,
  tracking en px) y movimiento (curvas, duraciones, presiones, escalonado) como tokens; `colorScheme` Material derivado
  de la paleta (D-k); Manrope 400–800 + `Feather.font` en `appFonts`; `Icon` con familias `FE`/`MCI`/`MI` y nombres nuevos
  (`compass`, `storefront`, `file-text`, `user`, `sliders`…); `useReduceMotion()`; `GestureHandlerRootView` en
  `AppProviders`; Jest: `setupFiles` con `setUpTests()` de Reanimated y `react-native-gesture-handler/jestSetup`.
- Archivos: `src/ui/theme/{colors,theme,typography,fonts,shadows,metrics,motion}.ts`, `src/ui/theme/reduce-motion.ts`,
  `src/ui/components/Icon.tsx`, `src/composition/AppRoot.tsx`, `package.json` (jest + dependencia, OK-2),
  `tests/support/jest-setup.ts`.
- Tests primero: `tests/ui/theme/tokens.test.ts` (valores exactos del mockup; cada par texto/fondo de claro y oscuro
  con contraste ≥ 4,5:1, ≥ 3:1 para íconos y bordes de control, con una función `contrastRatio` pura);
  `typography.test.ts` (peso → `Manrope_700Bold`, tracking −0,02 em × 28 = −0,56); `fonts.test.ts` (Manrope 400–800 y
  Feather en `appFonts`, en iOS también); `motion.test.ts` (curvas y duraciones del mockup); `reduce-motion.test.tsx`
  (lee `AccessibilityInfo` y reacciona al cambio); `Icon` resuelve cada nombre a una familia y glifo existentes.
- Hecho: la app arranca con Manrope en Android y web; las pantallas viejas se ven con la paleta nueva sin errores.

### T2 Primitivas compartidas
- Alcance: `Card` (28/26/22, borde 1, sombra solo si `floating`), `Button` (primary 56 · outline · tonal · dangerOutline ·
  text; presionado `brandPressed` + escala .98; `loading` con spinner), `IconButton` (tonal 44 · glass 48), `Field`
  (etiqueta 12/600 arriba, valor 16/600, 58–60 px, foco = borde `brand` + halo 3 px al 16 %, prefijo «+57», acción a la
  derecha), `Checkbox` (22, radio 7), `Chip` (40 o 38; activo = `ink` con texto `surface`), `StatusPill` (confirmada,
  pendiente, cancelada, completada, últimos cupos, agotado), `Stepper` (− contorneado / + `brand`, límites y
  `aria-label` «Quitar una persona»/«Agregar una persona»), `ScreenHeader` (volver tonal 44 + título 19/800), `BottomActionBar`
  (blanca, borde superior, esquinas 24 arriba, padding 14/16/26 + inset), `Snackbar` (fondo `inverse`, radio 16, sobre
  la barra).
- Archivos: `src/ui/components/{Card,Button,IconButton,Field,Checkbox,Chip,StatusPill,Stepper,ScreenHeader,BottomActionBar,Snackbar}.tsx`,
  `src/features/shared/snackbar.tsx`, `src/ui/components/index.ts`.
- Tests primero (`tests/ui/components/*.test.tsx`): rol y estado accesible (`button`, `checkbox` checked, `switch`/`radio`),
  `onPress`, deshabilitado, `Stepper` no baja de 1 ni pasa del máximo, `Field` muestra error y prefijo, colores salen
  de la paleta en claro y oscuro (render con `initialThemeMode`).
- Hecho: catálogo de primitivas usado por al menos una pantalla vieja sin romper sus tests.

### T3 Componentes con movimiento
- Alcance: `PressableScale` (escala configurable, 140–160 ms); `Appear`/`Stagger` (entering de Reanimated, opacidad +
  translateY, demora por índice con tope 5; se mueve desde `features/checkout/components/Appear.tsx`); `SegmentedControl`
  (pista `tonal` 48, thumb blanco con sombra `thumb` que se desliza 420 ms `(.3,1.25,.5,1)`, `radiogroup`/`tablist`);
  `BottomSheet` (D-c: velo, asa, título, arrastre para cerrar, back de Android, `maxHeight`, teclado, inset inferior);
  `Rail` (FlatList horizontal, `snapToInterval` = ancho + 12, `decelerationRate="fast"`, padding 16, sin indicador).
- Archivos: `src/ui/components/motion/{PressableScale,Appear,SegmentedControl,BottomSheet,Rail}.tsx`.
- Tests primero: `SegmentedControl` cambia `accessibilityState.selected` y llama `onChange`; el thumb termina en la x del
  segmento (con `advanceAnimationByTime`); `BottomSheet` cierra con el velo, con back (`onRequestClose`) y al soltar el
  arrastre pasado el umbral, y no se cierra si se suelta antes; con reduce motion la hoja aparece sin traslación;
  `Stagger` no demora con reduce motion; `Rail` calcula el snap.
- Hecho: las hojas se abren y cierran con el resorte del mockup en Android e iOS.

### T4 Barra de pestañas flotante
- Alcance: `FloatingTabBar` (S3) en `AppShell` (import de `expo-router/tabs`), informa su alto
  (`BottomTabBarHeightCallbackContext`), píldora activa que crece con `LinearTransition` (sin movimiento con reduce
  motion), `tabPress` como hoy (tocar la activa no hace nada); `useTabBarClearance()` para el padding inferior de las
  listas de las 4 pestañas. Se mantiene `NAVIGATOR_ORDER` (L16 de `migracion-expo.md`).
- Archivos: `src/features/shell/components/FloatingTabBar.tsx` (reemplaza `BottomBar.tsx`),
  `src/features/shell/views/AppShell.tsx`, `src/features/shell/use-tab-bar-clearance.ts`.
- Tests primero: orden Explorar/Agencias/Reservas/Perfil; solo la activa muestra etiqueta y tiene `selected`; tocar otra
  emite `tabPress` y navega; la callback de alto se llama con el alto medido; `useTabBarClearance` = alto + offset + 32.
- Hecho: ninguna lista queda tapada por la barra (último ítem visible por encima).

### T5 Tarjetas de plan
- Alcance: `PlanRailCard`, `PlanWideCard` (insignia «Verificada RNT» o puntaje; `CompareToggle` 40 glass), `PlanCompactCard`,
  `PlanListCard` (insignia «dom, 29 nov: 22 cupos»), `CategoryTile` (degradado `backgroundImage`); textos «{destino},
  {duración en minúscula}», precio «$ 475.000», «4.5 (6)» o «Nueva»; cada tarjeta expone el ref de su foto y llama
  `openPlan(planId, photoRef)` (en T5 solo navega; T10 le agrega el origen). Reemplazan `features/catalog/components/PlanCard.tsx`
  y `ui/components/plan/Plan.tsx`.
- Archivos: `src/ui/components/plan/*.tsx`, `src/features/plan/open-plan.ts`.
- Tests primero: contenido de cada variante con un `Plan` de prueba (título, lugar, precio formateado, «Nueva» sin
  reseñas, cupos de la próxima salida); `accessibilityLabel` «Abrir {título}»; el toggle de comparar no dispara la
  apertura (hermanos, no anidados: L16 de la migración); `openPlan` navega a `AppRoutes.plan(id)`.
- Hecho: medidas idénticas al mockup (220×260, 296/278×156, 296×104, 140×100).

### T6 Reglas de las secciones
- Alcance: `buildCatalogSections(plans, now)` y `sectionSubtitle` según D-e; tipo `CatalogSection` (claves en inglés)
  y su slug de URL en `AppRoutes` (`fin-de-semana`, `mas-reservados`, `pocas-horas`, `mejor-calificados`).
- Archivos: `src/features/catalog/catalog-sections.ts`, `src/router/routes.ts`.
- Tests primero (`tests/features/catalog/catalog-sections.test.ts`, reloj fijo en Bogotá): jueves → sábado y domingo
  siguientes; sábado 20:00 con salida de hoy a las 07:00 → excluida; domingo → solo hoy; plan agotado excluido;
  subtítulo de un día, de dos días y con cambio de mes; regla de horas (6 sí, 6,5 no, con hospedaje no); umbral de
  mejor calificados (4.8 con 3 reseñas sí, con 2 no) y su subtítulo; categorías sin planes ocultas; tope 10; secciones
  vacías omitidas; slugs ida y vuelta.
- Hecho: ninguna regla depende del reloj del dispositivo fuera de `now`.

### T7 Explorar y Filtros
- Alcance: `useCatalogViewModel` suma `sections` (memo de T6) y `mode: 'sections' | 'results'`; `CatalogView` nuevo:
  logo + «Descubre Antioquia», buscador píldora 52 + botón Filtros (marca si hay filtros), chips Todos + 6 categorías
  (seleccionar = modo resultados; «Todos» limpia), secciones escalonadas (60 ms) en carriles, «Ver todos» → `/planes/[seccion]`,
  resultados con `PlanListCard` + cantidad + botón de orden cíclico, skeleton y error con los primitivos, bandeja de
  comparar flotando sobre la barra. `FiltersSheet` sobre `BottomSheet`: fecha (abre `DatePicker` restilado en otra
  hoja), «Precio máximo por persona» con `PriceSlider` restilado, «Destino» con buscador local y lista con check,
  «Limpiar» / «Aplicar filtros». Sale `Grid.tsx` y `CategoryChip.tsx`.
- Archivos: `src/features/catalog/{views/CatalogView.tsx,view-models/useCatalogViewModel.ts,components/*}`.
- Tests primero: VM (modo según texto/categoría/filtros; secciones recalculadas al recargar; comparar sigue igual);
  vista (con fakes del catálogo: pinta solo secciones con planes, el chip activo tiene `selected`, tocar una categoría
  pasa a resultados, «Ver todos» navega al slug); filtros (destino filtrado sin tildes, «Limpiar» vacía, «Aplicar»
  llama `applyFilters` y cierra).
- Hecho: los tests viejos de catálogo reescritos para la vista nueva, sin perder casos de comportamiento.

### T8 Lista de planes genérica
- Alcance: `PlanListView` / `usePlanListViewModel({ scope })` con `scope = { kind: 'agency', agencyId } | { kind:
  'section', section }`: título y subtítulo («Planes publicados» + nombre de la agencia, o el título de la sección),
  buscador «Buscar en sus planes…» sin tildes, chips solo de las categorías presentes, filtros (misma hoja de T7),
  cantidad «3 planes», orden cíclico Mejor calificados → Menor precio → Mayor precio, lista escalonada que se re-anima
  al cambiar, vacío «Sin resultados». Rutas: `src/app/planes/[seccion].tsx` y `src/app/agencia/[id]/planes.tsx`
  (`agencia/[id].tsx` pasa a `agencia/[id]/index.tsx`, misma URL); los dos en el guard como el resto.
- Tests primero: VM (filtra por texto normalizado, categoría y filtros; orden; vacío; sección inexistente → 404);
  rutas (`tests/app/catalog-routes.test.tsx`: `/agencia/a1/planes` y `/planes/fin-de-semana` montan, `/planes/x` no).
- Hecho: «Ver todos» de Explorar y de la agencia llegan aquí y atrás vuelve a la posición del carril.

### T9 Ficha del plan y «Elige la fecha»
- Alcance: foto 340 (galería paginada con las fotos reales; degradado superior), botones glass volver/comparar, hoja
  desde y=312 con radio 28: chips categoría (menta) · duración · lugar, título 26, «★ 4.5 · 6 reseñas verificadas»,
  tarjeta de agencia (avatar, «Verificada RNT {n}», chevron), La experiencia, Incluye (chips con check de `includes`),
  Itinerario (línea de tiempo), Punto de encuentro, Política de cancelación (tarjeta `tonal`), reseñas al final (OK-7).
  Barra: botón «Fecha elegida» (caja MES/día, «Domingo 29 de noviembre», cupos en `brand` o `warning`, «Cambiar»;
  destello menta 600 ms al cambiar) + precio «por persona, precio final» + «Reservar». `DateSheet`: agrupado por mes,
  radios con caja día, píldora de cupos (Agotado deshabilitada con opacidad .5, «Últimos N cupos» ≤ 8), botón
  «Mantener esta fecha» / «Elegir {fecha}».
- Archivos: `src/features/plan/{views/PlanDetailView.tsx,components/*,date-options.ts}`.
- Tests primero: `date-options.test.ts` (agrupado por mes, etiquetas de cupos, etiqueta del botón, salidas pasadas
  fuera); vista (abre la hoja, elegir una agotada no cambia, confirmar actualiza la barra y `dateId`, «Reservar» navega
  a checkout con la fecha elegida, reseñas visibles).
- Hecho: paridad de comportamiento con la ficha actual (reservar, comparar, agencia, reintentar).

### T10 Container transform
- Spike primero (sin commit de UI): ruta de prueba `transparentModal` que empuja checkout en iOS y Android; criterios:
  checkout se ve como pantalla normal, atrás vuelve a la ficha y luego a la lista. Si iOS falla → plan B: en iOS la
  ficha entra con fundido como card y el transform queda solo en Android y web (se anota en el Log).
- Alcance: `plan-transition.ts` (`rememberOrigin`, `takeOrigin`), `openPlan` mide con `measureInWindow`,
  `containerTransformFrame(origin, window, heroHeight, progress)` pura, `useContainerTransform` (Reanimated, D-a),
  `usePreventRemove` para la vuelta, opciones de la ruta `plan/[id]` en `OPTIONS_BY_ROUTE` de `AppNavigation`.
- Archivos: `src/features/plan/{plan-transition.ts,open-plan.ts,use-container-transform.ts}`, `src/router/AppNavigation.tsx`,
  `src/features/plan/views/PlanDetailView.tsx`.
- Tests primero: `containerTransformFrame` (progreso 0 = rect de la tarjeta con radio 20; 1 = ventana con radio 0;
  escala y traslación del mockup para 220×260 en (16, 300)); almacén (se consume una vez, solo el mismo `planId`); la
  ficha sin origen usa la entrada por defecto; con reduce motion no hay escala; atrás espera la animación y luego navega
  (`usePreventRemove` mockeado en `tests/support/fake-expo-router.ts`).
- Hecho: desde los 5 carriles, los resultados, la lista de T8 y la agencia (T15), con cualquier scroll, la foto crece
  hasta la ficha y vuelve a su lugar; el back de Android hace la vuelta.

### T11 Comparador
- Alcance: «Elige con toda la información», `Stepper` «¿Cuántos viajan?», cabeceras con foto y «Mejor precio» (menor
  `priceCop`; columna con `selectedTint`), filas de `comparison-row.ts` + «Total para N personas» (en `brand` el mejor),
  ✓ Incluido / —, botones «Ver plan».
- Archivos: `src/core/comparison/comparison-row.ts`, `src/features/catalog/{views/ComparatorView.tsx,view-models/useComparatorViewModel.ts,components/*}`.
- Tests primero: fila de total por personas; mejor precio con empate (los dos); stepper entre 1 y el mínimo de cupos.
- Hecho: los tests del comparador actual siguen verdes con el texto nuevo.

### T12 Checkout, pago y confirmación
- Alcance: checkout (resumen con foto 84, Personas con `Stepper` + «16 cupos disponibles para esta fecha», tarjeta
  «Pagar con Wompi» con medios, desplegable «Modo de prueba…», aviso de 30 minutos, Resumen con total, barra con total
  y «Pagar con Wompi»); resultado (arco que rota, «Confirmando tu pago», lista de 3 pasos con pulso en el activo);
  confirmación (check que hace pop 620 ms + anillo + tick que se dibuja, entradas escalonadas, tarjeta `inverse` con
  código y copiar, detalle con «Pagado con Nequi, ref. …», itinerario con «+ N pasos más en la app», barra «Ver mis
  reservas» / «Seguir explorando»). `/exito` y avisos (`PendingBookingNotice`, `PaymentErrorNotice`) con los primitivos.
  Datos del viajero obligatorios para pagar (OK-8): la verificación NO va en T12 porque `ProfileRepository` y
  `/registro/datos` nacen en T17; T12 deja un único punto de entrada al pago en el VM (`pay()`) para que T17 enganche
  ahí el «faltan datos» sin tocar la vista de nuevo.
- Archivos: `src/features/checkout/{views,components}/*`.
- Tests primero: etiqueta de método y referencia; corte del itinerario y texto «+ 1 paso más»; paso activo según el
  estado del pago; el check no anima con reduce motion; copiar código. Los tests de flujo de checkout existentes no
  cambian de comportamiento.
- Hecho: pago de prueba de punta a punta en el emulador (Wompi sandbox) con la UI nueva. **Pendiente para el
  orquestador** (2026-11-27): en T12 no se usó el emulador, adb ni la app real (tocar «Pagar con Wompi» crea una
  reserva real en la base alojada); la verificación visual y el pago de prueba los hace el orquestador (pasos en L15).

### T13 Mis reservas
- Alcance: «Mis reservas», `SegmentedControl` «Próximas (2)» / «Historial (16)», lista que entra desde la derecha o la
  izquierda según el sentido, tarjeta (foto 118, caja día/MES, estado, código, agencia, «mié 2 dic, 09:00 · en 6 días»,
  reembolso, personas y total, «Reseñar» menta / «Ya dejaste tu reseña» / «Cancelar» contorno rojo; historial al
  85 %). `CancelBookingSheet` (reemplaza `CancellationDialog`, reusa el cálculo de reembolso actual) + snackbar.
- Archivos: `src/features/bookings/{views/BookingsView.tsx,components/*,booking-format.ts}`.
- Tests primero: `booking-format` («hoy», «mañana», «en 6 días»; etiqueta de reembolso); contadores de pestañas;
  acciones por estado; la hoja muestra el reembolso y confirma/mantiene.
- Hecho: cancelar desde la lista y desde el detalle usan la misma hoja.

### T14 Detalle de reserva y reseña
- Alcance: detalle (foto 240, hoja −28, estado que cambia de color 300 ms al cancelar, código, agencia, tarjeta de
  datos con pago y reembolso, itinerario, política, barra «Ver plan» / «Cancelar»); reseña (resumen del plan, «¿Cómo
  estuvo tu experiencia?», 5 estrellas 56 con resorte 260 ms y `radiogroup`, etiqueta «¡Excelente!» que entra de
  abajo, textarea 500 con contador, «Publicar reseña», «Reseña verificada…»).
- Archivos: `src/features/bookings/{views/BookingDetailView.tsx,views/ReviewView.tsx,components/*}`, `src/ui/components/rating/Rating.tsx`.
- Tests primero: cada estrella con `accessibilityLabel` «4 de 5: Buena» y `checked`; contador; detalle cancelado sin
  barra y con línea de reembolso.
- Hecho: comportamiento idéntico al actual (resultado de vuelta con `returnResult`).

### T15 Agencias y agencia
- Alcance: lista («11 verificadas», segmentado Puntaje / Más planes / Nombre con lista que se re-escalona, tarjeta con
  portada 112, «Verificada RNT», avatar 52 superpuesto, «★ 4.7 (17) · Fredonia · 3 planes»); página (portada 220,
  avatar 68 con borde, nombre 26, meta, tarjeta «Agencia verificada · Registro Nacional de Turismo {rnt}» con el RNT de
  `plans[0].agency`, descripción, «Planes publicados (3)» + «Ver todos» → T8, carril de `PlanRailCard` 220×240).
- Archivos: `src/features/agencies/{views,components,view-models}/*`.
- Tests primero: VM expone `rntNumber`; el segmentado ordena (reusa `sortAgencies`); «Ver todos» navega a
  `/agencia/{id}/planes`.
- Hecho: tocar un plan del carril abre la ficha con el transform (T10).

### T16 Login y consentimiento
- Alcance: `LoginPhotoFan` (3 fotos 150×200 de `assets/login/`, OK-4: entran en abanico −9°/0°/9° con resorte;
  «cargando» las separa a ±12°; «listo» las reúne al centro, el abanico sube y se desvanece y el formulario baja),
  título «Entra para seguir explorando Antioquia.», tarjeta flotante con Correo, Contraseña (mostrar/ocultar), «Entrar»
  con spinner, «Crear cuenta nueva» (→ `/registro`), «Cuenta demo» (solo `__DEV__`, como hoy), enlaces legales, botón
  Apariencia (cicla Sistema → Claro → Oscuro y lo anuncia). Pausa del guard (D-l) en `SessionProvider` +
  `sessionRedirect`. Consentimiento restilado (ícono, «Antes de continuar», tarjeta con las dos casillas, «Aceptar y
  continuar», «Cerrar sesión»). Salen `BrandPanel` y `WelcomeHummingbird` si nadie más los usa.
- Archivos: `src/features/auth/*`, `src/features/legal/views/ConsentView.tsx`, `src/router/session-redirect.ts`,
  `src/router/AppNavigation.tsx`.
- Tests primero: `session-redirect.test.ts` (con `holdAuthScreen` se queda en `/login` y `/registro`; sin pausa
  redirige; tope de 2 s en el VM); VM (fases form → loading → done; error vuelve a form y suelta la pausa; reduce
  motion suelta al instante); `startup.test.tsx` sigue verde.
- Hecho: entrar con la cuenta demo muestra la reunión del abanico y luego Explorar, sin pasar por pantallas vacías.

### T17 Registro y «Completa tus datos»
- Alcance: `/registro` (volver, «Crea tu cuenta», nombre, correo, contraseña ≥ 6, las dos casillas Ley 1581 con
  enlaces, «Crear cuenta», «Ya tengo cuenta — entrar»); `/registro/datos` (barra de progreso «Paso 2 de 2», fecha de
  nacimiento con máscara (D-i), celular con +57, tipo de documento con menú desplegable que entra con resorte
  (Cédula de ciudadanía, Cédula de extranjería, Tarjeta de identidad, Pasaporte, Permiso por Protección Temporal (PPT))
  y teclado/placeholder según el tipo, número, aviso Ley 1581, «Guardar y continuar»). Modelo y contrato:
  `Profile` suma `createdAt`, `birthDate`, `documentType`, `documentNumber`, `photoPath`, `hasTravelerDetails`;
  `DocumentType` (`as const`, valores de la BD) con su etiqueta; `ProfileRepository` (`current`, `updateTravelerDetails`,
  `updateBasics`, `uploadPhoto`, `removePhoto`, `photoUrl`) sobre una interfaz `ProfileApi`, inyectado en
  `Dependencies` como `profiles`; en esta tarea solo con fakes (la API real va en T19). Guard: sin sesión, `/registro`
  visible; con sesión, `/registro` → `/registro/datos`. `useLoginViewModel` pierde el modo registro.
  OK-8 (2026-11-27): en el registro el paso 2 **se puede saltar** (botón de texto «Completar después» bajo «Guardar y
  continuar» → Explorar; el mockup no lo trae, es el mínimo para cumplir OK-8), pero los datos son **obligatorios para
  pagar**: en `useCheckoutViewModel.pay()` (punto de entrada que deja T12), si `!profile.hasTravelerDetails`, en vez de
  ir a Wompi navega a `/registro/datos?desde=<ubicación del checkout>` con el texto «Antes de pagar, completa tus datos:
  las agencias los necesitan para el seguro y la lista de viajeros.»; al guardar vuelve a `desde` (misma validación
  `safeDestination` del guard) y el pago sigue donde estaba. Si el perfil no se pudo leer, no se bloquea el pago (error
  de red ≠ faltan datos) y se vuelve a consultar al pagar.
- Archivos: `src/app/registro/{index,datos}.tsx`, `src/features/auth/{views,view-models}/*`, `src/core/models/{profile,enums}.ts`,
  `src/core/data/repositories/profile-repository.ts`, `src/composition/*`, `src/router/*`, `tests/support/fake-profile-repository.ts`.
- Tests primero: `parseBirthDate` (31/02 inválida, futura inválida, < 1900 inválida); `normalizeDocumentNumber` y
  validación por tipo (CC/TI/CE/PPT solo dígitos, pasaporte alfanumérico); `Profile.fromMap` con y sin columnas
  nuevas; VM de datos (no envía si falta algo, guarda y navega, error amable sin mostrar el número en `console.warn`;
  «Completar después» navega sin guardar; con `desde` vuelve ahí al guardar); checkout (`pay()` sin datos navega a
  `/registro/datos?desde=…` y no crea la reserva ni abre Wompi; con datos sigue igual; perfil ilegible no bloquea);
  guard; rutas en `route-names.test.tsx`.
- Hecho: crear una cuenta lleva a «Completa tus datos» y luego a Explorar (de punta a punta tras T19); quien la saltó
  no puede pagar sin completarla y vuelve al mismo checkout al guardar.

### T18 Perfil y foto
- Alcance: «Perfil», tarjeta con avatar 92 (foto o inicial; pop al guardar) + botón cámara, nombre, «Viajero desde
  {mes} de {año}», «Editar perfil»; aviso «Completa tus datos» si `!hasTravelerDetails`; «Información básica»
  (Nombre, Correo, Teléfono «+57 310 456 7890»); «Apariencia» con `SegmentedControl` (reemplaza `AppearancePicker`);
  «Confianza»; «Documentos legales» con «Versión {LEGAL_VERSION}»; «Cerrar sesión». `EditProfileSheet`: avatar 72,
  «Cambiar foto» / «Quitar foto» (menú: Tomar foto, Elegir de la galería), Nombre, Teléfono, Correo de solo lectura,
  «Cancelar» / «Guardar cambios», snackbar «Perfil actualizado.». `expo-image-picker` (OK-2) con su plugin en
  `app.json` y permisos en español; `useProfileViewModel` suma `save`, `pickPhoto`, `removePhoto`.
- Archivos: `src/features/profile/*`, `app.json`, `package.json`.
- Tests primero: VM (borrador no toca el perfil hasta guardar; nombre vacío conserva el anterior; foto cancelada no
  cambia nada; error de subida no borra la foto anterior; permiso de cámara denegado → mensaje); vista (aviso de datos
  incompletos; «Viajero desde» formateado en hora de Bogotá). `expo-image-picker` mockeado en Jest.
- Hecho: cambiar y quitar la foto funciona en el dev build reconstruido (OK-3).

### T19 Backend
- Alcance: `supabase/migrations/0019_datos_viajero.sql` (D-f) y `supabase/tests/0019_datos_viajero.sql` (estilo de
  `0010_logos_agencia.sql`: transacción con rollback, `pg_temp.como`, `ok`, `falla_con`, `filas`); `ProfileApiSupabase`
  (select/update de `profiles`, `storage.upload/remove/createSignedUrl`); aplicar en el Supabase local
  (`supabase db reset` o `migration up`) y correr las pruebas SQL. El `seed.sql` le pone datos completos a la cuenta demo.
  Textos legales (OK-9, 2026-11-27): la política de privacidad pasa a nombrar fecha de nacimiento, tipo y número de
  documento y foto de perfil (finalidad: seguro y lista de viajeros de la salida; quién los ve: el titular, y la agencia
  solo los de sus viajeros cuando se implemente; conservación; derechos Ley 1581) y se sube la versión (p. ej.
  `v3-2026-11`) en los TRES lugares que deben coincidir: `apps/viajero/src/core/legal/legal-document.ts`
  (`LEGAL_VERSION`), `apps/panel/src/features/legal/model/legal.ts` (`VERSION_LEGAL`, mismo texto) y
  `version_documentos_legales()` redefinida dentro de 0019. Todos vuelven a consentir: `consentimientos_pendientes()`
  (0002) compara contra `version_documentos_legales()`, así que el guard ya manda a `/consentimiento` a los viajeros y
  el panel pide lo mismo a las agencias (efecto buscado, avisarle al usuario).
  Dejado por T17 (L20): `ProfileApi` (`src/core/data/services/profile-api.ts`) y `ProfileRepository` ya
  existen y están probados con una API en memoria; `ProfileApiSupabase` va en ese mismo archivo y
  REEMPLAZA a `ProvisionalProfileApi` (`src/composition/provisional-profile-api.ts`, borrarlo junto con
  su prueba) en `real-dependencies.ts`. Con 0019 aplicada, el checkout empieza a exigir los datos.
  Dejado por T18 (L21): Perfil ya llama a `profiles.updateBasics`, `uploadPhoto`, `removePhoto` y `photoUrl`
  (hoy el adaptador provisional las rechaza y la hoja muestra el aviso amable); con la API real empiezan a
  escribir. `useProfileViewModel` lee lo básico de `auth.currentProfile()` y el perfil de viajero de
  `profiles.current()`: con 0019 puede quedarse solo con el segundo (ver «Para T19» de L21).
- Tests primero: SQL (el viajero escribe y lee solo `profile-photos/<su id>/…`; otro usuario no lee ni escribe ahí;
  `.svg`/`.html` rechazados; `foto_path` ajeno o inexistente → `FOTO_PATH_INVALIDO`; tipo sin número →
  `profiles_documento_completo`; nacimiento futuro → `FECHA_NACIMIENTO_INVALIDA`; otro usuario no ve el documento;
  el `rol` sigue sin poder cambiarse; `registrar_consentimiento` con la versión vieja → `VERSION_DESACTUALIZADA`);
  TS (`profile-repository.test.ts` con `fake-supabase`: mapeo fila ↔ modelo, ruta del archivo, borrado de la foto
  anterior solo después de guardar; `legal-document.test.ts` con la versión nueva y los textos que nombran documento,
  nacimiento y foto); panel (`apps/panel/tests/unit/features/legal/model/legal.test.ts`: las tres versiones coinciden).
- Hecho: pruebas SQL en verde en local; registro + datos + foto de punta a punta contra el Supabase local; con la
  versión legal nueva, una cuenta vieja vuelve a pasar por `/consentimiento`. El push a la nube espera OK-1 (y la
  versión nueva de la app no debe llegar a la nube antes que 0019: ver R11).

### T20 Limpieza
- Alcance: borrar el `colorScheme` Material derivado y los componentes sin uso (`material/*`, `CollapsibleHeader`,
  `PageTitle`, `BrandPanel`, `WelcomeHummingbird`, `BookingBar` viejo, `Grid`…) tras verificar con el servicio de
  lenguaje que no tienen referencias; quitar `@expo-google-fonts/roboto` (OK-2); mover `Tabs` a `expo-router/js-tabs`
  si se prefiere el nombre no deprecado.
  Sumado el 2026-11-28 (decisión del usuario): las horas de salida (reservas, detalle, itinerario) se muestran
  SIEMPRE en hora de Bogotá, no en la del teléfono (hoy `departureText` de `booking-format.ts` usa `getHours()`, como
  el `toLocal()` de Flutter; con el emulador en UTC una salida de las 6:00 se ve a las 11:00). Usar
  `core/utils/bogota-time.ts`. También: el atrás de Android en frío en otras pantallas (agencia…) que cierra la app.
- Tests primero: ninguno nuevo; los de tokens fallan si queda un color fuera de la paleta (lista blanca). Para la
  hora: una salida 11:00 UTC se lee «6:00 a. m.» con el reloj del proceso en otra zona (`TZ`).
- Hecho: `rg` no encuentra `colorScheme.` ni `Roboto` en `src`.

### T21 Verificación final
- `npm run typecheck`, `npm test` (varias corridas seguidas), dev build de Android reconstruido (OK-3), recorrido
  pantalla por pantalla contra los mockups en claro y oscuro, con reduce motion, TalkBack/VoiceOver (roles, etiquetas,
  foco de hojas), web; se anota todo en el Log.

## Decisiones que necesitan OK del usuario

Respuestas del usuario del 2026-11-27 y 2026-11-28 (OK-1). No queda ninguna pendiente.

- OK-1 Push de la migración 0019 a la base en la nube (`supabase db push`): columnas nuevas con datos personales y
  bucket privado `profile-photos`. Hasta entonces todo se prueba en el Supabase local.
  → **APROBADO con condición** (2026-11-28): primero en el Supabase local con Docker (0019 + pruebas SQL); solo si
  pasan, el orquestador hace `supabase db push` a la nube. Se le avisó que con la versión legal nueva todos
  (viajeros y agencias del panel) vuelven a aceptar los documentos.
  → **HECHO** (2026-11-28): pruebas locales en verde (L22); el usuario confirmó que no hay panel ni app publicados
  contra la nube. `supabase db push --remote` aplicó SOLO 0019 (la nube estaba en 0018; dry-run antes). Verificado
  en la nube con consultas de solo lectura: `version_documentos_legales()` = `v3-2026-11`, `profile-photos` privado,
  5 MB, png/jpeg/webp, las 4 columnas y las 4 políticas. Con su OK, `viajero@demo.com` recibió los datos ficticios del
  seed (1996-08-14, `cc`, 1036123456; el celular ya estaba). Desde ahora todo cliente con la v2 (el código de `main`)
  no puede registrar consentimientos contra la nube hasta que esta rama llegue a `main`.
- OK-2 Dependencias: agregar `@expo-google-fonts/manrope@^0.4.3` (JS), `expo-image-picker@~58.0.10` (nativa) y
  declarar `expo-file-system@~58.0.15` (ya enlazada); quitar `@expo-google-fonts/roboto` en T20. Se instalan con
  `npx expo install`. No se suma librería de hojas, SVG, degradados ni selector de fecha.
  → **APROBADO** (2026-11-27): Manrope ya (T1); `expo-image-picker` y `expo-file-system` en T18.
- OK-3 Reconstruir el dev build de Android (y de iOS si se usa) por `expo-image-picker` y sus permisos de cámara y
  galería en `app.json`.
  → **APROBADO** (2026-11-27): el rebuild del dev build de Android se hace en T18.
- OK-4 Fotos del abanico del login: 3 fotos reales de Antioquia con licencia de uso para `assets/login/` (las del seed
  son de picsum).
  → **RESUELTO** (2026-11-27): fotos provisionales de Unsplash, commit f1d15b7 (`penol.jpg`, `guatape.jpg`,
  `santa-fe.jpg` a 600 × 800, créditos y licencia en `assets/login/README.md`). El dueño las cambia después: se usan
  desde un solo lugar, `src/features/auth/login-photos.ts` (T16, L19).
- OK-5 Copiar los mockups `Final*.dc.html` (y `Escena`, `FinalTabBar`) al repo, p. ej. `docs/rediseno-niebla/mockups/`:
  hoy viven en una carpeta temporal.
  → **HECHO** (2026-11-27): copiados a `odd/diseno/niebla/` (los 19 `Final*` + `Escena`, con `README.md`).
- OK-6 «Lo más reservado»: proxy por cantidad de reseñas (sin backend, propuesta) o conteo real de reservas con una RPC
  nueva `security definer` que solo devuelva conteos.
  → **PROXY** (2026-11-27): por `reviews_count`, sin RPC (D-e queda como está).
- OK-7 Reseñas en la ficha: el mockup no las muestra; propuesta conservarlas al final de la hoja para no perder
  funcionalidad.
  → **SÍ** (2026-11-27): se conservan al final de la hoja (T9), sin pérdida de funcionalidad.
- OK-8 ¿Pedir «Completa tus datos» antes de pagar si faltan? Propuesta: no en este rediseño (solo el aviso en Perfil).
  → **CAMBIA** (2026-11-27): en el registro el paso 2 se puede **saltar**, pero los datos son **obligatorios para
  pagar**: si faltan, el checkout los pide antes de ir a Wompi. Ver T12 y T17.
- OK-9 Texto legal: la política de datos debería nombrar fecha de nacimiento, documento y foto. Cambiarla sube
  `LEGAL_VERSION` y pide el consentimiento de nuevo a todos los usuarios.
  → **SÍ** (2026-11-27): se actualiza la política para cubrir documento, fecha de nacimiento y foto y se sube
  `LEGAL_VERSION`, así todos vuelven a consentir. Lo hace T19 (dueña de los textos legales en este plan).

## Riesgos

- R1 iOS: empujar checkout sobre un `transparentModal` puede presentarse como modal o romper el atrás → spike al
  inicio de T10 con plan B (fundido en iOS). T10: sin Mac ni dispositivo iOS para el spike, iOS quedó con el plan B
  por defecto (card con fundido, sin transform); pendiente de validar en iOS real (L13). Al habilitarlo: la vuelta
  animada ya no usa `usePreventRemove` (regresión de L13), solo el botón y el `BackHandler` de Android; en iOS el
  gesto atrás no pasa por ahí (con transform la ficha tiene `gestureEnabled: false`), así que solo el botón anima.
- R2 `measureInWindow` con edge-to-edge en Android (SDK 58): la ficha también es pantalla completa, pero se verifica
  que el offset de la barra de estado coincida; recorte por layout puede dar tirones en gama baja (alternativa en D-a).
- R3 Jest con Reanimated 4/worklets y RNGH 3: la app hoy no usa Reanimated en tests; si `setUpTests()` no alcanza para
  las layout animations, los tests de movimiento se limitan a estado final + funciones puras.
- R4 El catálogo trae como mucho 60 planes ordenados por calificación: con más planes, las secciones se calculan sobre
  esos 60 (hoy el seed tiene 30). Si crece, subir el límite o pedir las secciones al servidor.
- R5 Datos incoherentes de las agencias: en el seed hay «1 día» de 5–6 h y un «Medio día» de 7 h; «En pocas horas» usa
  `duracion_horas` y muestra el `duracion_texto` tal cual.
- R6 Manrope en iOS cambia métricas respecto a SF: revisar textos de una línea con `numberOfLines` y elipsis.
- R7 Datos sensibles: el número de documento no puede salir en `console.warn`, errores ni analítica; las URLs firmadas
  de la foto vencen (1 h) y la caché usa `foto_path` (desde L27, `foto_path` + la versión del objeto: el avatar no
  cambia de ruta al pisarlo).
- R8 Rutas tipadas: las rutas nuevas regeneran `.expo/types` y pueden aparecer errores de `tsc` en tests (L12 de
  `migracion-expo.md`); seguir con `AppRoutes.x(...) as Href`.
- R9 Copy: el mockup usaba voseo en «Explorá por categoría» y tuteo en el resto. Resuelto el 2026-11-27 al revisar Explorar en el emulador: pasa a «Explora por categoría» (tuteo, como el resto de la app y el español de Colombia).
- R10 ~~La carpeta de los mockups es temporal (OK-5).~~ Resuelto: copiados a `odd/diseno/niebla/`.
- R11 Versión legal desfasada: si la app con `LEGAL_VERSION` nueva habla con una base sin 0019 (nube antes de OK-1),
  `registrar_consentimiento` falla con `VERSION_DESACTUALIZADA` y nadie puede aceptar ni registrarse con
  consentimiento. La versión nueva de la app y el push de 0019 salen juntos. También al revés: con 0019 en la nube,
  el panel y la app con la v2 (los de `main`) quedan trabados en el consentimiento. Orden del push y qué hacer con la
  cuenta demo: «Para el push a la nube» de L22.

## Log

- L1 (usuario): plan del rediseño «Niebla» de `apps/viajero` desde los mockups Final*, con decisiones investigadas,
  tareas T1…Tn con TDD estricto y backend al final; sin tocar código ni instalar nada.
- L2 (evidencia de versiones, `node_modules`): expo 58.1, expo-router 58.0.33 (fork propio de React Navigation; no hay
  `@react-navigation/*`), RN 0.88.1, Reanimated 4.7.1 + worklets 0.13.0, RNGH 3.3, react-native-screens 4.30.1; nada
  en `src` usa Reanimated ni RNGH todavía (todo es `Animated` de RN) y no hay `GestureHandlerRootView`.
- L3 (evidencia de datos): `catalog.search` ya trae calificación, reseñas, horas, hospedaje y fechas con cupos → las
  secciones no necesitan backend; `agencias_publicas` no trae el RNT pero los planes embebidos sí; `plans` solo es
  legible con sesión (por eso el login usa fotos locales); `profiles_update_own` ya permite editar columnas nuevas sin
  cambiar el `rol`; el último número de migración es 0018 (0014 y 0017 solo tienen pruebas).
- L4 (T1, 2026-11-27; commits e38032a paleta + capa Material derivada, 90b8880 radios/sombras/tipografía + Manrope y
  Feather cargadas, e1453c2 Jest con Reanimated real, 67feb0c movimiento + `useReduceMotion`, 1ef3803 íconos Feather,
  3ef73cf `GestureHandlerRootView`). Qué quedó: `theme.palette` (`lightPalette`/`darkPalette`, tabla S2), `theme.shadows`
  (`floating`, `tabBar`, `thumb`, `menu`, `barUp`, `focusRing`), `Radii` + `pillRadius(alto)`, `TypeScale` (16 estilos:
  `display`, `screenTitle`, `planTitle`, `headline`, `sheetTitle`, `sectionTitle`, `subtitle`, `cardTitle`, `body`, `label`,
  `chip`, `tabLabel`, `meta`, `caption`, `dateBox`, `dateBoxSmall`; ya con familia Manrope y tracking en px),
  `manropeFamily(peso)`, `tracking(em, tamaño)`, `contrastRatio`; movimiento: `Easings` (puntos del CSS), `Timings`,
  `Entrances`, `Stagger` + `staggerDelay`, `PressScale` + `pressScaleFor`, `SnackbarDurations`, `easingFor`,
  `timingConfig(token, reduceMotion)` y `useReduceMotion()`; `Icon` con familia `FE` y 44 nombres nuevos en kebab-case.
  Decisiones y desvíos: (a) `checkboxBorder` claro pasa de #8A9A92 (mockup) a #819189: el del mockup da 2,95:1 sobre
  blanco y 2,69:1 sobre `background`, debajo del 3:1 de WCAG 1.4.11; los demás pares de la tabla cumplen (texto ≥ 4,5,
  íconos/bordes de control ≥ 3; `outline`, `borderStrong`, `border`, `divider`, `handle` y `dangerBorder` son
  decorativos y no se miden). (b) Capa Material (D-k): `primary`=`brand`, `*Container`=`mint`, `secondaryContainer`=
  `tonal`, `tertiary`=`brand` (Niebla tiene un solo acento), contenedores de superficie blanco → `tonal` →
  `borderStrong`, `pageBackground`=`background`, texto por defecto=`ink`; `outline` va a `muted` y no al `outline` de
  la paleta porque las pantallas viejas lo usan como color de TEXTO («Precio final…», versión legal, «—» del
  comparador). `DiversoColors` (oro de estrellas, estados) quedó igual: lo borra T20. (c) Manrope en todas las
  plataformas y SIN `fontWeight` (en web un peso sobre un archivo de un solo peso sintetiza negritas; Android no elige
  archivo por peso): `resolveTextStyle` resuelve el peso a la familia (un `Text` anidado hereda la del padre) y perdió
  el parámetro `platform`; el `TextInput` del `TextField` viejo también pasa a Manrope. Las pruebas viejas que fijaban
  `fontWeight` (Jest corre como iOS, que antes usaba la fuente del sistema) ahora fijan `fontFamily`. 900 → 800 (Manrope
  no tiene 900). Roboto sigue cargándose en Android/web aunque ya nadie la usa: la quita T20 con su paquete. (d)
  `planTitle` y `headline` llevan −2 % de tracking (el mockup lo trae; S2 no lo decía). (e) Sombras oscuras = negra +
  borde 1 px `border` (en claro sin borde, para no mover 1 px las medidas del mockup); `barUp` oscura sin borde (la
  barra ya trae el suyo); `focusRing` derivado (marca al 16 %). (f) `Timings` suma a los de S2 los que están en el
  CSS de los mockups: menú 260 y pop del avatar 420 con la curva de hojas, abanico 900/420 con `fan` y 700 con
  `fanLift` (.5,0,.2,1), velo 240, apagado de la lista 420, chip 220, presión 160 (tarjetas) y 140 (CTA, `ease`), color
  200, foco 160 y `reducedFade` 150. `timingConfig` pone `reduceMotion: ReduceMotion.Never` y duración 0 si
  `useReduceMotion()` es true: así manda el hook reactivo y no el valor de arranque de Reanimated (D-h). (g)
  `useReduceMotion` es un almacén único (`useSyncExternalStore`): una sola suscripción a `AccessibilityInfo` para toda
  la app, arranca con `useReducedMotion()` de Reanimated (sin un cuadro animado de más), un evento gana a una
  respuesta vieja de la consulta y al irse el último suscriptor se olvida el valor.
  Gotchas: (1) Reanimated 4.7 real en Jest necesita su resolver (`react-native-reanimated/jest/resolver`, publicado en
  el paquete) compuesto con el de `@react-native/jest-preset` (`tests/support/jest-resolver.js`); sin él revienta al
  construir el módulo nativo de worklets (`loadUnpackersWithCode`). (2) RNGH 3.3 instala sus «UI runtime bindings»
  llamando a `getUIRuntimeHolder()` de worklets, que en la implementación JS lanza «not supported on web» en una
  microtarea (la suite falla al final): el resolver usa su `installUIRuntimeBindings.web` (no-op). (3) TypeScript
  resuelve los tipos web de Reanimated, donde `getAnimatedStyle` es un stub sin argumentos y no existe
  `toHaveAnimatedStyle`: `tests/support/reanimated.ts` reexporta con los tipos de `jestUtils/index.native`. (4) Las
  pruebas que montan rutas con `expo-router/testing-library` siguen reemplazando Reanimated por su mock (animaciones
  instantáneas); las unitarias usan el real con `jest.useFakeTimers()`. (5) `AccessibilityInfo` del preset de RN es un
  objeto de `jest.fn` compartidos: `jest.spyOn` no reinicia sus llamadas entre pruebas (se cuentan a mano). (6)
  `SafeAreaProvider` sin `initialMetrics` no pinta a sus hijos en Jest: usar `react-native-safe-area-context/jest/mock`.
  (7) `expo-font` en iOS registra cada `Manrope_*` como alias de una sola cara, así que un `fontWeight` igual al del
  archivo no cambiaría de cara; igual no se manda, por web y Android. (8) La splash oscura de `app.json` sigue en
  #101312 (el fondo viejo): cambiarla pide rebuild nativo, va con el de T18. (9) El escape `${…}` dentro de un heredoc
  de bash rompió dos ediciones: los scripts de edición se escriben con la herramienta de archivos.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde tras cada commit (al final 104 suites, 1254 pasan, 6
  omitidos; antes de T1 eran 98/1095), sin intermitentes; la suite tarda ~30 s (antes ~26 s) por cargar Reanimated en
  cada archivo. No se probó en el emulador ni en web (sin emulador en esta tarea): «arranca con Manrope» y «las
  pantallas viejas se ven con la paleta nueva» quedan para la primera corrida en el dev build (T4 o T21).
- L5 (T2, 2026-11-27; commits d1f5611 renombre de lo viejo, 1a7bef2 Card/Button/IconButton, 80bcd58 Field/Checkbox,
  4553351 Chip/StatusPill/Stepper, 68e70c3 ScreenHeader/BottomActionBar, 62ce097 Snackbar). Qué quedó en
  `src/ui/components/` (exportado en `index.ts`): `Card({ variant: 'large' | 'list' | 'inner', floating })` (28/26/22);
  `Button({ label, onPress, variant: 'primary' | 'outline' | 'tonal' | 'dangerOutline' | 'text', size: 'large' |
  'medium' | 'small', icon, disabled, loading })`; `IconButton({ icon, accessibilityLabel, variant: 'tonal' | 'glass' |
  'plain', size, iconColor, disabled })`; `Field({ label, value, onChangeText, icon, prefix, action: { icon,
  accessibilityLabel, onPress }, error, disabled, ...TextInputProps })`; `Checkbox({ checked, onChange, label,
  children, error, disabled })`; `Chip({ label, selected, onPress, size: 'regular' | 'small' })`; `StatusPill({ tone,
  label, size })` con `tone` `confirmed | pending | cancelled | completed | available | fewSpots | soldOut`;
  `Stepper({ value, onChange, min = 1, max, decrementLabel, incrementLabel })`; `ScreenHeader({ title, subtitle,
  onBack, backLabel })`; `BottomActionBar({ children, elevated })`; `Snackbar({ message, bottomOffset })`. En el tema:
  `MIN_TOUCH_TARGET` (44) y `touchSlop(tamaño)`. La pantalla vieja que ya usa una primitiva: todas las que pintan
  avisos (`SnackbarHost` → `Snackbar`), con sus pruebas sin cambios.
  Decisiones y desvíos: (a) Los nombres `Card`, `Chip`, `IconButton`, `ButtonProps` (y sus props) estaban tomados por
  la capa Material: pasan a `MaterialCard`, `MaterialChip(Props)`, `MaterialIconButton(Props)`, `MaterialButtonProps`,
  y el anfitrión del aviso a `SnackbarHost`, con el servicio de lenguaje de TypeScript (`findRenameLocations` sin
  alias, 26 archivos, ningún string tocado); T20 borra los `Material*`. (b) Botones: tres tamaños de los mockups,
  `large` 56/17, `medium` 54/16 (pares de hojas y barras) y `small` 40/14, todos en 800 (`TypeScale.subtitle`); el
  registro, el login y el consentimiento dibujan el CTA en 17/700 y la ficha, la reseña y los datos en 17/800: se
  unifica en 800. Los de 52 («Cerrar sesión», barra del detalle) y 48 (comparador) son `medium` o un `minHeight` en
  `style`. El de texto: 46 con 15/700 (la mediana de 44–48 de los mockups), el chico 36 con 14/800. `tonal` del
  botón = menta (`mint`/`onMint`, «Reseñar», «Cambiar foto»); `tonal` del botón de ícono = el token `tonal`. Falta un
  `danger` relleno («Sí, cancelar» de la hoja de cancelar): lo agrega T13. (c) Presionado: el mockup solo define el
  CTA (`brandPressed` + .98); los demás escalan .98 y bajan a opacidad .8 (así hay respuesta también con reduce
  motion, donde la escala es 1). La escala es inmediata: T3 la anima. Deshabilitado = opacidad .5 (el «Agotado» del
  mockup) + `accessibilityState.disabled`; `loading` deja el texto en opacidad 0 (no cambia el ancho), muestra el
  progreso y marca `busy`. (d) `Field`: etiqueta 12/600 y valor 16/600 como dice T2 (`FinalDatos` usa 700); 58 de alto
  con ícono y 60 sin él; borde de 1,5 siempre (transparente en reposo) para que el foco no mueva el contenido; con
  error el halo también es `danger`; la etiqueta y el prefijo no se leen aparte (son el nombre del campo) y el error
  va como pista del `TextInput` además del texto visible. Solo la variante rellena: los campos contorneados de la hoja
  «Editar perfil» (borde `borderStrong`, sin relleno) los agrega T18. (e) Áreas táctiles de 44 con `hitSlop`, sin
  cambiar el dibujo: casilla 22 (+11 arriba y abajo), pasos −/+ 40 (+2), chips 38/40 (+3/+2), botón chico 40 (+2).
  (f) `StatusPill` suma el tono `available` (menta, «22 cupos» de «Elige la fecha»), que T2 no listaba; «Pendiente» no
  tiene mockup y va en el ámbar de aviso; «Agotado» en `divider`/`muted`; tamaños 28 (reserva) y 22 (cupos). (g)
  `Stepper` dibuja − y + con los íconos `minus`/`plus` de Feather (20) en vez del carácter; el valor es región viva.
  (h) `ScreenHeader` suma el inset superior (las pantallas son de borde a borde) y usa `TypeScale.sectionTitle`
  (−1 %). (i) `BottomActionBar`: «26 + inset» se lee como `14 + máx(12, inset)` (26 sin inset, 48 en un iPhone con
  34); la sombra `barUp` solo con `elevated` (el mockup la pone únicamente en Filtros). (j) `Snackbar`: 14/600/20 (el
  de `FinalReservaDetalle`, de dos líneas; el de Perfil es 14/700 de una), sin sombra (el mockup no tiene), a 20 sobre
  la barra; dura 3,8 s por defecto (`SnackbarDurations.long`, antes 4 s) y `showSnackbar(texto, ms)` acepta los 3,2 s
  del de Perfil. Todavía sin entrada/salida animada.
  Gotchas: (1) `fireEvent(el, 'pressIn')` de RNTL llama al `onPressIn` del componente, no al estado interno de
  `Pressable`: las primitivas guardan su `pressed` con `onPressIn`/`onPressOut` (así se prueba) y `PressableScale` de
  T3 debe seguir llamando esos callbacks. (2) `Text` hereda la interlínea ×1,43 si el estilo no trae `lineHeight`: con
  un `TypeScale` sin interlínea (natural) hay que pasar `height={null}`. (3) RNTL no oculta lo que tiene opacidad 0
  (sí `importantForAccessibility="no-hide-descendants"`, que se consulta con `includeHiddenElements`). (4) Insets
  propios en una prueba: `SafeAreaInsetsContext.Provider` dentro de `renderWithTheme`. (5) Algunos archivos del
  worktree están en CRLF (`core.autocrlf=true`): un reemplazo con `'\n'` en un script de node no encuentra nada; se
  edita con la herramienta de archivos (git normaliza al commitear).
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 115 suites, 1356
  pasan, 6 omitidos; antes de T2 eran 104/1254), sin intermitentes en 7 corridas, ~32 s. Sin emulador ni web: la
  comparación visual contra los mockups queda para cuando cada pantalla las use (T7…T18) y T21.
- L6 (T3, 2026-11-27; commits 669f415 `PressableScale` + Button/Chip animados, ccf630d `Appear`/`Stagger`, bfe1a70
  `SegmentedControl`, 6f95d46 `Rail`, 391adf7 `BottomSheet`). Qué quedó en `src/ui/components/motion/` (se importa
  de `@/ui/components/motion`; no se reexporta en `@/ui/components` para no confundir el componente `Stagger` con el
  token `Stagger` del tema): `PressableScale({ scale: 'rail' | 'list' | 'chip' | 'cta' | número = 'list', timing,
  ...PressableProps })`; `Appear({ index, entrance, step, delay, from: 'below' | 'right' | 'left' })` y
  `Stagger({ entrance, step, delay, from, itemStyle })` + las puras `appearTiming` / `appearEntering`;
  `SegmentedControl({ options: { value, label }[], value, onChange, kind: 'tabs' | 'radio', accessibilityLabel })`;
  `Rail({ itemWidth, gap = 12, ...FlatListProps })` + `railSnapInterval`; `BottomSheet({ visible, onClose, onClosed,
  title, subtitle, headerAction, footer, dismissLabel, motion: 'sheet' | 'dateSheet', maxHeight })` +
  `shouldDismissSheet`; `mixColor(t, de, a)` (worklet). En el tema: `Timings.pressChip` (120 ms `ease`, el `transform
  120ms` de los chips), `PressKind` y `pressTimingFor(tipo)` (tarjetas 160 enfática, CTA 140 y chips 120 `ease`).
  Decisiones y desvíos: (a) `Button` usa `PressableScale` (`cta`): la escala .98 ahora se anima en 140 ms; el fondo
  `brandPressed` sigue inmediato (el CSS del login también funde el fondo en 200 ms: no se hizo). `Chip` suma la
  presión .96/120 ms y el fundido de fondo, borde y texto en 220 ms con la enfática en los tres (el mockup pone `ease`
  en texto y borde; en 220 ms no se distingue); el texto es un `Animated.Text` con `TypeScale` (el `Text` propio no
  anima el color) y `mixColor` devuelve el token EXACTO en reposo. (b) `PressableScale` aplana los arreglos de estilo
  anidados sin fusionarlos (los estilos animados tienen que llegar enteros) y su `transform` pisa uno propio. (c)
  `Appear` es un `entering` de Reanimated con un worklet propio (opacidad + desplazamiento, enfática, `withDelay`),
  como pide T3; en Jest las animaciones de layout no corren (R3): se prueban la función pura y el estado final. Con
  reduce motion no hay `entering` (ni demora ni movimiento). `delay` es una demora base (la confirmación arranca a los
  380 ms del pop). (d) **`Appear` no se movió**: el de `features/checkout/components/Appear.tsx` sigue ahí y
  `BookingSuccessView` lo sigue usando (T3 no migra pantallas ni borra componentes); T12 pasa la confirmación al
  nuevo (`step` → `index`, `entrance="confirmation"`, `delay={380}`) y T20 borra el viejo. (e) `SegmentedControl`
  tiene dos tipos porque los mockups difieren: `tabs` (`tablist`/`tab` con `selected`, Mis reservas) y `radio`
  (`radiogroup`/`radio` con `checked`, orden de Agencias y Apariencia de Perfil). El thumb se ubica sin animar al
  medir la pista (y si cambia el ancho) y se desliza al elegir; tocar la elegida no llama `onChange`. (f) `Rail`: el
  espacio de 12 es un separador (no `gap`) para que la virtualización mida bien las celdas; padding 2/16/4 del
  mockup; sin `getItemLayout` (si una pantalla necesita `initialScrollIndex`, lo agrega). (g) `BottomSheet`: el
  arrastre va en la cabecera (asa + título), no en el contenido, que scrollea; cierra pasado un cuarto de la hoja
  (máx. 120 px) o con un tirón > 1000 px/s; el resorte al soltar (damping 28, stiffness 300, mass 1; ζ ≈ 0,8) no está
  en el mockup. Cierra con la misma curva al revés (como `FinalPlan`) y debajo lleva una «falda» de 80 px `surface`
  porque la curva se pasa del final y la despegaría del borde. Sin pie: abajo 16 + máx(12, inset) (28 del mockup);
  con `footer` (una `BottomActionBar`, que trae su inset) el contenido deja 16. `maxHeight` por defecto = ventana −
  inset superior − 24. El velo es un botón con `dismissLabel` («Mantener la reserva», «Cerrar sin guardar»), pero al
  ser hermano de un `aria-modal` VoiceOver no lo ve: la hoja cierra también con `onAccessibilityEscape`. Foco al
  título con `AccessibilityInfo.sendAccessibilityEvent(ref, 'focus')` (`setAccessibilityFocus` está deprecado) al
  terminar de subir; `aria-label` solo en web (en Android un `contentDescription` en el contenedor sería una parada
  más de TalkBack). Reduce motion: aparece y se va de una, sin fundido (lo pidió el encargo: «instant state change»;
  el fundido de 150 ms de D-a es solo del container transform). (h) **Snackbar sin animar**: el plan no se lo
  asigna a T3. Lo que dice el mockup, para quien lo tome: `frdSnack` 3,8 s con entrada en el 8 % (≈ 300 ms: opacidad 0
  y `translateY(20px)` → reposo) y salida en el último 12 % (≈ 460 ms hasta `translateY(10px)` y opacidad 0), curva
  enfática; el de Perfil 3,2 s con 10 % / 15 %. Candidata: T13 (primera pantalla con la hoja de cancelar + snackbar).
  (i) `advanceAnimationByTime` de Reanimated está deprecada en 4.7: `tests/support/reanimated.ts` suma
  `advanceTime(ms)` (`jest.advanceTimersByTime` dentro de `act`) y `animatedTransform(el, 'scale')`.
  Gotchas: (1) `jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled')` devuelve el MISMO `jest.fn` del preset y
  `jest.restoreAllMocks()` no deshace un `mockResolvedValue(true)`: el reduce motion se filtraba a las pruebas
  siguientes del archivo. `tests/support/reduce-motion.ts` (`enableReduceMotion`, `settleReduceMotion`) lo vuelve a
  `false` en un `afterEach`. (2) `getAnimatedStyle` de Reanimated revienta («reading '_isReanimatedSharedValue'») con
  arreglos de estilo anidados: de ahí el aplanado de `PressableScale`. (3) Un shared value escrito desde JS llega al
  estilo animado en el cuadro siguiente (avanzar 16 ms); escrito en un callback de gesto, al instante. (4)
  `scheduleOnRN` (implementación JS de worklets) usa `queueMicrotask`, que los temporizadores falsos de Jest también
  controlan: se vacía con `jest.advanceTimersByTime(0)`. (5) Los gestos de hooks con `testID` se registran en Jest:
  `fireGestureHandler(getByGestureTestId(id), eventos)` de `react-native-gesture-handler/jest-utils`; el primer evento
  ACTIVE es `onActivate`, los siguientes `onUpdate` y el END repite el último. (6) RNTL oculta a los hermanos de una
  vista `aria-modal` (como VoiceOver): el velo se busca con `includeHiddenElements`. Un contenedor con rol
  (`tablist`, `radiogroup`) no sale en `getByRole` si no es `accessible` (y no debe serlo: en iOS agruparía a sus
  hijos): se prueba el prop. (7) El primer cuadro de la hoja ya subió ~12 %: la curva `(.3,1.2,.5,1)` arranca empinada.
  Para T4 y T5: las tarjetas van envueltas en `PressableScale` (`scale="rail"` en carriles, `"list"` en listas); el
  ref de la foto para `openPlan`/`measureInWindow` va en un `View` interno, y `CompareToggle` como hermano, no
  anidado. Los carriles: `<Rail itemWidth={220} data renderItem keyExtractor />`. En listas virtualizadas, escalonar
  solo lo que se ve al llegar (una celda que se monta al hacer scroll también entra). La píldora activa de la barra
  (T4) con `LinearTransition` no se puede verificar en Jest (layout animation): con reduce motion pasarle
  `layout={undefined}` según `useReduceMotion()`; si hace falta probar el movimiento, el patrón medible es el del
  thumb del segmentado (ancho medido + `translateX` en un shared value).
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 121 suites, 1422
  pasan, 6 omitidos; antes de T3 eran 115/1356), sin intermitentes en 3 corridas seguidas, ~34 s. Sin emulador:
  «las hojas se abren y cierran con el resorte del mockup en Android e iOS» (Hecho de T3), el arrastre real, el back
  de Android, el teclado y TalkBack/VoiceOver quedan para la primera pantalla que use la hoja (T7/T9/T13/T18) y T21.
- L7 (T4, 2026-11-27; commits fa2d30a `useTabBarClearance`, 8781735 `FloatingTabBar` en `AppShell` (sale `BottomBar`),
  888e104 holgura en las 4 pestañas + aviso + bandeja de comparar). Qué quedó: `src/features/shell/use-tab-bar-clearance.ts`
  con `TAB_BAR_HEIGHT` (64), `TAB_BAR_INSET` (16), `TAB_BAR_BREATHING_ROOM` (32), las puras `tabBarBottomOffset(inset)`
  (= máx(16, inset)) y `tabBarClearance(alto, inset, aire = 32)`, y `useTabBarClearance(aire = 32)` =
  `useBottomTabBarHeight()` + separación + aire (112 sin zona segura, 130 con los 34 de un iPhone); fuera de `(tabs)`
  lanza (a propósito). `src/features/shell/components/FloatingTabBar.tsx` con `TABS` (orden de la marca, íconos
  `compass`/`storefront`/`file-text`/`user`) y `tabLayoutTransition(reduceMotion)`; `AppShell` la usa como `tabBar`
  y conserva `NAVIGATOR_ORDER` (index, perfil, agencias, reservas). La barra es la píldora misma (`testID="tab-bar"`,
  `tablist`; antes `bottom-bar`/`navigation-bar`): absoluta, left/right 16, bottom `tabBarBottomOffset(insets.bottom)`,
  64, radio 32, `surface` + `theme.shadows.tabBar`; pestañas `AnimatedPressable` de 48 (radio 24, mínimo 52, padding
  18 activa / 14 inactiva, separación 8), activa `mint` con ícono 21 y etiqueta `TypeScale.tabLabel` en `onMint`,
  inactivas solo ícono `muted` con `accessibilityLabel`; `tabPress` como antes (la activa emite y no navega; si
  alguien lo cancela, no navega). Informa su alto en `onLayout` con `BottomTabBarHeightCallbackContext`.
  Decisiones y desvíos: (a) `screenOptions.tabBarStyle: { height: 64 }` solo para el primer cuadro: `BottomTabView`
  arranca su estado con `getTabBarHeight`, que devuelve `tabBarStyle.height` si es número y si no 49 + inset; sin
  esto la holgura saltaba de 97 a 112 al medir (el `tabBar` propio no lee `tabBarStyle`). (b) Sin padding vertical:
  64 de alto con `alignItems: 'center'` (8 en claro, 7 en oscuro); con el `padding: 8` del mockup, el borde de 1 px
  de la sombra oscura dejaba 46 para pestañas de 48. (c) Transición: el mockup no anima la barra; va
  `LinearTransition` en CADA pestaña (la activa crece y las demás se corren) con el token del thumb del segmentado
  (420 ms `(.3,1.25,.5,1)`, `Timings.segmented`), una sola instancia de módulo (un builder nuevo por render
  re-registra la animación) y `overflow: hidden` en la píldora para que la etiqueta, que ya mide lo final, se vaya
  descubriendo. Con reduce motion `layout={undefined}`; el builder queda con `ReduceMotion.System` (D-h). Sin escala
  al presionar (el mockup no la define y la barra vieja tampoco tenía). (d) Más allá de «las listas» hubo que mover
  dos cosas que la barra flotante tapaba: el aviso (`SnackbarHost aboveBottomBar` → `bottomOffset`; las pestañas
  pasan la holgura: 112 = `.fpf-snack{bottom:112px}` de `FinalPerfil`; sin pestañas sigue 20 + inset) y la bandeja
  de comparar de Explorar, que ahora se extiende por debajo de la barra (`barOverlap = useTabBarClearance(0)` = 80,
  su contenido queda encima) y, mientras está abierta, la lista no deja holgura (la separa la bandeja). T7 la rehace
  flotando sobre la barra. (e) Holgura: Reservas y Perfil cambian su `paddingBottom: 24` por la holgura; Explorar y
  Agencias la suman al contenedor del scroll y conservan el 24 interno de `AppInsets` (un poco más de 112 hasta T7 y
  T15). Los `EmptyState` centrados de Reservas no están en un scroll y no se tocaron. (f) La barra no se esconde con
  el teclado (`tabBarHideOnKeyboard` es de la barra por defecto; la vieja, en el flujo, tampoco): T7 decide para el
  buscador. (g) `theme.components.navigationBar` (capa Material) ya no lo usa nadie en `src`: lo borra T20.
  Gotchas: (1) El `layout` de un componente animado de Reanimated llega al elemento anfitrión en RNTL
  (`getByRole('tab').props.layout`): así se prueba que cada pestaña lleva la transición y que con reduce motion no.
  (2) `useReduceMotion` es un almacén con una consulta por suscripción: dos `render` en la misma prueba comparten el
  valor ya resuelto, así que `enableReduceMotion()` va antes del PRIMER montaje (una prueba aparte). (3) Con
  `expo-router/testing-library` `onLayout` nunca se dispara: el alto que ven las páginas es el de `tabBarStyle` y la
  actualización se prueba con `fireEvent(bar, 'layout', …)`. (4) Las vistas de pestaña se montan sueltas en sus
  pruebas: `renderScreen` ahora envuelve en `BottomTabBarHeightContext.Provider` con 64 (a las demás pantallas no les
  cambia nada); con `renderWithTheme` hay que darlo a mano. (5) `npx tsc --noEmit | tail && echo OK` esconde el código
  de salida de tsc: se mira `$?`. (6) Las props del `tabBar` del fork de expo-router son `{ state, descriptors,
  emitter, navigateToTab, insets }` (`emitter.emit` devuelve el evento con `defaultPrevented`), no las de React
  Navigation.
  Para T5 en adelante: toda lista nueva de una pestaña (T7 Explorar, T13 Reservas, T15 Agencias, T18 Perfil) termina
  con `paddingBottom: useTabBarClearance()` y su aviso con `<SnackbarHost bottomOffset={clearance} />`; lo que se
  apoye sobre la barra usa `useTabBarClearance(0)`. Las pantallas que se apilan encima de las pestañas (ficha,
  checkout, listas de T8) no tienen barra y no lo usan (lanzaría). T10: la ficha como `transparentModal` deja montadas
  las pestañas debajo, barra incluida, así que durante el container transform la barra se ve bajo el velo.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 122 suites + 1
  omitida, 1448 pasan, 6 omitidos; antes de T4 eran 1422), sin intermitentes en 3 corridas seguidas, ~35 s. Sin
  emulador ni web: la sombra en Android, la transición real de la píldora, Manrope en la etiqueta, la zona segura de
  cada dispositivo y TalkBack/VoiceOver sobre la barra quedan para la primera corrida en el dev build (T21).
- L8 (T5, 2026-11-27; commits bd3ae33 `openPlan`, 15f838b piezas (foto, puntaje, insignias, `CompareToggle`), 27474ad
  `PlanRailCard`/`PlanWideCard`/`PlanCompactCard`, d6446b7 `PlanListCard`/`CategoryTile`). Qué quedó:
  `src/features/plan/open-plan.ts` con `openPlan(router, planId, photo?)` (push a `AppRoutes.plan(id)`; en T5 la foto no
  se usa), `useOpenPlan()` (con el router de la pantalla) y el tipo `PlanPhotoRef`. En `src/ui/components/plan/` (se
  importa de `@/ui/components/plan`, NO del índice general): `PlanRailCard({ plan, variant: 'catalog' | 'agency' =
  'catalog', departure? })` (220; foto 260 con «N cupos», o 240 sin insignia y solo la duración en la agencia),
  `PlanWideCard({ plan, badge: 'verified' | 'rating', isCompared, onToggleCompare })` (296, foto 278 × 156),
  `PlanCompactCard({ plan })` (296 × 104, miniatura 88), `PlanListCard({ plan, variant, departure?, isCompared,
  onToggleCompare })` (ancho completo, foto 168 con «dom, 29 nov: 22 cupos»), `CategoryTile({ category, photo,
  onPress(category) })` (140 × 100, velo `categoryScrim`), `CompareToggle({ selected, onPress })` (40 de vidrio); las
  piezas `PlanPhoto`, `PlanRating` (`card`/`rail`/`list`), `NewPlanBadge`, `SpotsBadge`, `RntBadge`, `RatingBadge`,
  `ON_PHOTO`; y los textos puros de `plan-card-text.ts`: `cardPrice` (= `noLineBreaks(formatCOP)`, «$ 475.000» con
  U+00A0), `ratingLabel` («4.5 (6)» o null), `spotsLabel` («1 cupo»/«22 cupos»), `departureSpotsLabel`,
  `placeAndDuration` («Guatapé, 2 días / 1 noche») y `durationAndPlace` («Medio día, Guatapé»). Anchos para el
  `itemWidth` de `Rail`: `PLAN_RAIL_CARD_WIDTH` 220, `PLAN_WIDE_CARD_WIDTH` 296, `PLAN_COMPACT_CARD_WIDTH` 296,
  `CATEGORY_TILE_WIDTH` 140.
  Decisiones y desvíos: (a) **No se borraron `features/catalog/components/PlanCard.tsx` ni `ui/components/plan/Plan.tsx`**
  aunque T5 dice que las tarjetas nuevas «los reemplazan»: `PlanCard` lo usan `CatalogView` (T7) y `AgencyContent`
  (T15), y `VerifiedBadge`, `CancellationCard` e `ItineraryStepRow` de `Plan.tsx` los usan la ficha (T9), el detalle de
  reserva (T14) y las agencias (T15); borrarlos era migrar esas pantallas. Cada tarea los suelta al migrar y T20 borra
  lo que quede (como `Appear` en T3); igual `PlanScore` y `PriceText`. (b) `openPlan` recibe el router, como
  `safeGoBack`/`goTo` (pura, se prueba sin montar), y las tarjetas usan `useOpenPlan()`. Las tarjetas viven en `src/ui`
  pero importan `@/features/plan/open-plan` (único caso ui → features, lo pide el plan): por eso no se reexportan en
  `@/ui/components` (casi toda la app importa ese índice) sino en `@/ui/components/plan`, y `open-plan.ts` toma
  `AppRoutes` de `@/router/routes` y no del índice `@/router` (el guard depende de `features/legal`). (c) El ref de la
  foto va en un `View` interno con `collapsable={false}` (Android aplana los `View` sin estilo y `measureInWindow` no
  tendría nodo) y se tipa `ComponentRef<typeof View>`: en RN 0.88 `View` es una función y `useRef<View>` no compila.
  (d) `CompareToggle`: el mockup solo dibuja «Agregar a comparar» (40, `glassButton`, flechas 18 `ink` = `compare` de
  MCI); elegido va en `brand` con un check `onBrand`, se llama «Quitar de comparar» y anuncia `selected` (el
  `aria-pressed`, como los chips de T2). Presionado: opacidad .8 como `IconButton` (el mockup no le da escala). Es
  HERMANO del botón de la tarjeta (L16 de la migración) y no se achica con ella, como en el mockup. La tarjeta vieja
  decía «Agregar al comparador»/«Quitar del comparador»; las pruebas de catálogo y agencias lo buscan por ese nombre y
  cambian al migrar (T7, T15). (e) `PlanListCard` admite `onToggleCompare` aunque `FinalPlanesAgencia` no tiene
  comparar: los resultados de Explorar (T7) usan esta tarjeta y no pueden perder el comparador; la agencia no lo pasa.
  Con `variant="catalog"` dice «{lugar}, {duración}» (en resultados el destino importa); `agency`, solo la duración,
  como el mockup. (f) Cada texto como su mockup: carril y ancha «Guatapé, 2 días / 1 noche» (duración en minúscula),
  compacta «Medio día, Guatapé» (`FinalExplorar` pone la duración primero y tal cual), ancha de «Lo más reservado» con
  el lugar solo y el puntaje al lado. «1 cupo» en singular (la vieja decía «1 cupos»). Puntaje con `toFixed(1)`; sin
  reseñas, «Nueva» en una píldora menta (`StatusPill` `available` chica): el mockup no dibuja ese caso. La estrella es
  `star` llena (MCI) en `brand`, no el oro de `DiversoColors`. (g) «Verificada RNT» solo si `plan.agency?.isVerified`
  (verificada y RNT vigente: la sección lo asume, la tarjeta no). Las píldoras blancas del mockup (cupos, puntaje) son
  `surface` (oscura en oscuro, como `glassButton`) con `onMint`/`ink`; el texto sobre `photoBadge` es `ON_PHOTO`
  (#FFFFFF en los dos modos, como `photoBadge`; la paleta no tiene ese token). El velo de `CategoryTile` termina en
  `photoBadge`. (h) Títulos: carril máx. 2 líneas (el mockup no recorta, pero así un título largo no desalinea el
  carril), ancha 2 líneas en un alto fijo de 42 (el `height: 42px` del mockup), compacta máx. 2, lista sin límite;
  precios en una línea (`white-space: nowrap`). (i) La miniatura de 88 de la compacta no entra en 104 − 2 × 8 − 2 = 86:
  como en el CSS, sobresale 1 por lado dentro del relleno y la tarjeta mide 104; su radio 18 es constante local (en S2
  es el de los campos). (j) `PlanPhoto` llena su marco (el marco pone medidas, radio y `overflow: hidden`); sin foto o
  si falla, el emoji de la categoría sobre `mint`; el fallo se recuerda por URL (otra foto se vuelve a intentar);
  `recyclingKey` = id del plan. (k) `memo` en todas las tarjetas (`CatalogView` hoy no pasa por React Compiler): sus
  callbacks deben ser estables (`toggleCompare` del VM ya es `useCallback`).
  Gotchas: (1) El mock de `expo-image` en Jest normaliza `source` a una lista (`[{ uri }]`) y su `onError` pasa por
  `withDeprecatedNativeEvent`, que pide `fireEvent(img, 'error', { nativeEvent: { error } })`; con `{ error }` revienta
  («defineProperty called on non-object»). (2) En RNTL 14 (`test-renderer`) el ref de un `View` es la instancia del mock
  de RN (clase con `props` y `measureInWindow`), no el elemento de `getByTestId`: se compara `ref.current.props.testID`.
  (3) `jest.mock('@/features/plan/open-plan', …)` con `useOpenPlan: () => mockOpenPlan` deja ver qué le pasa la tarjeta
  a `openPlan`; la navegación real se prueba aparte (`open-plan.test.tsx` monta una tarjeta con `fakeRouter`). (4) Volvió
  el gotcha 9 de L4: backticks dentro de un `node -e` de bash rompieron un reemplazo; se rehízo con la herramienta de
  archivos.
  Para T6/T7 (y T8, T10, T15): «Para este fin de semana» = `<Rail itemWidth={PLAN_RAIL_CARD_WIDTH} … />` con
  `<PlanRailCard plan departure />`: T6 debería dar en cada ítem la salida del fin de semana (sin `departure` la
  tarjeta usa la próxima reservable con el reloj real, `plan.availableDates`). «Lo más reservado» `PlanWideCard
  badge="verified"` y «Mejor calificados» `badge="rating"`, los dos con `isCompared={vm.isComparing(p)}` y
  `onToggleCompare={vm.toggleCompare}`; «En pocas horas» `PlanCompactCard`; categorías `CategoryTile` con la foto del
  mejor calificado y un `onPress` estable que elige el chip; resultados y `/planes/[seccion]` `PlanListCard` (con
  comparar), `/agencia/[id]/planes` `PlanListCard variant="agency"`, carril de la agencia `PlanRailCard
  variant="agency"`. Ninguna pantalla usa aún las tarjetas nuevas. T10 solo toca `openPlan`: las tarjetas ya le pasan
  la foto.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 128 suites + 1 omitida,
  1518 pasan, 6 omitidos; antes de T5 eran 122/1448), sin intermitentes en 4 corridas seguidas, ~34 s. Sin emulador ni
  web: las medidas están en las pruebas (220 × 260/240, 296 con foto 278 × 156, 296 × 104 con 88, 140 × 100), pero el
  corte real de los títulos con Manrope, el degradado `backgroundImage` en Android, la carga real de expo-image y
  TalkBack/VoiceOver sobre las tarjetas quedan para T7 (primera pantalla que las usa) y T21.
- L9 (T6, 2026-11-27; commit cdf1d25). Qué quedó: `src/features/catalog/catalog-sections.ts` con
  `buildCatalogSections(plans, now)` → `CatalogSection[]` (`PlanSection { key, title, subtitle, entries, rail }` con
  `entries: SectionEntry { plan, departure? }[]` ya ordenadas y `rail` = las primeras `SECTION_RAIL_LIMIT` (10), o
  `CategoriesSection { key: 'categories', title, tiles: { category, photo }[] }`), `sectionSubtitle(key, entries, now)`,
  `weekendDays(now)` y `findPlanSection(sections, key)` (para T8). En `src/router/routes.ts` (y su índice):
  `PLAN_SECTION_SLUGS` (`weekend` → `fin-de-semana`, `mostBooked` → `mas-reservados`, `shortTrips` → `pocas-horas`,
  `topRated` → `mejor-calificados`), `type PlanSectionKey`, `planSectionFromSlug(slug)` (null si no es una) y
  `AppRoutes.planSection(key)` / `AppRoutes.planSectionPattern` (`/planes/:seccion`). Reglas tal cual D-e (y OK-6:
  «Lo más reservado» por `reviewsCount`); secciones en el orden del mockup y las vacías fuera.
  Decisiones y desvíos: (a) «Solo cuentan las salidas reservables» vale para TODAS las secciones: un plan sin ninguna
  salida reservable (agotado, ya salido o sin fechas) no entra en ninguna, porque no se podría reservar desde el
  carril. Consecuencia para T7: hay catálogos con planes y sin secciones (ver L10). (b) El subtítulo del fin de semana
  mira TODAS las salidas reservables del sábado y domingo de los planes de la sección, no solo la primera de cada uno
  (un plan que sale los dos días dice «sábado 28 y domingo 29»). (c) Orden del fin de semana: por el DÍA de la primera
  salida del finde (no la hora) y luego calificación; los empates conservan el orden del servidor (`sort` estable).
  (d) La foto del mosaico es la del mejor calificado de la categoría QUE TENGA foto (si el mejor no tiene, la del
  siguiente; sin ninguna, null y el mosaico pinta el emoji). (e) «5 estrellas en reseñas verificadas» si todos dan
  «5.0» con `toFixed(1)` (como el puntaje de las tarjetas), o sea desde 4.95. (f) La clave de sección vive en
  `routes.ts` (el slug es contrato de URL) y `catalog-sections.ts` la reexporta: así el router no importa de
  `features`; `catalog-sections` la toma de `@/router/routes` y no del índice (que trae el guard), como `open-plan`.
  Gotchas: (1) Jest corre con la zona del equipo (`America/Bogota` en este): las pruebas usan `localDate` para los
  días y `utcDate(h + 5)` para «las h en Bogotá», y se corrieron también con `TZ=UTC`, `Asia/Tokyo` y
  `America/Los_Angeles` (verde). (2) `todayInBogota(now)` devuelve la medianoche LOCAL del día de Bogotá: comparar con
  `isSameDay` contra `PlanDate.date` (también medianoche local) y sacar el día de la semana con `getDay()` es
  coherente en cualquier zona. Prueba aparte: con el reloj del dispositivo en 2031 (temporizadores falsos) el
  resultado no cambia.
  Para T8: `/planes/[seccion]` = `planSectionFromSlug(param)` (null → 404) y luego
  `findPlanSection(buildCatalogSections(plans, now), key)`; una sección válida sin planes hoy da null (decidir entre
  «Sin resultados» y 404; lo natural es la lista vacía). Los ítems del fin de semana traen su `departure`.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde (129 suites + 1 omitida, 1543 pasan, 6 omitidos;
  antes 1518), sin intermitentes.
- L10 (T7, 2026-11-27; commits 1d225f0 view model, 502ee17 hoja de Filtros, 9b0d9af vista de Explorar). Qué quedó:
  `useCatalogViewModel({ catalog, clock? })` suma `sections` (memo sobre los planes y el reloj de la última carga
  correcta), `mode: 'sections' | 'results'`, `compareIds`, `selectCategory(c)` (elige exactamente esa; si ya estaba no
  consulta) y `cycleSort()` (Mejor calificados → Menor precio → Mayor precio; `newest` vuelve a calificación); el resto
  igual. En `src/features/catalog/components/`: `SearchBar` (`surface` 52/50 con borde `borderStrong` y foco de la marca
  con halo, o `filled` 48; ✕ «Borrar búsqueda» con `onClear`), `FiltersButton` (círculo `tonal` 52, insignia de la
  marca con la cantidad), `FiltersSheet` sobre `BottomSheet`, `DatePicker` (ahora una hoja `dateSheet`), `PriceSlider`
  restilado, `CategoryChips` («Todos» + categorías; `categories` y `size` para T8), `ActiveFilterChips`,
  `CatalogSections` y `CatalogResults` (los dos `memo`), `ResultsToolbar` (+ `SORT_LABELS`, `planCountLabel`),
  `CatalogSkeleton` y `CompareTray`/`AnimatedCompareTray` flotante (`COMPARE_TRAY_GAP`). En `src/ui/components`:
  `StatusMessage` (vacío/error Niebla: círculo `tonal` 56, título 17/800, mensaje 14/500/21) y el ícono
  `chevron-left`. Salen `CategoryChip.tsx` y `ResultsSkeleton.tsx`.
  Decisiones y desvíos: (a) «Ver todos» navega a `AppRoutes.planSection(key)` (`/planes/{slug}`) como dice T7; la ruta
  la crea T8, así que hasta entonces cae en `+not-found`. Su nombre accesible es «Ver todos: {título}» (hay cuatro en
  la pantalla). (b) El modo sale del texto ENVIADO (`searchedText`, normalizado con `normalizeSearch`: espacios o
  comodines solos no cuentan), no del que se va escribiendo: escribir no cambia la pantalla, igual que no busca. (c)
  Con planes pero sin ninguna sección (ninguno reservable, L9 a) Explorar los lista como resultados en vez de quedar
  vacío. (d) La cabecera scrollea con el contenido (mockup) y un velo fijo `background` del alto del inset superior
  tapa la barra de estado (antes el título iba en `TopBar` para eso); arriba `inset + 8` (los 54 del mockup = 47 + 7).
  La prueba de `score-and-headers` para Explorar se reescribió con esa regla. (e) Tirar para actualizar ya no muestra
  el esqueleto: queda lo que se ve con el spinner de la marca. `refresh` usa `.finally()` y no `try/finally`, así la
  vista puede pasar por React Compiler; el VM sigue con `try/finally` (no compila) y lo estable va con
  `useCallback`/`useMemo`; `CatalogSections`/`CatalogResults` son `memo` con esas props, y `search.test` ahora mide
  que una tecla no re-pinte ni la lista ni las tarjetas de un carril. (f) En pantallas > 640 los resultados siguen en
  la rejilla de antes (`Grid` + `gridMetrics`): no se pierde la vista ancha de web. Por eso y porque `AgencyContent` y
  `AgenciesView` lo usan, **`Grid.tsx` no se borró** (T7 dice «sale»); tampoco `PlanCard.tsx` (agencias): T15/T20.
  (g) Filtros: el botón se llama «Filtros» (mockup; el orden pasó a la barra de resultados), la insignia es de la
  marca y oculta al lector (la cantidad va como `accessibilityValue` «2 activos»); el velo se llama «Cerrar filtros»
  y arriba va «Cerrar» (44 sobre `background`); los títulos de sección son encabezados; la fecha lleva borde de la
  marca solo si hay una elegida y «Quitar fecha» es el cuadrado de 54 del mockup; el precio va arriba a la derecha
  (16/800, marca) y los extremos «$ 50.000» / «Sin límite» debajo del deslizador (decorativos); el deslizador perdió
  las marcas y la burbuja (el mockup es un `range` simple). Destino: `SearchBar` relleno con etiqueta accesible
  «Buscar destino» (el texto de ayuda sigue «Buscar destino…»), filtro con `normalizeSearch` (antes solo sin
  mayúsculas; ahora también sin tildes), filas de 48 con divisor, 800/600 y check de la marca. El borrador se
  reinicia desde los filtros activos en cada apertura (estado derivado en el render que la abre), porque la hoja
  queda montada mientras sale. (h) El calendario conserva sus textos («Seleccionar fecha», «Cancelar», «Aceptar»,
  «Mes anterior/siguiente») en su propia hoja anidada DENTRO del contenido de Filtros (un `Modal` dentro del otro:
  en iOS se presenta desde el primero); subtítulo = el día elegido. (i) Los chips de filtros activos se conservan (el
  mockup es el estado sin filtros): píldoras `mint` con «Quitar filtro: {texto}». (j) La bandeja de comparar no tiene
  mockup: tarjeta flotante Niebla (`surface`, radio 24, borde `border` + sombra `floating`) a 16 de los lados y 12
  sobre la barra (`useTabBarClearance(0) + 12`); la lista suma su alto medido + 12 a la holgura; entra y sale en
  220 ms con la enfática subiendo 16 px (Reanimated, ya no `Animated` de RN) y con reduce motion de una. Textos y
  límites iguales («Elige al menos 2 planes», «Máximo 3 planes», «Comparar (n)»). (k) El orden se anuncia «Orden:
  {nombre}». (l) La barra de pestañas NO se esconde con el teclado (L7 f): el buscador está arriba y es el default de
  React Navigation (`tabBarHideOnKeyboard: false`); revisar en el dispositivo (T21). (m) Colibrí: `DiversoLogo` 32
  teñido de la marca. (n) Tocar un mosaico de categoría lleva el scroll arriba (sin animar con reduce motion).
  Gotchas: (1) `BottomSheet` deja su contenido montado mientras sale: en pruebas con relojes reales una hoja «cerrada»
  sigue en el árbol (textos duplicados). Las pruebas de Filtros y Explorar usan temporizadores falsos y avanzan 600
  ms tras abrir o cerrar (`settle`). (2) RNTL esconde un elemento con `accessibilityElementsHidden` en sí mismo
  (esqueleto, insignia, extremos del precio): se buscan con `includeHiddenElements`. (3) `toHaveTextContent('X')` es
  exacto y un `Button` con ícono suma el carácter del glifo: usar `/X$/`. (4) En oscuro los tokens de sombra traen
  `borderWidth`/`borderColor`: un elemento con borde propio (anillo del pulgar, bandeja) toma solo su `boxShadow`.
  (5) El mock de los íconos pone el color en `style`, no en `props.color`. (6) RNTL esconde por HERMANOS de un
  `aria-modal`: la hoja anidada del calendario no tapa el contenido de Filtros. (7) Con reduce motion un valor
  escrito desde JS llega al estilo animado en el cuadro siguiente: avanzar 16 ms. (8) Volvió el CRLF de L5 gotcha 5:
  reemplazos con `node -e` sobre archivos tocados con la herramienta de archivos no encuentran el texto.
  Para T8: se reusan `SearchBar` (`surface`, `height={50}`, «Buscar en sus planes…»), `FiltersButton` (`size={50}`),
  `FiltersSheet`, `CategoryChips` (`categories` = las presentes, `size="small"`), `ResultsToolbar` (cantidad + orden;
  ojo: en Explorar el orden lo hace el servidor, en `FinalPlanesAgencia` es local), `StatusMessage` («Sin
  resultados» / «Prueba con otro nombre o quita algunos filtros.»), `normalizeSearch` para el texto y
  `findPlanSection` (L9). `CatalogResults` está atado al comparador y a la rejilla: se puede reusar o componer con
  `PlanListCard`. La lista de una sección debe dar a cada ítem del fin de semana su `departure`.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 132 suites + 1
  omitida, 1610 pasan, 6 omitidos; antes de T7 eran 1543), sin intermitentes en 3 corridas seguidas, ~45 s, sin
  avisos de `act`. Sin emulador ni web: el snap real de los carriles, el corte de títulos con Manrope, la bandeja
  sobre la barra con zona segura, la hoja anidada en iOS, teclado + barra y TalkBack/VoiceOver en Explorar y Filtros
  quedan para T21.
- L11 (T8, 2026-11-27; commits e25a3e0 filtros y orden en cliente compartidos, 3ce2182 `PlanCardList` compartida, 2565502
  view model, 04edb86 vista, 72aec9e rutas). Qué quedó: `src/features/catalog/plan-filters.ts` con `SheetFilters`,
  `PlanQuery` + `NO_PLAN_QUERY`, `countActiveFilters` (ahora también la usa el VM de Explorar), `matchesPlanQuery(plan,
  query, now)` (el mismo criterio que `catalog.search` en el servidor: texto con `normalizeSearch` sobre título, destino y
  resumen como `plans.busqueda` de 0011; categoría; destino exacto; precio máximo inclusive; fecha = una salida
  reservable ese día con `hasDepartureOn(día, now)`), `SORT_LABELS` (se mudó desde `ResultsToolbar`), `PlanListSort`
  (`featured | priceAsc | priceDesc`), `nextPlanListSort` y `sortEntries` (estable, no muta). `components/PlanCardList`
  (`entries: SectionEntry[]`, `variant`, comparar opcional, `gridWidth`, `animationKey`; las 6 primeras en `Appear`
  `list`, `testID` `plan-list-item-{id}`); `CatalogResults` la usa y `ResultsToolbar` recibe `sortLabel` en vez de
  `sort`. `sectionTitle(key)` en `catalog-sections.ts`. `view-models/usePlanListViewModel({ catalog, scope, clock? })`
  con `PlanListScope = { kind: 'agency', agencyId } | { kind: 'section', section }`: `title` («Planes publicados» o el
  de la sección), `subtitle` (nombre de la agencia o subtítulo calculado; null mientras no se sabe), `entries` (filtradas
  y ordenadas), `total`, `categories` (solo las presentes, en el orden de `ExperienceCategory`), `destinations` (los de
  la lista), `sortLabel`, `activeFilterCount`, `notFound`, `load`, `setText`, `toggleCategory`, `cycleSort`,
  `applyFilters`, `setDestination`/`setMaxPrice`/`setDate`, `clearFilters`. `views/PlanListView({ scope })`
  (`screen-PlanListView`). Rutas: `src/app/planes/[seccion].tsx`, `src/app/agencia/[id]/planes.tsx` y
  `agencia/[id].tsx` → `agencia/[id]/index.tsx` (misma URL, `git mv`); `AppRoutes.agencyPlans(id)` +
  `agencyPlansPattern`. Las dos rutas pasan por el guard sin tocar nada (`routeLocation` ya quita `index`).
  Decisiones y desvíos: (a) **Primer orden = el de origen** (`featured`), no siempre «Mejor calificados»: la agencia
  llega por calificación (se reordena en el cliente, estable, para que el botón no mienta si el servidor cambia),
  «En pocas horas» y «Mejor calificados» ya están por calificación y se llaman así; «Para este fin de semana» se llama
  «Próxima salida» y «Lo más reservado» «Más reservados», en el orden de su carril. Después, Menor precio → Mayor
  precio → vuelta. Así «Ver todos» sigue donde termina el carril (mismos primeros planes); reordenar esas dos por
  calificación perdía el criterio de la sección (mezclaba sábado y domingo, o los más reseñados). Agencia y 2 de 4
  secciones quedan idénticas al plan. (b) **El buscador filtra al escribir** (como el script del mockup) porque los
  planes ya están en memoria; en Explorar sigue «al enviar» (va al servidor). Busca en título, destino y resumen (como
  la columna del servidor), no solo en el título como el script del mockup, para que dé lo mismo que Explorar.
  Placeholder «Buscar en sus planes…» y etiqueta «Buscar en los planes de la agencia» (mockup); en una sección,
  «Buscar en estos planes…» / «Buscar en estos planes» («sus» no tiene a quién referirse). (c) Filtros: la misma hoja de
  T7, pero los destinos son los de la lista (sin otra consulta a `destinations()`, que ofrecería destinos que dejan la
  lista vacía). Los chips de filtros activos de T7 también van aquí. Nada de esto vuelve a consultar. (d) Se re-anima
  (re-escalona) al cambiar el chip, los filtros o el orden (el `flip` del mockup: chip y orden), NO al escribir: un
  `animationKey` explícito en vez de los ids (Explorar sigue con orden + ids). (e) Vacíos: sin coincidencias, «Sin
  resultados» / «Prueba con otro nombre o quita algunos filtros.» con la cantidad en «0 planes» (mockup); una sección
  válida que hoy no tiene planes NO es 404 (L9): «Sin planes por ahora» / «Cuando haya planes disponibles, los verás
  aquí.», sin buscador, chips ni cantidad (no hay qué filtrar), con el título de la sección y sin subtítulo (el
  calculado no tiene sentido vacío: «5 estrellas…» con `every` de una lista vacía); una agencia que no existe, «Agencia
  no disponible» (el texto de su página). Error: «Sin conexión» + «Reintentar», como Explorar. (f) `/planes/x`: la
  ruta `[seccion]` coincide igual, así que la 404 la pinta la propia ruta con `NotFoundView` (mismo texto y ubicación
  que `+not-found`) antes de montar la vista: no consulta nada. Por eso «sección inexistente → 404» se prueba en las
  rutas y no en el VM (el VM recibe una `PlanSectionKey`, nunca un slug). (g) **Sin comparar en las listas** (L8 decía
  «`/planes/[seccion]` con comparar»): el mockup no lo trae y sin bandeja no sirve; con bandeja, la selección tendría
  que ser la MISMA de Explorar (si no, al volver se pierde) y la bandeja vive sobre la barra de pestañas, que aquí no
  hay. Queda para T11 (comparador): una selección compartida entre pantallas, como `plans-to-compare.ts`.
  `PlanCardList` ya acepta `compareIds`/`onToggleCompare`. (h) Al recargar se sueltan el chip y el destino que ya no
  tengan planes (dejarían la lista vacía sin chip para quitarlo); texto, precio, fecha y orden se conservan. El reloj
  del filtro de fecha es el de la última carga (`loadedAt`), igual que las secciones. (i) Cabecera FIJA (como el mockup,
  que solo scrollea la lista desde y = 264): `ScreenHeader` con subtítulo, buscador a 12 del renglón de 52 (16 del
  botón), chips 38 a 14 del buscador con 8 entre chips (`CategoryChips` ahora pone 8 en `small` y 12 en `regular`),
  cantidad + orden a 12, la lista 6 más abajo con 14 entre tarjetas y 40 + zona segura al final; sin barra de pestañas
  (no usa `useTabBarClearance`, lanzaría). Tirar para actualizar en la lista; rejilla en pantallas > 640 como Explorar.
  `keyboardDismissMode="on-drag"`. (j) Lo compartido con Explorar, en vez de copiarlo: `countActiveFilters`,
  `SORT_LABELS`, la hoja y el botón de filtros, los chips, la barra de cantidad/orden, el esqueleto de resultados,
  `StatusMessage` y `PlanCardList`. El `NEXT_SORT` de Explorar NO se unificó: allá el orden es un `CatalogSort` que va
  al servidor y aquí es local con el `featured`. (k) **El link desde la página de la agencia queda para T15**: hoy
  `AgencyView` es la página vieja (`AgencyContent` con `Grid` + `PlanCard`) y no tiene carril ni «Ver todos»;
  `AppRoutes.agencyPlans(id)` ya existe para que T15 lo use. «Ver todos» de Explorar ya llega (antes caía en 404). (l)
  «Atrás vuelve a la posición del carril»: Explorar queda montada debajo del push del Stack, así que conserva su scroll;
  en Jest se prueba que «Volver» regresa a `/` con Explorar montada (la posición no se puede medir allí). Abierta en
  frío, «Volver» va a `/agencia/{id}` o a `/`.
  Gotchas: (1) El hook de la ruta `[seccion]` (`useLocation`) va ANTES del `return` de la 404 (reglas de hooks). (2) La
  ruta arma un `scope` nuevo en cada render: el VM depende de sus valores (`agencyId`, `section`) y no del objeto, si no
  `load` cambiaría en cada render y el `useEffect` cargaría en bucle. (3) `sectionSubtitle('topRated', [])` da «5
  estrellas…» (`every` vacío es true): por eso una sección vacía va sin subtítulo. (4) `.expo/types/router.d.ts` (rutas
  tipadas, ignorado por git) no conoce las rutas nuevas hasta que Metro lo regenere: todo pasa por `AppRoutes` y
  `safeGoBack`/`as Href`, y `tsc` quedó limpio igual. (5) «En pocas horas» con los planes del mockup es solo «El Peñol»
  (el de parapente dura 12 h en el doble): una expectativa mal armada en el primer borrador del test del VM.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 136 suites + 1 omitida,
  1689 pasan, 6 omitidos; antes de T8 eran 132 suites y 1611), sin intermitentes en 2 corridas seguidas, ~57 s. Pruebas
  nuevas: `plan-filters.test.ts` (18), `PlanCardList.test.tsx` (7), `plan-list-view-model.test.ts` (22),
  `plan-list.test.tsx` (20), y en `catalog-routes.test.tsx` (`/agencia/a1/planes`, `/agencia/a1` sigue en `AgencyView`,
  los 4 slugs, `/planes/x` → 404 sin consultar, guard sin sesión, Explorar → «Ver todos» → «Volver» → Explorar),
  `startup.test.tsx` (las dos rutas en la tabla) y `routes.test.ts`. Sin emulador ni web (no se tocó el emulador ni se
  levantó otro Metro): la comparación visual contra `FinalPlanesAgencia` en claro y oscuro, el teclado sobre la lista,
  el tirar para actualizar y TalkBack/VoiceOver quedan para la primera corrida en el dev build (Fast Refresh en el Metro
  de 8083) y T21.
- L12 (T9, 2026-11-27; commits c86b92c opciones de fecha, 48bdc92 estado de la hoja en el VM, 3b56282 selección para
  comparar compartida, fa9fb2b `DateSheet`, 5d4ffc5 barra con la fecha elegida + hoja (sobre el diseño viejo), 2079457
  ficha como hoja sobre la foto; corrección tras medir en el emulador: e8a77ac la foto scrollea con la hoja, 708a250 la
  fecha larga de la barra en hasta 2 líneas, a10277f íconos claros de la barra de estado sobre la foto). Qué quedó: `src/features/plan/date-options.ts` con `FEW_SPOTS` (8), `SpotsTone` +
  `spotsTone`, `dateSpotsLabel` («22 cupos», «Últimos 8 cupos», «Último cupo», «Agotado»), `longDateLabel` («Domingo 29 de
  noviembre»), `DateOption { date, selectable, tone, spotsLabel, longLabel, month: 'NOV', weekday: 'DOM', day }` +
  `dateOption(planDate)`, `DateMonthGroup { key: '2026-11', label: 'Noviembre 2026', options }` + `dateGroups(plan, now)`
  y `confirmDateLabel(pendiente, elegida)` («Mantener esta fecha» / «Elegir domingo 29 de noviembre»).
  `usePlanDetailViewModel` suma `dateGroups`, `dateSheetOpen`, `pendingDate`, `confirmLabel`, `openDateSheet`,
  `pickDate`, `confirmDate` y `closeDateSheet` (`selectDate`, `dates` y `selectedDate` siguen; recargar cierra la hoja).
  `src/features/catalog/compare-selection.ts`: `compareSelection()`, `isCompared(id)`, `toggleCompared(plan)` (false si
  está llena), `keepComparedIn(planes)`, `clearCompared()` y `useCompareSelection()` (`useSyncExternalStore`).
  Componentes de `src/features/plan/components/`: `DateSheet({ visible, groups, pendingId, confirmLabel, onPick,
  onConfirm, onClose })` (+ `dateBoxDayType` 19/800/22), `BookingBar({ plan, selectedDate, onChangeDate, onBook,
  onSeeOtherPlans, onLayout })` reescrita en el mismo archivo (botón «Fecha elegida» `chosen-date` + precio + «Reservar»;
  `DATE_FLASH_HOLD`), `PlanGallery({ plan })` reescrita (`plan-hero`, `HERO_HEIGHT` 340, degradado de 120), y en
  `PlanDetailParts`: `SHEET_OVERLAP` (28), `PlanFacts`, `DetailSection`, `Paragraph`, `includedItems`, `IncludesChips`,
  `ItineraryCard`, `CancellationPolicyCard`, `PlanDetailSkeleton` y `verifiedReviewsLabel`; `PlanAgencyCard` y
  `ReviewItem` restilados. En el tema: `Easings.easeOut` (`ease-out` de CSS) y `Timings.dateFlash` (600 ms). `BottomActionBar`
  suma `onLayout`; `CompareToggle` suma `size` (40 en tarjetas, 48 en la ficha; flechas 18/20; `hitSlop` solo bajo 44).
  Decisiones y desvíos: (a) **Comparar**: la ficha vieja NO tenía comparar (no había paridad que conservar), pero
  `FinalPlan` trae el botón de vidrio «Agregar a comparar». Para que haga algo hacía falta la selección compartida entre
  pantallas que L11 (g) dejaba para T11: se adelantó, mínima. Almacén en memoria de `Plan` (no ids, para que la bandeja
  tenga foto y título aunque Explorar muestre otros resultados), en el orden en que se eligió, máx. 3; Explorar es la
  dueña y la vacía al desmontarse (cerrar sesión), como antes su estado local; al recargar se queda con los que siguen
  apareciendo y con sus datos nuevos. Consecuencia en Explorar: `selection` ahora va en el orden de elección (antes en el
  de `plans`; las pruebas no cambiaron). La ficha lo pinta elegido («Quitar de comparar», marca) si ya estaba; con 3
  elegidos no agrega y avisa «Puedes comparar hasta 3 planes a la vez.» en un snackbar a 20 sobre la barra (alto medido
  con `onLayout`). Para T11: las listas de T8 pueden usar la misma selección (`PlanCardList` ya acepta `compareIds`). (b)
  **La foto scrollea con la hoja** (no queda fija como en el mockup). Primero se hizo literal (foto fija y la hoja como
  `ScrollView` desde y = 312, el `position: absolute; top: 312px; overflow-y: auto` de `FinalPlan`), pero medido en el
  emulador a 360 × 640 dp la hoja arrancaba en y ≈ 312 y la barra en y ≈ 430: quedaban ~118 dp para leer y solo entraba
  el título. La foto fija sirve en los 844 de alto del mockup, no en un teléfono real chico. Ahora la galería
  (`plan-hero`, 340, en el flujo) va DENTRO del `ScrollView` de la ficha y la hoja la monta con `marginTop: -28`
  (`SHEET_OVERLAP`) y radio 28 arriba: con scroll 0 se ve idéntico (la hoja en y = 312) y al scrollear suben juntas, así
  la zona que scrollea es toda la altura menos la barra. La galería es un scroll horizontal paginado dentro del vertical
  (otro eje: cada uno toma su gesto; en Jest solo se prueba la estructura, el swipe real queda para el dispositivo). Los
  botones de vidrio siguen fijos arriba, fuera del scroll; la barra va DEBAJO del scroll en la columna, no absoluta
  encima como en el mockup, para conservar la garantía vieja de que el final del contenido no queda tapado (por eso
  abajo 24 y no los 200 del mockup). Como hacía la ficha vieja con `CollapsibleHeader`, mientras la foto está bajo la
  barra de estado los íconos van claros (`StatusBar style="light"` con el foco de la pantalla; `photoUnderStatusBar(scrollY,
  inset)`: la hoja, en 312 − scroll, todavía no llegó al inset) y al subir la hoja vuelven los del tema; esto se había
  perdido en 2079457. Pantallas anchas: la columna de 720 de antes; la foto a todo el ancho. `CollapsibleHeader` ya no
  se usa en la ficha (la agencia sí, hasta T15). **Barra superior al scrollear** (6c96d66; medido en el emulador a 360
  × 640 dp: al subir la hoja, los botones de vidrio flotaban sobre los chips y el título, y el contenido pasaba bajo la
  barra de estado con la foto asomando arriba): `PlanTopBar`, capa fija arriba DETRÁS de los botones (`zIndex` 1 contra
  2), alto = zona segura + la fila de los botones con el mismo margen arriba y abajo (82 con 24 de zona segura), fondo
  `background`, borde inferior hairline `border` y el título del plan en una línea entre los dos botones (oculto al
  lector: ya está en la hoja). Opacidad 0 con la foto debajo y 1 en un tramo de 32 px (`TOP_BAR_FADE`) centrado en el
  umbral (`planTopBarMetrics(inset).threshold`: la hoja, en 312 − scroll, llega a la fila de los botones; termina de
  aparecer cuando toca el borde de abajo de la barra). Los íconos claros de la barra de estado pasan a los del tema en
  ese MISMO umbral (antes cambiaban cuando la hoja llegaba a la zona segura, ~58 px más tarde). Animada con
  `useAnimatedScrollHandler` (`Animated.ScrollView` de Reanimated): la opacidad sale de un shared value en el hilo de UI
  y React solo se entera al cruzar el umbral (`scheduleOnRN`), para los íconos y para que la barra opaca reciba los
  toques (transparente deja pasarlos a la galería). Con reduce motion, de una en el umbral. En Jest, `fireEvent.scroll`
  sobre el `Animated.ScrollView` sí llega al manejador; el cruce se vacía avanzando el reloj (microtarea de
  `scheduleOnRN`). **Sin dependencias en los hooks de Reanimated** (2a3f614): Metro avisaba en Android
  «[Reanimated] Dependencies should only be used on the web and are always ignored on native» por
  `useAnimatedScrollHandler({…}, [threshold])`; en nativo el worklet se quedaba con el umbral del primer render. El
  umbral viaja ahora en un shared value (se actualiza en un efecto cuando cambia la zona segura) y el worklet lo lee con
  `.get()`. Jest corre la variante `.native` de Reanimated y reproduce el aviso: `plan-detail-warnings.test.tsx` (archivo
  propio por el `warnOnce`) falla si vuelve. `useAnimatedStyle` en nativo sí arma sus dependencias con el cierre del
  worklet (`updater.__closure`), así que leer valores del render ahí está bien. **Puntos de página de la galería**
  (9f5ba44; con «Guatapé Premium con vuelo panorámico», de 2 fotos, no había cómo saber que se desliza): solo con más de
  una foto, abajo al centro sobre lo que tapa la hoja (`bottom` = `SHEET_OVERLAP` + 12); inactivos blancos al 60 % de 6 ×
  6, el activo blanco de 18 × 6, radio 3 y sombra suave (`0 1px 3px rgba(0,0,0,.35)`). El activo sigue al dedo:
  `useAnimatedScrollHandler` en la galería escribe `scrollX` y cada punto interpola ancho y opacidad con
  `dotActivity(scrollX / ancho, i)` (a mitad de camino, los dos a medias); con reduce motion cambia de una en la foto más
  cercana. Los puntos van ocultos al lector y cada foto es una `image` «Foto n de total» (con una sola foto sigue
  decorativa). `SHEET_OVERLAP` se mudó a `PlanGallery` (`PlanDetailParts` lo reexporta) para no armar un import circular. (c) Botones de vidrio primero en el árbol (TalkBack los lee antes
  que la hoja) y encima con `zIndex: 2`; arriba `máx(16, inset + 5)` (los 52 del mockup sobre sus 47); flecha de 22.
  «Volver» está también mientras carga y con error (antes el esqueleto no tenía cómo volver). (d) Fechas: la hoja lista
  las agotadas (deshabilitadas, .5) y saca las que ya partieron (hora de Bogotá); la barra solo ofrece reservables y con
  todas agotadas dice «Sin fechas disponibles por ahora». «Último cupo» en singular (el mockup diría «Últimos 1 cupos»).
  La caja del mes usa `SHORT_MONTH_NAMES` en mayúscula («SEPT» en septiembre; el mockup corta a 3, «SEP») para coincidir
  con «dom, 29 nov» de las tarjetas. Cupos de la barra en la marca, o en `onWarning` si son pocos. (e) La pendiente vive
  en el VM: abrir la iguala a la elegida, marcar una no reservable se ignora, confirmar la pasa a la barra y cerrar (velo,
  arrastre, back de Android) la descarta; cada acción valida contra el reloj del momento. (f) Destello: el fondo va de
  `surface` a `mint` en 600 ms `ease-out`, se queda 100 y vuelve en 600 (el `flash` → `setTimeout(700)` del mockup con su
  `transition 600ms ease-out`); lo dispara el cambio del id elegido (no el primer montaje); «Mantener esta fecha» no
  destella; con reduce motion no hay destello (de golpe sería un parpadeo; el texto nuevo ya avisa). (g) Las filas de la
  hoja cambian de color al instante (el mockup funde 200 ms) y se achican a .985 al presionar (`PressableScale` `list`);
  el botón de la hoja es el `large` (56/17; el mockup 56/16). (h) Contenido: «Incluye» son los textos de `incluye`; si no
  hay, los indicadores Transporte/Comida/Hospedaje (antes salían los dos y se repetía «Transporte» junto a «Transporte ida
  y vuelta»). Agencia: «Verificada RNT {n}» en la marca con `shield-check` solo si `isVerified` (verificada y RNT
  vigente), si no «RNT {n}» en `muted`; salen «Agencia local · RNT …» y «RNT vigente hasta …» (el mockup no los trae). El
  avatar sigue siendo `AgencyAvatar` (logo o iniciales sobre `agencyColor`) y no las iniciales sobre la marca del mockup,
  para no perder los logos. El itinerario termina en el último paso (n − 1 tramos; el mockup dibuja n). «1 reseña
  verificada» en singular; sin reseñas, la píldora «Nueva». Reseñas (OK-7, sin mockup): tarjetas blancas como la de la
  agencia, avatar menta, estrellas de la marca (`starOff` las apagadas) y escudo; título «Reseñas verificadas (n)»; se
  conserva «Carga al volver a abrir…». Títulos de sección (17/800) y el de la política son encabezados. (i) Salen el
  candado de «Reservar» (el mockup no lo tiene), el zoom 1,06 de la galería (el mockup no lo tiene; la entrada es de T10)
  y la fila de chips de fecha con su `NoLineBreakText`: la fecha larga ahora va en una columna `flex: 1` en hasta 2 líneas (el
  corte en Android venía de un chip que se ajustaba al texto medido, y eso ya no existe; con 1 línea y elipsis, a 360 de
  ancho se leía «Domingo 29 de novie…», medido en el emulador). (j) Error: `StatusMessage` con
  los mismos textos («No pudimos cargar el plan», el mensaje del VM y «Reintentar» tonal). (k) Para T10, sin adelantar
  código: `plan-hero` es el nodo medible (`collapsable={false}`; con scroll 0, que es como se abre, está en y = 0), `HERO_HEIGHT` y `SHEET_OVERLAP` se exportan, y la hoja,
  la barra y los botones son elementos aparte para que entren después (200/280/300 ms de D-a). (l) La fecha elegida ya
  viajaba a checkout en la URL (`/checkout/{plan}/{fecha}`): no cambió nada en checkout.
  Gotchas: (1) En RNTL 14 los `children` de un `Text` anfitrión pintado por nuestro `Text` son el `Context.Provider` de
  `DefaultTextStyle`, no el string: para leer los nombres de los encabezados se concatenan los hijos de texto del
  anfitrión (`textOf`). (2) Un almacén con `useSyncExternalStore` que se vacía en un `afterEach` con la pantalla todavía
  montada avisa «not wrapped in act» (la limpieza de RNTL corre después del `afterEach` del `describe`): envolver en
  `act`. (3) El snackbar es global (`showSnackbar`) y sobrevive entre pruebas del archivo: `hideSnackbar()` en el
  `afterEach`. (4) `jest.useFakeTimers({ now })` fija también el reloj por defecto del VM (`new Date()`) y el de
  `Agency.isVerified`: las pruebas de la vista usan fechas fijas sin inyectar el reloj. (5) `getAnimatedStyle` de un
  `PressableScale` junta sus estilos animados (fondo del destello + escala): el `backgroundColor` se lee directo. (6)
  Volvió el gotcha 9 de L4: un heredoc con backticks rompió un `node -e`; se empalmó desde un archivo del scratchpad.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 141 suites + 1 omitida,
  1777 pasan, 6 omitidos; antes de T9 eran 136 suites y 1689), sin intermitentes en 2 corridas seguidas, ~40 s, sin
  avisos de `act`; las pruebas de la ficha y de las fechas también con `TZ=UTC`, `Asia/Tokyo` y `America/Los_Angeles`.
  Pruebas nuevas: `date-options.test.ts` (17), `compare-selection.test.ts` (6), `components/DateSheet.test.tsx` (7), 8
  del VM de la ficha y 2 del de Explorar, `PlanDetailView.test.tsx` reescrita (56: barra con la fecha en 2 líneas, hoja,
  destello, reduce motion, la galería dentro del scroll con el vidrio fijo, barra de estado clara sobre la foto,
  comparar, contenido, agencia, reseñas, orden, anchas), `CompareToggle` de 48, los tokens nuevos en
  `motion.test.ts` y el caso de la ficha de `score-and-headers.test.tsx` (ya sin cabecera colapsable). Sin emulador ni
  web (no se tocó el emulador ni se levantó otro Metro): la comparación visual contra `FinalPlan` en claro y oscuro, la
  galería real (y su swipe horizontal dentro del scroll vertical), el cambio de la barra de estado al scrollear, el degradado `backgroundImage` y el recorte de la hoja en Android, la hoja con el resorte `dateSheet`, el
  back de Android con la hoja abierta, el snackbar sobre la barra y TalkBack/VoiceOver quedan para la primera corrida en
  el dev build (Fast Refresh en el Metro de 8083) y T21.
- L13 (T10, 2026-11-27; commits 1c5d70f cuadro + almacén del origen + corte por plataforma, 169c0a7 `openPlan` mide y
  recuerda el origen, 8cc7524 la ficha crece desde la tarjeta y vuelve antes de salir, c91f4cc la ficha como
  `transparentModal`, 48bc8f0 íconos claros sobre la foto de la tarjeta mientras carga). Qué quedó:
  `src/features/plan/plan-transition.ts` con `Rect`, `Size`, `PlanPhotoRef` (se mudó desde `open-plan`, que lo reexporta),
  `PlanOrigin { planId, rect, photoUri, photo }`, `rememberOrigin` / `forgetOrigin` / `takeOrigin(planId)` (consume
  siempre; devuelve solo si es el mismo plan, así un origen viejo nunca anima otra apertura), `planTransitionSupport(os)`
  → `{ transform, animatedReturn }` (el ÚNICO corte por plataforma), `planScreenOptions(os)`, `measureNow(node)`
  (`measureInWindow`, que en Fabric responde en el acto; si no respondió, `getBoundingClientRect` de web; null si no hay
  medida), `visibleRect`, `CARD_PHOTO_RADIUS` (20), `HeroBox` y `containerTransformFrame(origin, window, hero, progress)`
  (worklet pura: recorte del rectángulo VISIBLE de la tarjeta con radio 20 a la ventana con radio 0; la ficha escala
  `máx(w/W, h/alto de la foto)` con el centro de su foto sobre el de la tarjeta; traslación relativa al recorte; escala y
  traslación vuelven por separado, como `translate() scale()` en CSS). `openPlan(router, planId, photo?, photoUri?)` mide
  antes de navegar (sin foto, sin medida o en iOS, navega sin origen y olvida uno viejo); las 4 tarjetas pasan
  `plan.mainPhoto`. `src/features/plan/use-container-transform.ts` con `useContainerTransform({ planId, heroRef, scrollY,
  galleryX, coveredTop })`, la pura `planReturn({ hero, card, coveredTop, window })`, `PlanMotion` (`transform | rise |
  fade`), `VEIL_OPACITY` (.65) y `RISE_DISTANCE` (24). En la ficha: raíz `plan-transition` transparente, velo
  `plan-transition-veil` (`background`, no recibe toques), recorte `plan-transition-clip` (`overflow: hidden`, Reanimated
  anima left/top/width/height/radio) y dentro `plan-transition-content` del tamaño de la pantalla (`onLayout`, si no la
  ventana) con `transformOrigin: 'left top'`; los botones de vidrio y `PlanTopBar` en una capa `plan-detail-glass`, la
  hoja (`plan-detail-sheet`) y la barra (`plan-detail-bar`) animadas. `PlanGallery({ plan, heroRef, scrollX })`,
  `PlanHeroStandIn` y `PlanDetailSkeleton({ heroPhoto })`. En `AppNavigation`: `stackScreenOptions(routeName,
  pageBackground, os)` exportada. En `tests/support/fake-expo-router.ts`: `usePreventRemove`, `fakeRemoval` (`prevented`,
  `callback`, `performed`) y `leaveScreen(action)` (el back de Android); `fakeRouter.back` pasa por la prevención.
  Decisiones y desvíos: (a) **iOS = plan B por defecto, pendiente de validar en iOS real**: sin Mac ni dispositivo no
  hubo spike de R1. La ficha es una card con el fundido nativo de `fadeThrough` (320 ms) y adentro la entrada por defecto;
  sin `transparentModal`, sin transform y sin `usePreventRemove` (la vuelta es la nativa, con el gesto). Habilitarlo es
  cambiar la línea `'ios'` de `planTransitionSupport`. (b) **Web: crece al entrar, pero la vuelta no se intercepta**:
  `usePreventRemove` en web también registra `beforeunload` (`usePreventBeforeUnload.web.js`), así que recargar la ficha
  preguntaría «¿Salir del sitio?»; ahí atrás es instantáneo. No se probó en web. (c) **Spike en Android** (sin commit de
  UI; capturas `t10-spike-01…09.png` del scratchpad): con `plan/[id]` como `transparentModal` + `animation: 'none'` la
  lista queda montada debajo (se vio a través de la ficha con opacidad .6), «Reservar» empuja checkout como pantalla
  normal, atrás (botón y gesto) vuelve a la ficha y luego a la lista, y el back con «Elige la fecha» abierta cierra la
  hoja y no la ficha. Único hallazgo: Expo Router avisaba «Route checkout/[planId]/[fechaId] has no presentation option,
  so it is shown as a modal because a modal screen is below it. This may change in a future version»: todas las rutas
  del Stack raíz llevan ahora `presentation: 'card'` explícita (`stackScreenOptions`) y el aviso no volvió. (d) **La foto
  de la tarjeta viaja con el origen** (`photoUri`, por eso `openPlan` suma un parámetro) y el marcador de carga la pinta
  en la foto (expo-image ya la tiene en caché): el plan y sus reseñas llegan DESPUÉS de los 480 ms y sin esto crecía un
  rectángulo gris. Con esa foto los íconos de la barra de estado van claros también mientras carga (48bc8f0). (e) **La
  vuelta desde la ficha scrolleada** (decisión 3): se mide `plan-hero` (si no hay medida, su top es −scroll). La foto «se
  ve» si la hoja (en y + 340 − 28) no llegó a la barra de arriba (82 con 24 de zona segura), que es justo cuando la barra
  termina de ser opaca; entonces vuelve desde el rectángulo real, con top negativo. El `ScrollView` recorta lo que de la
  foto quedó arriba y al achicarse la ficha eso se veía como un hueco del color del fondo: al volver con top < 0 se monta
  una copia (`PlanHeroStandIn`) FUERA y detrás del scroll, en el lugar real de la foto, con la foto de la galería que se
  estaba viendo (`galleryX`) y el mismo degradado; mientras la ficha no se achica, la foto del scroll la tapa entera. (f)
  **La tarjeta al volver**: montada, se vuelve a medir (la lista pudo moverse); desmontada (ref null) o fuera de la
  ventana → fundido; montada pero sin medida (solo en Jest) → el rectángulo guardado. Así se leyó la decisión 3, que dice
  las dos cosas para «no montada». Cortada por el borde de la ventana, el recorte empieza en lo visible (el `max(0, …)`
  del mockup); NO se recorta contra la barra de pestañas (el `max(76, …)` del mockup), así que una tarjeta en parte bajo
  la barra (la ancha de «Lo más reservado», 17 dp) queda un instante encima de ella al terminar la vuelta. (g) **«Fundido»
  = espejo de la entrada por defecto**: opacidad → 0 y baja 24 px en 240 ms enfática (el cierre de la hoja del mockup);
  sin origen se entra con opacidad + subida de 24 px en 420 ms enfática. Reduce motion: fundido de 150 ms (`reducedFade`)
  al entrar y al volver, sin escala ni recorte, y la hoja, la barra y los botones ya están. (h) Solo `GO_BACK` y `POP`
  hacen la vuelta; cualquier otra acción (el guard con `POP_TO_TOP`/`REPLACE`) sale en el acto, y un segundo atrás
  durante la vuelta se ignora (sale una sola vez). (i) **Tiempos**: foto 480 ms enfática (`Timings.containerTransform`);
  velo 0 → .65 con `Timings.dim` (420); hoja y barra, opacidad + subida de 24 px en 420 ms enfática tras 200 y 280 ms
  (una curva para las dos; el CSS funde la opacidad en 320); vidrio y barra de arriba, opacidad 240 ms `ease` tras 300;
  al volver, hoja y barra en 240 ms y vidrio en 120, a la vez que la foto. (j) **Rendimiento (D-a/R2): se quedó el
  recorte con top/left/width/height.** Con `dumpsys gfxinfo` en el emulador, la vuelta sola (~35 cuadros) dio p50 23–24
  ms, p90 30–32 ms y ~12 % de cuadros con tirón; con la animación del recorte desactivada a propósito (solo el transform
  del contenido) dio lo mismo (p50 23–24 ms, 11 %), así que el costo es dibujar la ficha escalada en la GPU del emulador
  (p50 GPU 14 ms), no el layout por cuadro, y pasar a recorte con `transform` + `borderRadius` no ganaría nada.
  Referencia: scrollear la lista da p50 17 ms y 2,6 %. A medir en un teléfono real (T21). (k) **R2 cerrado en Android**:
  `measureInWindow` y la ficha comparten coordenadas con edge-to-edge: `plan-hero` midió (0, 0, 448, 340) con scroll 0
  y (0, −150,67) con scroll 150,67, y la pantalla (`onLayout`) = la ventana, 448 × 997,33 dp. (l) La página de la
  agencia (T15) no necesita nada más: su carril (`PlanRailCard variant="agency"`) y `/agencia/[id]/planes`
  (`PlanListCard`) ya pasan ref e imagen. (m) Abierta en frío (enlace directo o recarga web) la ficha es la primera del
  stack: entra con la entrada por defecto y, en desarrollo, Expo Router avisa que la pinta como card. No se probó.
  Gotchas: (1) `repeat` de `usePreventRemove` (expo-router 58) despacha en el acto: `preventRemove` tiene que pasar a
  false en el mismo manejador (`setReleased(true)` + `repeat()`) o avisa en desarrollo. (2) Fast Refresh remonta la lista
  de debajo: si se edita con la ficha abierta, el ref de la tarjeta queda null y la vuelta es con fundido (se vio una
  vez; en uso normal no pasa). (3) En Jest reduce motion llega un render después de montar (la consulta a
  `AccessibilityInfo`): la entrada se deriva en cada render y el efecto la retoma desde donde va; la prueba avanza 16 ms.
  (4) En Jest el `measureInWindow` del `View` de prueba no responde: `measureNow` da null, la foto sale de −scroll y la
  tarjeta del rectángulo guardado; las pruebas de la tarjeta usan un ref doble que sí mide. (5) jest-expo corre como
  iOS: las pruebas de la ficha mockean `planTransitionSupport` (variable `mockSupport`) y las de `openPlan` usan
  `jest.replaceProperty(Platform, 'OS', 'android')` (no pintan nada). (6) La densidad del AVD es 3 (480), no 3,5: la
  ventana mide 448 × 997 dp.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 144 suites + 1 omitida,
  1828 pasan, 6 omitidos; antes de T10 eran 141 suites y 1777). Pruebas nuevas: `plan-transition.test.ts` (20),
  `open-plan.test.tsx` (+5), `views/container-transform.test.tsx` (22: crece desde la tarjeta, velo, entrada escalonada,
  foto mientras carga, otro `planId`, sin origen, reduce motion, atrás espera, back de Android, doble atrás, guard,
  tarjeta re-medida, ficha scrolleada con la copia y su foto de galería, foto tapada, tarjeta desmontada o fuera, iOS y
  web) y `tests/router/stack-screen-options.test.ts` (4); las de las tarjetas comprueban la imagen. Emulador (Metro de
  8083 con Fast Refresh, sin rebuild): abrir y volver desde «Para este fin de semana» (`t10-11-open-*.png`), «Lo más
  reservado» (`t10-16-wide-*.png`, con el gesto atrás), «En pocas horas» (`t10-18-compact-*.png`), «Mejor calificados»
  (`t10-32-top-rated-*.png`), resultados de «Aventura» (`t10-23-result-*.png`, `t10-25-*.png`) y `/planes/pocas-horas`
  scrolleada (`t10-20-t8-*.png`); vuelta desde la ficha scrolleada 150 dp (`t10-15-scrolled-back-a.png`: la foto entera
  achicándose, sin hueco arriba); checkout desde la ficha y atrás (`t10-24-checkout.png`, `t10-25-back-from-checkout.png`);
  «Elige la fecha» + back cierra solo la hoja (`t10-25-datesheet*.png`); comparador → ficha sin origen y vuelta con
  fundido (`t10-28-noorigin-*.png`). A mitad de camino, con la duración ×8 temporal (revertida, sin commit):
  `t10-13-slow-open-a.png` (abriendo), `t10-14-slow-back-a.png` (volviendo) y `t10-crop-corner.png` (el radio del
  recorte). Sin avisos de JS en logcat después del cambio de `presentation`. Sin verificar: iOS (plan B sin validar), web,
  reduce motion y TalkBack en el dispositivo, modo oscuro, enlace directo en frío y el rendimiento en un teléfono real.
  **Regresión (encontrada en el pago de prueba de punta a punta; commits fdd13fd, 02d5224)**: ficha → «Reservar» →
  checkout → Wompi aprobado → «Volver al comercio» dejaba la reserva `confirmada` pero la app en Explorar en vez de
  `/pago/resultado` → `/reserva/:id`. Causa: `goTo()` hace `dismissAll()` + `replace(ruta)`; la ficha seguía en la pila
  debajo de checkout y su `usePreventRemove` frenaba el `dismissAll` (bloquea TODA acción que la saque de la pila, no solo
  «atrás», y avisa después del commit), así que el `replace` entraba primero y el `dismissAll` despachado al final de la
  vuelta (`repeat`) lo pisaba. Arreglo: sin `usePreventRemove`. La vuelta animada es SOLO del «atrás» del usuario sobre la
  ficha enfocada: el botón («Volver», «Ver otros planes») llama a `back()` del hook y el back de Android lo atiende un
  `BackHandler` que la ficha escucha mientras tiene el foco (`useFocusEffect`; se suscribe después que el del navegador y
  devuelve true, también mientras vuelve para no salir dos veces). Al terminar la animación navega (`safeGoBack`).
  Cualquier otra salida de la pila (`dismissAll`, `replace`, `reset`, el guard) o un back con checkout encima pasa en el
  acto, sin animación. Prueba de integración con navegación real, `tests/app/plan-transition-routes.test.tsx`
  (`renderRouter`): pestañas → ficha → checkout → `goTo(router, '/reserva/abc')` termina en `/reserva/abc` (antes del
  arreglo, en rojo: «Expected "/reserva/abc", Received "/"»); con checkout encima el back de Android vuelve a la ficha sin
  animar; «Volver» y el back de Android desde la ficha esperan la animación (los `withTiming` de salida quedan en pausa
  hasta soltarlos) y vuelven a Explorar; la ficha abierta en frío vuelve a Explorar. El doble `fake-expo-router` perdió
  `usePreventRemove`. **Aviso de la ficha abierta en frío** («uses presentation "transparentModal" but is the first screen
  in its native stack»): se probó el ancla del Stack raíz (`unstable_settings.anchor: '(tabs)'`) y se descartó: aplica a
  TODA URL abierta en frío, así que la agencia, la reseña y el detalle de reserva abiertos en frío pasaban a volver a
  Explorar en vez de a Agencias o Mis reservas (6 pruebas de rutas en rojo) y Explorar consultaba el catálogo debajo de
  cualquier enlace directo. En su lugar, `rootScreenOptions` sabe si la pantalla es la primera de su pila y la ficha
  primera es una card sin animación nativa con el fondo de la página (`planScreenOptions(os, { first })`): sin aviso;
  entra con la entrada por defecto y «atrás» lleva a Explorar con `safeGoBack`, pero sin Explorar visible debajo.
  Verificación: tsc limpio y jest 151 suites + 1 omitida, 1931 pasan, 6 omitidos (antes 150 / 1924). No se tocó el
  emulador.
  **Los dos avisos de Metro con el enlace directo en frío (commit f2e07ba)**: 02d5224 leía `navigation.getState()` en el
  `screenOptions` («navigation.getState() was called during render…») y el «uses presentation "transparentModal" but
  is the first screen in its native stack» seguía, porque las opciones se evaluaban antes de que la posición fuera la
  correcta. Ahora la ficha es `transparentModal` SOLO si se abrió desde una tarjeta: la primera vez que el Stack pide
  las opciones de esa instancia, `planPresentsWithTransform(route.key, id)` mira con `peekOrigin` (sin consumir) si hay
  un origen pendiente para ese plan, y la decisión queda FIJA para esa clave de ruta (las opciones se re-evalúan con
  el origen ya consumido: pasar de `transparentModal` a card haría que react-native-screens re-presente la pantalla).
  Una ficha abierta desde una tarjeta nunca es la primera de la pila, así que el aviso 2 desaparece de raíz, y no se
  lee el estado de navegación. Sin tarjeta (enlace directo, comparador, reservas, recarga) es una card con el fundido
  nativo de `fadeThrough` y la entrada por defecto adentro, igual que el plan B de iOS: «atrás» no espera animación
  (se va con el fundido nativo) y el back de Android lo atiende el navegador. Se quitó el `first` de 02d5224. Las
  claves de Expo Router salen de un contador del estado del Stack (`plan/[id]:0-7`) y no se repiten mientras vive la
  app; la decisión se guarda por clave + plan, con tope de 100. Pruebas: decisión estable aunque las opciones se
  re-evalúen después de `takeOrigin` (unitaria y con la navegación real: con `renderRouter` las opciones se piden ANTES
  de que la ficha consuma el origen, y la respuesta no cambia al empujar checkout y volver), `rootScreenOptions` con
  una `navigation` cuyo `getState` lanza, y la ficha sin tarjeta como card. Gotcha: en un archivo de pruebas las
  claves se repiten entre apps (`plan/[id]:0-1`), así que hay que llamar a `forgetPlanPresentations()` en el
  `afterEach`. Verificación: tsc limpio y jest 151 suites + 1 omitida, 1941 pasan, 6 omitidos. No se tocó el emulador.
  **Regresión de f2e07ba (commit 472c054)**: con la ficha abierta en frío (`diverso://plan/<id>`), el back de Android
  cerraba la app en vez de ir a Explorar (con 02d5224 volvía). Causa: sin origen la ficha es una card y el back
  quedaba para el navegador, que sin historial no lo atiende, y Android sale. Arreglo: la ficha escucha el back de
  Android SIEMPRE que está enfocada; con vuelta animada (origen) hace la vuelta; sin ella, si `router.canGoBack()` lo
  deja al navegador (abierta desde el comparador, reservas o una lista: vuelve a esa pantalla) y si no hay a dónde
  volver hace lo de «Volver» (`safeGoBack` a Explorar): «atrás» lleva al padre lógico y no saca de la app. Pruebas con
  `renderRouter` (en rojo antes del arreglo: el back no lo atendía nadie): `/plan/p1` en frío + back de Android → `/`;
  `/planes/pocas-horas` → ficha sin origen + back → `/planes/pocas-horas`. jest 151 suites + 1 omitida, 1944 pasan, 6
  omitidos. No se tocó el emulador.
- L14 (T11, 2026-11-27; commits 01a0262 mejor precio con empate + tope de personas, b516874 la sesión como dueña de la
  selección y filtros que no la recortan, 8c86064 comparar desde las listas de T8 con la bandeja de Explorar, a81474f
  view model de la comparación, b85ac18 el comparador como `FinalComparar`). Qué quedó: en
  `src/core/comparison/comparison-row.ts`, `MAX_GROUP_SIZE` (20, el tope de personas del checkout), `bestPriceIds(planes)`
  (ids con el menor `priceCop`, en el orden de la comparación; con empate, todos los que empatan) y
  `travelersLimit(planes, now)` (ver b); `buildComparisonRows` no cambió. En `compare-selection.ts`:
  `keepComparedIn(planes, { complete })`, `useClearComparedOnSessionChange(userId)` y `useComparedPlans()` (`selection`,
  `compareIds`, `isComparing`, `toggleCompare`, `clearCompare`, estables; lo usan los VM de Explorar y de las listas). En
  `plans-to-compare.ts`, `openComparator(router, planes)` (deja el `extra` y empuja `/comparar?ids=…`). En
  `components/CompareTray.tsx`, `useCompareTray(selección, router)` → `{ room, onHeightChange, onCompare }` (lo que la
  lista suma a su holgura: alto medido + 12, y «Comparar (n)»); `AnimatedCompareTray` sin cambios. En
  `useComparatorViewModel.ts`, `useComparisonViewModel({ plans, clock? })` → `travelers` (2 por defecto, acotado),
  `maxTravelers`, `setTravelers`, `rows`, `bestPriceIds`, `isBestPrice`. `PlanComparator` y `ComparisonTable` reescritos
  (`comparisonMetrics(ancho, n)`, `COLUMN_GAP` 10, `MIN_COLUMN_WIDTH` 100, `SCROLL_COLUMN_WIDTH` 120; sale
  `tableMetrics`/`LABEL_WIDTH`); `ComparatorView` con `ScreenHeader`, `StatusMessage` y el progreso de la marca.
  `usePlanListViewModel` expone la selección; `PlanListView` pasa `compareIds`/`onToggleCompare` a `PlanCardList` y monta la
  bandeja. `AppNavigation` llama a `useClearComparedOnSessionChange(session.userId)`.
  Decisiones y desvíos: (a) **Dueña única de la selección: la sesión**, no Explorar. Explorar ya no la vacía al
  desmontarse; la vacía la navegación raíz cuando cambia `session.userId` (salir o entrar con otra cuenta; nunca al
  montar ni con el mismo usuario, así un refresco del token no la toca). Por qué: una lista o la ficha abiertas en frío
  no tienen a Explorar debajo, y cerrar la sesión desde Perfil puede no haber montado nunca Explorar (pestañas
  perezosas): con Explorar como dueña, la selección de un usuario pasaba al siguiente. Si el guard desmonta las pestañas
  con la misma sesión (volver a consentir), la selección sigue. Ninguna pantalla la vacía; solo «Limpiar», quitar el
  último y la sesión. Ir y volver entre Explorar, una lista, la ficha y el comparador no la toca. (b) **Tope de «¿Cuántos
  viajan?»**: el mínimo, entre los planes, de los cupos de su salida reservable con MÁS cupos (con cupos y sin partir en
  hora de Bogotá): ese grupo cabe en todos eligiendo la fecha (con la próxima salida, una de 2 cupos frenaba en 2 aunque
  la siguiente tuviera 20). Un plan sin salidas reservables no limita (si no, uno agotado dejaba el contador clavado en
  1); nunca pasa de 20 (el `MAX_TRAVELERS` del checkout: más no se puede reservar) y sin cupos que mirar es 20, como el
  1–20 de antes. Arranca en 2 y, si solo cabe 1, en 1. El reloj sale de `clock()` del VM (inyectable). (c) **Explorar
  ya no recorta la selección con un filtro**: `keepComparedIn` suelta los que no aparecen solo tras una carga del
  catálogo completo (sin texto, categoría ni filtros: un plan que no aparece se despublicó); con texto, chip o filtros
  solo refresca los datos de los que sí vienen. Antes, elegir dos planes en una lista y tocar un chip en Explorar los
  borraba de la bandeja. Ojo con R4: con más de 60 planes, uno elegido fuera de los 60 primeros se soltaría al recargar
  Explorar sin filtros. (d) **Comparar en las DOS listas de T8**, también en `/agencia/[id]/planes` aunque
  `FinalPlanesAgencia` no dibuja el botón: L11 (g) lo dejó afuera porque «sin bandeja no sirve», y ahora hay bandeja; una
  sola conducta para toda `PlanListCard`. La bandeja es la de Explorar (`AnimatedCompareTray`, mismos textos y límites):
  sin barra de pestañas flota a `tabBarBottomOffset(inset)` (16 o la zona segura, la separación de los flotantes) y la
  lista suma su alto + 12 a los 40 + zona segura del final. El 4.º se ignora como en Explorar (la bandeja ya dice «Máximo 3
  planes»; el aviso «Puedes comparar hasta 3…» sigue siendo solo de la ficha, que no tiene bandeja). Desde la ficha se
  llega al comparador volviendo a la bandeja de donde se vino. (e) **Sin duplicar**: la parte de VM (`useComparedPlans`),
  la de vista (`useCompareTray` + `AnimatedCompareTray`) y la navegación (`openComparator`) son las mismas en Explorar y
  en las listas; `useTabBarClearance` sigue solo en Explorar (las listas no tienen barra y lanzaría). `useCompareTray`
  recibe el router de la pantalla en vez de llamar a `useRouter` (ver gotcha 2). (f) **Diseño `FinalComparar`**: sin
  columna de etiquetas (antes 92 + columnas ≥ 132): cabeceras en tarjetas `inner` (22, relleno 8, foto 96/16 y título
  14/18/800 en hasta 4 líneas; el mockup no corta), la del mejor precio con borde 2 de la marca, foto 95/15 y la insignia
  «Mejor precio» (24, marca/`onBrand` 11/800) centrada a −11; las filas en UNA tarjeta, cada una con su etiqueta 12/700
  `muted` arriba y los valores 14/19 en columnas con 10 entre ellas (precios y total 800, cancelación 600, el resto 700;
  el total del mejor precio y «✓ Incluido» en la marca, «—» `muted`, lo demás `ink`; el precio por persona ya NO va en
  la marca en el más barato, como el mockup); la columna del mejor precio en `selectedTint` (relleno 2/8 con margen −2/−8,
  radio 10; el relleno y el margen van en TODAS las celdas para que las columnas midan lo mismo y solo la elegida lleva
  fondo); la última fila sin divisor (el mockup lo pone en todas, contra el borde de la tarjeta). «Ver plan» `medium` con
  `minHeight` 48 (16/800; el mockup 15/800): el del mejor precio `primary` y los demás `outline`; con empate, todos los
  que empatan van de la marca. Abre la ficha con `openPlan(router, id)` sin foto: sin origen (entrada por defecto, T10) y
  olvidando uno viejo. (g) **Ancho**: las columnas se reparten el ancho de la ventana − 32 con 10 entre ellas; si quedan
  de menos de 100 la comparación entera (cabeceras, filas y botones) se desliza de lado con columnas de 120, de borde a
  borde (margen −16 y relleno 16) y con «Desliza la tabla para ver todos los planes». A 360 con 3 planes no desliza
  (102,7); a 320 sí. La insignia sobresale de su tarjeta: el bloque deja 12 arriba y sube 12 (dentro del `ScrollView`
  horizontal, en su contenido) para que no la recorte. (h) Textos: se conservan «Comparar planes», «Elige con toda la
  información», «Precio final por persona, sin cargos ocultos.», «Nada para comparar» + su mensaje (que dice
  «catálogo»), el error («No pudimos cargar la comparación», «Reintentar», «Ir al catálogo») y el aviso de deslizar; los
  botones del contador pasan de «Menos/Más viajeros» a «Quitar una persona»/«Agregar una persona» (los de `Stepper`,
  como el mockup). Las pruebas viejas del comparador siguen con esos textos nuevos y sin otros cambios. Progreso: el
  `ActivityIndicator` de la marca (sale el `CircularProgressIndicator` Material de aquí). (i) El comparador sigue
  mandado por la URL: lo que se cambie en la ficha abierta desde «Ver plan» no lo altera al volver (la bandeja sí lo
  muestra).
  Gotchas: (1) Sin el vaciado al desmontar Explorar, la selección (estado de módulo) pasaba de una prueba a la siguiente
  del mismo archivo: las que comparan la vacían en un `beforeEach` (explore, CompareTray, el VM del catálogo,
  plan-list, catalog-routes). En `beforeEach` y no en `afterEach`: ahí la pantalla sigue montada y avisa «not wrapped
  in act» (L12 gotcha 2). (2) `search.test` cuenta las llamadas a `useRouter` como medida de cuánto se re-pinta por
  tecla: un hook propio que llamaba a `useRouter` dentro de Explorar duplicó la cuenta (8 en vez de ≤ 4). (3) En las
  pruebas de rutas las pantallas de abajo siguen montadas (Explorar bajo la lista, la lista bajo la ficha): las consultas
  van con `within(visibleScreen(nombre))`. (4) Volvió el gotcha 9 de L4: un heredoc con `${…}` y comillas rompió un
  script; se escribió en el scratchpad con la herramienta de archivos.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 144 suites + 1 omitida,
  1866 pasan, 6 omitidos; antes de T11 eran 1828). Pruebas nuevas (38): `comparison-row.test.ts` (+11: total por
  personas, mejor precio con empate, tope de personas con salidas agotadas, partidas, sin fechas y el 20; también con
  `TZ=UTC` y `Asia/Tokyo`), `compare-selection.test.ts` (+2: consulta filtrada, la sesión como dueña), el VM del
  catálogo (+1, y «Explorar no la vacía al desmontarse» reemplaza a «Explorar es la dueña»), `comparator-view-model`
  (+4: 2 por defecto, entre 1 y el mínimo, tope 1, filas con N, empate), `comparator.test.tsx` (+11: tope de cupos en la
  vista y el diseño: título, tarjeta del contador, cabeceras e insignia, `selectedTint`, colores y pesos, «Ver plan»
  `primary`/`outline` y con empate, sin origen, anchos a 390 y 360, oscuro), `plan-list.test.tsx` (+7: botón en las dos
  listas sin abrir la tarjeta, bandeja a 16, «Comparar (2)» con el `extra`, holgura con la bandeja, la selección que viene
  de otra pantalla) y `catalog-routes.test.tsx` (+2: al salir de la sesión se vacía; Explorar → lista → ficha → lista →
  comparador → lista → Explorar con la misma selección, sin volver a pedir los planes). La prueba de punta a punta se
  comprobó en rojo quitando el botón de la lista. Sin emulador ni web (no se tocó el emulador ni se levantó otro Metro):
  la comparación visual contra `FinalComparar` en claro y oscuro, el corte real de títulos y precios con Manrope, el
  deslizamiento horizontal a 320, la insignia sobre la tarjeta en Android, la bandeja de las listas sobre la zona segura
  y TalkBack/VoiceOver quedan para la corrida en el dispositivo (Fast Refresh en el Metro de 8083) y T21.
- L15 (T12, 2026-11-27; commits 8359ea3 tiempos del arco, el pulso y el check, 9c1263d `pay()` como única entrada al
  pago, 803da78 `BottomActionBar` sobre el teclado, 1704fb3 checkout como `FinalCheckout`, eda8fab cabecera del WebView
  de Wompi, 551d368 resultado como `FinalPago` con los pasos, 5f68319 textos de la confirmación, 5199b13 confirmación
  como `FinalConfirmacion` con el pop del check y copiar el código). Qué quedó: en el tema, `Easings.easeInOut`
  (`ease-in-out`) y `Easings.linear`, y `Timings.checkRing` (900 enfática), `checkTick` (360 enfática), `paymentSpin`
  (1100 lineal) y `paymentPulse` (800 `ease-in-out`: medio ciclo del `fpgPulse` de 1600, en `withRepeat(…, -1, true)`).
  `BottomActionBar` suma `keyboardHeight` (abajo 14 + máx(12, inset, teclado)). `useCheckoutViewModel`: `pay(target,
  openPayment)` con `PaymentTarget = PlanDate | typeof PENDING_BOOKING` es la ÚNICA entrada al pago (OK-8): con la fecha
  reserva una sola vez (`reserve`) y con `PENDING_BOOKING` retoma la pendiente (`resumePending`); sale `completePending`
  (el aviso llama `vm.pay(PENDING_BOOKING, openPayment)`) y una prueba fija que no haya otro comando que pague. En
  `src/features/checkout/components/`: `checkout-type.ts` (`font(tamaño, peso, interlínea?, tracking?)`),
  `CheckoutSection` (encabezado 16/800 + 8), `PlanSummary` (radio 24, foto 84/18 con `PlanPhoto`, «{fecha larga},
  {destino}», pin), `TravelersPicker` (`Stepper`, `maxTravelers`, `availableSpotsLabel`), `WompiPaymentCard` (borde 1,5
  de la marca, candado sobre menta, 5 píldoras `background`, «Modo de prueba» `tonal` de radio 18 con `expanded` y la
  flecha que da media vuelta, aviso de 30 min con el reloj), `PaymentSummary`, `PayBar` (sobre `BottomActionBar` con
  `keyboardHeight`; `Button` primario con candado y `loading`), `PendingBookingNotice` y `PaymentErrorNotice`
  restilados, `PaymentSpinner`, `PaymentStepList`, `ConfirmationCheck`, `BookingCode({ code, onCopy })`, `TripDetail` y
  `ConfirmedItinerary({ preview })`; `WompiPaymentModal.native` con la fila de `ScreenHeader` («Cerrar» tonal con la ✕)
  y el progreso de 3 de la marca sobre `tonal`. Puras: `payment-steps.ts` (`PAYMENT_STEP_LABELS`,
  `activePaymentStep({ loading, result, failure })`, `paymentSteps(activo)`) y `confirmation-text.ts` (`paidWithLabel`,
  `itineraryPreview` + `MAX_ITINERARY_STEPS` 5, `travelersLabel`). En `core`, `Payment.methodAndReference` («Nequi, ref.
  SIM-DIV-FUT01 (prueba)»; sin referencia, «Nequi (prueba)»). `src/features/shared/clipboard.ts` (`copyText`). Sale
  `features/checkout/components/Appear.tsx` (`Appear`, `ElasticScale` y `ZoomIn` con `Animated` de RN): nadie más lo usaba.
  Decisiones y desvíos: (a) **OK-8**: `completePending` desaparece en vez de quedar como alias, para que no exista otro
  comando que abra Wompi; en `checkout-pending.test` y el test del VM solo cambió la llamada, no lo que comprueban (+3:
  sin pendiente no hace nada, un segundo toque en curso se ignora, el contrato de comandos). `retryPayment` de
  `/pago/resultado` («Intentar de nuevo» de una reserva que ya existe) es de otro VM y no pasa por `pay`: esa reserva ya
  se creó pasando por `pay`, pero T17 decide si también exige los datos ahí. No se adelantó nada de la verificación de T17.
  (b) **Checkout**: el diseño del mockup con la cabecera fija (`ScreenHeader`), el scroll 12/16/24 con 16 entre bloques y
  la barra DEBAJO del scroll (se conserva la garantía de que no tapa el final). Los totales van en `ink` (antes el del
  resumen iba en la marca; el mockup no). El `Stepper` no tiene «deshabilitado»: sus límites salen de lo que decide el VM
  (`canRemoveTraveler`/`canAddTraveler`), así con la reserva creada `min = max = pax` y los dos pasos quedan apagados.
  «1 cupo disponible para esta fecha» en singular (antes «1 cupos»). Medios en píldoras sin íconos, como el mockup
  (antes chips con ícono). «Pagar con Wompi» es el `large` (56/17; el mockup 56/16, L5 b). Procesando: el progreso en el
  botón sin cambiar su ancho y el nombre accesible «Procesando…» (antes era el texto visible). Abajo la barra deja 26 (el
  aire del mockup) en vez de 14: `PayBar.test` cambió ese número; con el teclado sigue 14 + su alto. Avisos sin mockup:
  la pendiente es una tarjeta interna con el reloj sobre `warning` (el tono «Pendiente» de `StatusPill`) y tres botones
  `medium` apilados («Completar pago» primario, «Ya pagué, verificar» contorno, «Cancelar y empezar de nuevo»
  `dangerOutline`; antes tonal, texto y texto rojo); el error es una caja `dangerContainer` de radio 18 con
  `alert-circle`, `accessible` (una sola parada, rol `alert`). «Ya pagué, verificar» tras cerrar Wompi: `outline` con
  `rotate-ccw`. Carga y errores del checkout: progreso de la marca y `StatusMessage` (mismos textos, `wifi-off` y
  `calendar`). Sin columna máxima en pantallas anchas, como antes. (c) **WebView de Wompi**: no tiene mockup ni lo nombra
  T12, pero su cabecera Material rompía el flujo; solo cambió la cabecera (comportamiento igual: `decideNavigation`, ✕ =
  cerrado, back de Android). (d) **Resultado**: se conserva «Volver» (el mockup no lo tiene) para no dejar sin salida en
  iOS los ~15 s de sondeo ni perder «Volver sin historial → Mis reservas». Paso activo: el 2.º mientras se verifica o si
  quedó pendiente, el 3.º con el pago aprobado (la app ya va a `/reserva/:id`); rechazado, error de Wompi o sin poder
  verificar → sin pasos. «Pago pendiente» (tras los 5 intentos) muestra `StatusMessage` y los pasos con el 2.º en curso,
  sin arco (ya no se pregunta). Rechazos y errores de verificación: `StatusMessage` con `credit-card`, `alert-circle` o
  `clock` («Tu reserva había vencido») y botones `medium` (primario / texto); la acción principal se reconoce por el
  fondo de la marca (`PaymentResultView.test` dejó de buscar el `filled-button` viejo). El arco sin SVG: pista y arco
  son bordes de 6 sobre un círculo de 106 (el `r = 50` con trazo 6 en 112); un borde superior pinta de las 10:30 a la
  1:30, así que arranca girado 45° (en reposo queda como el mockup, de las 12 a las 3); los extremos son rectos (no hay
  `stroke-linecap` en un borde). Huecos con `flexGrow` y topes (80 arriba y 96 hasta los pasos, lo del mockup en 844)
  que se achican en un teléfono bajo, donde la pantalla scrollea. El mensaje es región viva (`polite`, el `role="status"`
  del mockup): «(intento N)» se anuncia en Android. Cada paso es una parada con su estado («…: hecho / en curso / por
  hacer»). (e) **Confirmación**: el pop (620 ms tras 120, curva `pop`), el anillo (.8 → 1,6 de escala y .6 → 0 de
  opacidad en 900 tras 300; con el `backwards` del CSS ya está en .6/.8 antes de arrancar) y el tick (el `check` de
  Feather en un recorte de 40 que crece de izquierda a derecha en 360 tras 480) corren UNA vez al montar; con reduce
  motion saltan al final, también si el valor llega un render tarde (L13 gotcha 3). Entradas con `Appear
  entrance="confirmation"` (620 ms, 16 px) y las demoras exactas del mockup (380/440/520/600/680: no es un escalonado
  uniforme, por eso `delay` y no `index`). Sale el «zoom» de pantalla viejo (`ZoomIn`, sin reduce motion); el Stack sigue
  con su fundido nativo (`screenOptions.zoomIn`). Arriba `inset + 25` (los 72 del mockup con su barra de estado de 47),
  columna máx. 460 como antes, barra con «Ver mis reservas» `medium` (54/16) y «Seguir explorando» de texto. «Pagado con
  Nequi, ref. … (prueba)» con la coma del mockup (antes «·»): `payment-routes.test` cambió ese texto.
  `Payment.referenceText` («· ref.») queda porque lo usa el detalle de reserva; T14 puede pasar a `methodAndReference`,
  que es el texto de `FinalReservaDetalle`. «+ 1 paso más en la app» en singular; «Código de reserva» e «Itinerario»
  como el mockup (antes en mayúsculas). Estados sin confirmación (carga, error, cancelada): solo «Volver» en la fila de
  52 (la barra vacía de antes) y `StatusMessage` con «Ver mis reservas» tonal. (f) **Copiar el código**: no hay
  `expo-clipboard` y en esta tarea no se podía instalar nada ni reconstruir el dev build, así que `copyText` usa el
  `Clipboard` del núcleo de RN 0.88: deprecado pero presente (módulo nativo en Android e iOS, `react-native-web` en web).
  En desarrollo avisa UNA vez «Clipboard has been extracted from react-native core…» al primer «Copiar código» (el
  getter de `react-native` corre recién al usarlo; un import profundo avisaría al cargar la app). Pasarse a
  `expo-clipboard` es cambiar solo `features/shared/clipboard.ts` + instalarlo y reconstruir (pide OK, podría ir con el
  rebuild de T18). Tras copiar, snackbar «Código copiado.» a 20 sobre la barra (alto medido; el mockup no lo dibuja).
  (g) `/exito` es un `Redirect` a Mis reservas (legado, lo cubre `startup.test`): no tiene interfaz que restilar.
  Gotchas: (1) `withRepeat(…, -1)` con relojes reales (pruebas de la vista del resultado y de rutas) no colgó ni
  enlenteció (4,5 s y 7,5 s): el efecto cancela la animación al desmontar. (2) Un `View` con rol `alert` no sale en
  `getByRole` si no es `accessible` (como L6 gotcha 6). (3) Con el mock de Reanimated de las pruebas de rutas el check y
  el arco terminan al instante: su movimiento se prueba solo en las unitarias con `jest.useFakeTimers()`. (4) La
  opacidad del pulso hay que leerla ANTES de avanzar el reloj (a los 275 ms ya va por .51). (5) `jest.mock` de un módulo
  que todavía no existe hace fallar la suite entera: así se vio el rojo de «copiar».
  Para T13/T14/T17: T17 engancha «faltan datos del viajero» al principio de `pay()` (antes de `run`, de `reserve` y de
  `resumePending`: si faltan, navegar y salir sin crear nada); la vista no cambia. T14 tiene `Payment.methodAndReference`.
  T13/T14 pueden reusar `font()` de `checkout-type.ts` si les sirve, o el patrón de `TypeStyle` local.
  Pago de prueba de punta a punta (para el orquestador, con la UI nueva y SOLO los datos de prueba del README, «Datos de
  prueba de Wompi (sandbox)», que la app repite en «Modo de prueba»): ficha → elegir fecha → «Reservar» → en «Confirmar
  y pagar» ajustar «¿Cuántos viajan?» con + / − (opcional; tocar «Modo de prueba — no se cobra dinero real» despliega
  los datos) → «Pagar con Wompi» en la barra (crea la reserva) → en el WebView «Pago de prueba con Wompi» elegir el medio:
  tarjeta `4242 4242 4242 4242` con vencimiento futuro y CVC de 3 dígitos cualquiera (`4111 1111 1111 1111` =
  rechazada), Nequi `3991111111` (`3992222222` = rechazado), PSE banco `1` (`2` = rechazado), Daviplata OTP `574829`
  (`932015` = rechazado) o Bancolombia eligiendo el resultado en la pantalla de simulación → la app intercepta
  `https://diverso.app/pago/resultado?id=…` y muestra «Confirmando tu pago» (arco + 2.º paso latiendo) → aprobado:
  `/reserva/:id` con el pop del check, el código (probar «Copiar código») y «Pagado con …, ref. … (prueba)». Cerrar con
  la ✕ deja «Cerraste el pago…» y «Ya pagué, verificar»; volver a abrir el checkout de la misma fecha muestra la
  pendiente con «Completar pago».
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 150 suites + 1 omitida,
  1924 pasan, 6 omitidos; antes de T12 eran 144 suites y 1866). Pruebas nuevas o rehechas: `checkout-design.test.tsx`
  (16: cabecera, resumen con foto y sin foto, personas y su bloqueo con la reserva creada, el singular, la tarjeta de
  Wompi y sus píldoras, «Modo de prueba» con `expanded`, el aviso de 30 min, oscuro, resumen, barra, «Procesando…», la
  cabecera del WebView y su progreso, la pendiente y el error), `payment-steps.test.ts` (7: paso activo según el estado
  del pago), `payment-result-design.test.tsx` (9: arco, título, pasos, aprobado, pendiente, rechazado, oscuro, el giro
  y el pulso, y sin movimiento con reduce motion), `confirmation-text.test.ts` (6: etiqueta de método y referencia, corte
  del itinerario y «+ 1 paso más»), `BookingSuccessView.test.tsx` (12: título, código, copiar el código, detalle, sin
  pago ni itinerario, «+ 1 paso más», «+ 2 pasos más», barra, oscuro, el check, su pop/anillo/tick y que no anima con
  reduce motion), `BookingConfirmationView.test.tsx` (4), `clipboard.test.ts` (1), +1 en `refund-payment.test.ts`
  (`methodAndReference`), +1 en `BottomActionBar.test.tsx` (teclado), +1 y los tokens nuevos en `motion.test.ts`, +3 en
  `checkout-pending.test.tsx`. Los de flujo (`CheckoutView.test`, `checkout-pending.test`, `payment-routes.test`, los VM)
  siguen con el mismo comportamiento; solo cambiaron `completePending` → `pay(PENDING_BOOKING, …)`, el «·» → «,» del pago,
  el 14 → 26 de la barra y cómo se reconoce el botón principal. Sin emulador, adb ni la app real (prohibido en esta tarea:
  «Pagar con Wompi» crea una reserva real en la base alojada; no se levantó Metro): la comparación con `FinalCheckout`,
  `FinalPago` y `FinalConfirmacion` en claro y oscuro, el arco y el pulso reales, el pop del check, el portapapeles real
  y su aviso de desarrollo, el teclado sobre la barra, TalkBack/VoiceOver y el pago de prueba de punta a punta (Wompi
  sandbox) quedan para el orquestador y T21.
- L16 (T13, 2026-11-27; commits 42f5284 `Button` `danger`, 5fc39a8 textos de las tarjetas y del detalle, fdd5882
  `CancelBookingSheet` en lugar del diálogo, 0742b0c Mis reservas como `FinalReservas`, b3e9ab6 entrada y salida del
  snackbar). Qué quedó: `Button({ variant: 'danger' })` (fondo `danger`, texto `surface`; presionado a .8 como los demás).
  En `src/features/bookings/booking-format.ts`: `departureText` («mié 2 dic, 09:00»; sin hora «sáb 5 sept»), `countdown`
  («hoy», «mañana», «en N días»), `refundText` («Reembolso de prueba aprobado, 100 %, $ 330.000», el más reciente, con
  «%» y «$» pegados; «Sin reembolso» si se canceló una pagada sin devolución; null si no aplica), `refundTone`
  (`positive` aprobado/pendiente, `negative` rechazado/sin reembolso), `bookingStatus(b, now)` → `{ tone, label }`
  (Confirmada, Realizada, Pendiente, Cancelada, Completada), `dateBox(b)` → `{ day, month }`, `BookingTab` +
  `bookingTabOptions(próximas, historial)` («Próximas (2)» / «Historial (16)») y `previewRefunds(preview)`;
  `cancellationMessage`, `cancellationPolicyText` y `travelersText` sin cambios. `components/CancelBookingSheet({ visible,
  code, preview, onKeep, onConfirm, onClosed })` sobre `BottomSheet` (`cancel-booking-sheet`, velo «Mantener la reserva»,
  caja `cancel-booking-refund`); `useBookingActions` devuelve `cancelSheet` (antes `dialog`): la MISMA hoja en la lista y en
  el detalle, con su contenido montado hasta `onClosed` y una sola respuesta por apertura. `BookingCard` reescrita
  (`booking-card-{id}`, `booking-header` de 118, `date-badge`, `booking-status`, `booking-code`, `booking-departure-{id}`,
  `booking-footer-{id}`, `booking-footer-row-{id}`; exporta `refundColor(tono, paleta)`), `BookingPhoto` sobre la paleta,
  `BookingsSkeleton` (3 × 236, radio 26). `BookingsView`: «Mis reservas» 28/800 a `inset + 7`, `SegmentedControl`
  `bookings-tabs` (`tabs`) a 16, la lista `bookings-list` a 14 dentro de un `Appear` `bookings-list-entrance`
  (`sideways`, `listEntranceFrom(tab)`), 14 entre tarjetas y padding 2/16/holgura; vacíos y error con `StatusMessage`.
  `Snackbar`: `snackbarEntering` / `snackbarExiting` y `Timings.snackbarIn` (300) / `snackbarOut` (460); `SnackbarHost`
  le da una `key` por aviso. Salen `CancellationDialog`, `BookingHeader` y `BookingTabs`.
  Decisiones y desvíos: (a) «hoy» y «mañana» en minúscula (como los pide T13: siguen a la salida en la misma línea, «mié 2
  dic, 09:00 en 6 días», a 8 en la marca); antes «Hoy»/«Mañana» con « · ». La salida lleva coma (mockup) en la tarjeta y
  en el detalle. (b) Mes de la caja con `SHORT_MONTH_NAMES` en mayúscula («SEPT»), como la caja de «Elige la fecha» (L12
  d; antes una lista fija con «SEP»). (c) La tarjeta ya no muestra el punto de encuentro (el mockup no lo trae; sigue en
  el detalle): cambió la prueba de jerarquía. Historial: la tarjeta entera al 85 %; salen la foto desaturada
  (`saturate(.45)`) y el texto al 72 %. «Realizada» va en el tono de «Completada». (d) Pendiente de pago (sin mockup):
  «Cancelar» en el pie como las demás y debajo, a la derecha, «Ya pagué, verificar» (texto chico) y «Completar pago»
  (primario chico). «Reseñar» es `tonal` chico con la estrella llena; «Ya dejaste tu reseña» 13/700 `muted`. (e) Presionar
  la parte de arriba achica la tarjeta ENTERA a .985 en 160 ms (el `:active` del mockup es de la tarjeta): un
  `Animated.View` con escala y no `PressableScale`, porque las acciones tienen que ser hermanas del botón (lector de
  pantalla, L16 de la migración). (f) La lista entra entera de costado (no escalonada), como `frsIn`/`frsIn2`; se mueve
  con el thumb: «Próximas» entra desde la derecha y «Historial» desde la izquierda. La `key` por pestaña re-monta la lista
  (vuelve arriba al cambiar de pestaña); recargar al volver del detalle o la reseña no la re-monta (no pierde el scroll).
  (g) Hoja: el reembolso en una caja `tonal` con `onMint` y `rotate-ccw` si devuelve algo (`previewRefunds`: `applies` y
  % > 0) y en `dangerContainer`/`onDangerContainer` con `alert-circle` si no; antes el texto iba en `primary`/`error` solo
  según `applies` (con `applies` y 0 % ahora va en rojo, como dice su texto). Botones `medium` (54/16) en el contenido,
  no en un pie fijo (como el mockup). (h) `danger` sin token nuevo: el texto es `surface` (blanco sobre el rojo en claro,
  el fondo oscuro sobre el rojo claro en oscuro; como `onError` de la capa vieja); el contraste lo cubre la prueba de
  `Button`. (i) Snackbar (L6 h): entra subiendo 20 px en 300 ms y sale bajando 10 px en 460 ms, enfática, con
  `entering`/`exiting` de Reanimated; con reduce motion de una. La salida se suma a los 3,8 s (no se recortó la duración
  del anfitrión). Cambia en TODAS las pantallas con aviso. (j) Vacíos con `StatusMessage` (`file-text`, `compass`,
  `wifi-off`, mismos textos); «Todavía no hay historial.» queda como texto 15/500 `muted`.
  Gotchas: (1) `screen.unmount()` en medio de una prueba y volver a montar dio «overlapping act() calls» y la prueba
  siguiente del archivo no encontraba nada: un montaje por prueba. (2) El `entering` de un `Animated.View` llega al
  anfitrión en RNTL: `props.entering(values).initialValues` dice desde dónde entra (así se prueba la dirección de la
  lista y el snackbar). (3) Los worklets de `entering`/`exiting` no pueden llamar a `easingFor` (JS normal): la
  configuración se arma fuera, a nivel de módulo (como `appearEntering`). (4) La hoja en pruebas de rutas se cierra al
  instante (el mock de Reanimated llama al callback de `withTiming`); en unitarias con reloj falso hay que avanzar 600 ms.
  Para T14: `useBookingActions` ya da la hoja al detalle; `refundText`/`refundTone`/`refundColor`, `bookingStatus` y el
  `danger` sirven allí.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 151 suites + 1 omitida,
  1989 pasan, 6 omitidos; antes de T13 eran 1944). Pruebas nuevas o rehechas: `booking-format.test.ts` (+18: salida con
  coma, «hoy»/«mañana»/«en 6 días», reembolso y su tono, estados, caja de fecha, contadores, `previewRefunds`),
  `CancelBookingSheet.test.tsx` (9, reemplaza a `CancellationDialog.test`: diálogo, 100 %/50 %/0 % con sus colores,
  botones, confirmar, mantener y el velo, oscuro), `cancel-booking.test.tsx` (+2: la lista y el detalle abren la MISMA
  hoja; el velo la cierra sin cancelar), `BookingsView.test.tsx` (+15: diseño de la tarjeta, presión, acciones por
  estado, cabecera y contadores, entrada de costado y reduce motion), `Button.test.tsx` (+3), `Snackbar.test.tsx` (+3) y
  `motion.test.ts`. Sin emulador, adb ni la app real (prohibido en esta tarea: cancelar una reserva pagada pide un
  reembolso real a Wompi sandbox): la comparación con `FinalReservas` y la hoja de `FinalReservaDetalle` en claro y oscuro,
  el thumb y la entrada de costado reales, la hoja con su resorte, el back de Android con la hoja abierta, el snackbar
  animado y TalkBack/VoiceOver quedan para el orquestador y T21.
- L17 (T14, 2026-11-27; commits 915c38f estrellas y etiqueta, d1c76cf reseña como `FinalResena`, 2908381 detalle como
  `FinalReservaDetalle`). Qué quedó: en `src/ui/components/rating/Rating.tsx` (se importa de ahí, no del índice):
  `RATING_NAMES`, `MAX_RATING`, `ratingName(n)`, `RatingPicker({ value, onChange, disabled, accessibilityLabel =
  'Calificación', testID = 'rating-picker' })` (radios `rating-star-{n}`, con `-glyph` y `-lit`) y `RatingLabel({ rating })`
  + `ratingLabelEntering`; en el tema `Timings.starColor` (160 `ease`), `ratingLabel` (220 `ease-out`) y `statusColor` (300
  `ease`). `ReviewForm` reescrito (`review-plan`, `review-plan-photo`, `MAX_COMMENT` 500) y `ReviewView` con
  `ScreenHeader`, el progreso de la marca y `StatusMessage`. `BookingDetail` reescrito (`DETAIL_HERO_HEIGHT` 240;
  `booking-detail-scroll`, `-hero`, `-hero-gradient`, `-sheet`, `-status`, `-code`, `-data`, `-payment`, `-bar` y
  `booking-top-bar`) y `BookingDetailView` con el marco «Volver» + esqueleto; «Ver plan» es `openPlan(router, id)` sin
  foto. `planTopBarMetrics(inset, alto de la foto = 340)` y `PlanTopBar({ testID })`; `statusPillColors(tono, paleta)`
  exportado de `StatusPill`. Salen `InfoRow` y `Badges`.
  Decisiones y desvíos: (a) Estrellas: `radio` «4 de 5: Buena» con `checked` solo la elegida, dentro de un `radiogroup`
  «Calificación» (mockup); antes `button` «4 de 5 estrellas» con `selected` en todas las llenas (las pruebas cambiaron esos
  nombres). Encendidas en la marca y apagadas en `starOff` (antes oro/`outline`). El color de un glifo no se anima: van dos
  estrellas apiladas y la encendida se funde en 160 ms; la escala va con el pop de 260 ms (`Timings.starPop`): encendida
  1,08, presionada .88; sin escala con reduce motion. (b) La etiqueta («¡Excelente!», 17/800 marca) se re-monta por
  calificación con un `entering` de 6 px y 220 ms `ease-out`; tocar la misma estrella no la re-anima (el mockup sí). (c)
  Comentario: campo propio (no hay primitiva multilínea): 150 de alto, radio 20, borde 1,5 `borderStrong`, foco con la
  marca y el halo `focusRing`, el placeholder del mockup, etiqueta 14/700 arriba (también es el nombre accesible) y el
  contador 12/600 abajo a la derecha. «Publicar reseña» es el primario grande con `send`; mientras envía, `loading`
  (ocupado) y estrellas y campo bloqueados. El botón y «Reseña verificada…» van fijos abajo, fuera del scroll (el `bottom:
  34px` del mockup → abajo máx(16, zona segura)). El resumen pone la fecha del plan o, si no viene, la salida congelada
  (antes solo la del plan). (d) Detalle: la foto y la hoja scrollean juntas (el mockup pone «Volver» dentro de la foto que
  scrollea); como la ficha (L12 b), «Volver» de vidrio 48 queda fijo arriba y, cuando la hoja llega a él, aparece
  `PlanTopBar` (reusada con 240: umbral 240 − 28 − 82 − 16 = 114 con 24 de zona segura) y los íconos de la barra de
  estado pasan de claros a los del tema. La barra va DEBAJO del scroll (no encima) para no tapar el final. (e) Barra:
  cancelada no hay ninguna (como el mockup; antes quedaba «Ver plan»); si no, «Ver plan» y al lado «Cancelar» (aún no
  sale), «Reseñar» (`tonal` con la estrella, ya viajó) o «Ya dejaste tu reseña» (13/700 `muted`); `medium` con `minHeight`
  52 (16/800; el mockup 15/800). Pendiente de pago (sin mockup): «Completar pago» (primario) y «Ya pagué, verificar»
  (texto) en el contenido, debajo de la tarjeta de datos, sin textos nuevos. (f) Tarjeta de datos: la salida 14/800 con
  la cuenta en la marca (dos textos a 8, se parten), «2 personas, $ 330.000» con coma, el pago con
  `Payment.methodAndReference` («Nequi, ref. … (prueba)», sin «Pagado con», como el mockup) y el reembolso con comas, los
  dos con sangría de 25; ícono de una persona (`user`, el del mockup; la confirmación usa `users`). (g) Itinerario: se
  reusa `ConfirmedItinerary` de la confirmación con TODOS los pasos (hora 13/800 de la marca en 44; sin línea de tiempo,
  el mockup no la trae: la prueba de `itinerary-line` cambió por una de pasos en orden); la política es
  `CancellationPolicyCard` de la ficha. (h) Estado: píldora propia que funde fondo y texto en 300 ms al cambiar de tono
  (cancelar), con el color de origen y destino en shared values escritos en el mismo efecto (sin un cuadro con el color
  nuevo antes de empezar); también se funde al cambiar el tema. El código va en `inverse`/`onInverse` (#10261D/#FFF del
  mockup; en oscuro se invierte). (i) Cargando o con error: la fila de 52 con «Volver» tonal (como la confirmación) y un
  esqueleto de foto + hoja (oculto al lector), o `StatusMessage` con «Reintentar» tonal (sale `TopBar`). (j) Quedan sin
  uso para T20: `Payment.referenceText`, `ItineraryStepRow` y `CancellationCard` de `ui/components/plan/Plan.tsx` y
  `theme.components.dialog`.
  Gotchas: (1) El `rerender` de RNTL reemplaza el árbol entero, sin los providers de `renderWithTheme`: para cambiar la
  calificación se usa un arnés con estado. (2) Un `getByText` exacto no encuentra un `Text` con hijos `Text` (el padre
  suma todo): salida y cuenta regresiva son hermanos. (3) `PlanTopBar` y el esqueleto van ocultos al lector: las pruebas
  los buscan con `includeHiddenElements` (y los títulos repetidos de la barra no cuentan). (4) La herramienta de edición
  no encuentra textos con ` ` escrito como escape en el fuente: se editan por partes.
  Para T15: `planTopBarMetrics(inset, alto)` + `PlanTopBar({ testID })` sirven para cualquier pantalla con foto + hoja; la
  agencia aún usa `CollapsibleHeader`.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 152 suites + 1 omitida,
  2022 pasan, 6 omitidos; antes de T14 eran 151 y 1989). Pruebas nuevas o rehechas: `rating.test.tsx` (+12: nombres,
  `radiogroup` y `checked`, tocar, deshabilitado, medidas y colores, encender y crecer, presión, reduce motion, oscuro, la
  etiqueta y su entrada), `ReviewView.test.tsx` (+4 y 3 rehechas: estrellas marcadas, contador que sigue lo escrito,
  bloqueo mientras publica, resumen del plan, pregunta/campo/botón y el foco), `booking-detail-design.test.tsx` (15, nuevo: foto y vidrio,
  hoja, datos, itinerario y política, barra, «Ver plan» sin origen, cancelada sin barra con reembolso, cancelar con el
  fundido de 300 ms, ya viajó, reseñada, pendiente, barra de estado y barra de arriba, oscuro, cargando),
  `BookingDetailView.test.tsx` (pago y reembolso con comas, cancelada sin barra, itinerario), `PlanTopBar.test.tsx` (+1) y
  `motion.test.ts`. El «resultado al volver» (`returnResult`) no cambió: siguen verdes `cancel-booking.test` (el detalle
  recarga la lista solo con cambios), «reseñar desde el detalle y publicar» y «al volver de la reseña Mis reservas se
  recarga». Sin emulador, adb ni la app real (prohibido: publicar una reseña o cancelar escriben en la base alojada): la
  comparación con `FinalReservaDetalle` y `FinalResena` en claro y oscuro, el resorte real de las estrellas, la etiqueta
  que entra, el teclado sobre el comentario, la barra de arriba y los íconos de la barra de estado del detalle, el fundido
  del estado y TalkBack/VoiceOver quedan para el orquestador y T21.
- L18 (T15, 2026-11-27; commits f9db15a RNT en el VM y textos, e71a3e0 `useHeroTopBar`, 66e0772 lista como
  `FinalAgencias`, 1074e9b página como `FinalAgencia`). Qué quedó: `src/features/agencies/agency-format.ts` con
  `AGENCY_SORT_OPTIONS` (las opciones del segmentado, de `LABEL_AGENCY_SORT`), `verifiedCountLabel(n)` («11
  verificadas», «1 verificada»), `agencyRatingLabel(a)` («4.7 (17)»; null sin reseñas) y `agencyAccessibilityLabel(a)`.
  `useAgencyViewModel` suma `rntNumber`: el del primer plan cuya agencia embebida traiga un RNT no vacío
  (`plans[0].agency` en la práctica); null sin planes o sin agencia embebida. `components/AgencyParts.tsx`: `AgencyCover`
  (la portada llena su marco; sin foto o si falla, `mint` con la tienda `onMint`; el fallo se recuerda por URL),
  `AgencyAvatarRing({ agency, size, ring, color })` (`AgencyAvatar` de size − 2 × ring dentro de un aro del color de lo
  que tiene detrás) y `AgencyMeta({ agency, size: 'card' | 'page' })`. `AgencyCard` reescrita (`agency-card-{id}`, con
  `-cover`, `-avatar` y `-meta`; `AGENCY_CARD_COVER_HEIGHT` 112; `memo`), `AgenciesView` (`agencies-header`,
  `agencies-sort`, `agencies-scroll`, `agencies-list`, `agencies-list-item-{id}`), `AgencyContent` reescrita
  (`AGENCY_HERO_HEIGHT` 220; `agency-scroll`, `agency-hero`, `agency-hero-gradient`, `agency-sheet`, `agency-column`,
  `agency-avatar-ring`, `agency-meta`, `agency-rnt-card`, `agency-rnt-icon`, `agency-plans-rail`, `agency-top-bar`) y
  `AgencyView` (marco con «Volver» + esqueleto). `src/features/plan/use-hero-top-bar.ts`: `useHeroTopBar(altoDeLaFoto)`
  → `{ metrics, scrollY, onScroll, photoOnTop, lightStatusBar }`, lo que tenía `BookingDetail` (que ahora lo usa). En
  pruebas, `tests/support/paint-order.ts` con `paintsAbove(arriba, abajo)`.
  Decisiones y desvíos: (a) **Avatar encima de la portada**: RN no tiene contextos de apilamiento como CSS; entre
  hermanos gana el `zIndex` y, si empatan, el que va después en el árbol. En la tarjeta el cuerpo (con el avatar) va
  DESPUÉS de la portada y con `zIndex: 1`; en la página la hoja va después de la portada dentro del scroll y con `zIndex:
  1`. `paintsAbove` sube hasta el ancestro común y compara esos dos hermanos (también contra la foto y el degradado). Un
  `zIndex` en el avatar mismo no serviría (no escapa de su padre); ninguno lleva `elevation` (en Android también
  ordena). (b) Se conserva `AgencyAvatar` (logo o iniciales sobre `agencyColor`), como la ficha (L12 h), y no las
  iniciales sobre la marca del mockup. El aro va por dentro del tamaño, como el `border-box` del mockup (52 = 46 + 2 × 3,
  68 = 60 + 2 × 4): las iniciales salen de 17,5 y 22,8 (mockup 16 y 22) porque `AgencyAvatar` usa 0,38 × su lado. (c)
  Meta: «4.7 (17)» en un solo texto (antes «4.5» y «(2)» por separado: dos aserciones de `agencies.test` cambiaron), sin
  el pin de la ciudad (el mockup no lo trae), `flexWrap` con 10/2 en la tarjeta y 12/2 en la página; la ciudad con
  `flexShrink: 1` y sin `numberOfLines`, así una que sola no cabe también se parte. «Nueva» es `NewPlanBadge` (la píldora
  menta de los planes). (d) La tarjeta es un botón con el resumen como nombre («Café y Montaña Tours, verificada RNT,
  puntaje 4.7 con 17 reseñas, Fredonia, 3 planes»; «nueva» sin reseñas): antes solo el nombre, y el lector no oía ni el
  puntaje ni la ciudad. (e) «N verificadas» = la cantidad de agencias (`agencias_publicas` solo devuelve las de
  `agencia_habilitada`); sin agencias o cargando no se muestra. El segmentado (`radio`, «Ordenar agencias») se oculta
  solo sin agencias y sin carga, como antes. (f) Lista: título + segmentado fijos fuera del scroll como Mis reservas
  (`inset + 7`, 16, 14); el `ScrollView` envuelve también el esqueleto, el error y el vacío para que se pueda tirar para
  actualizar en todos los estados (como antes). Se re-escalona con `key={sort}`: entran las primeras 6 (`Entrances.agencies`
  480 ms / 14 px, `Stagger.tightStep` 50 ms), como `PlanCardList`; recargar no re-anima. En > 640, `Grid` (no se pierde la
  vista ancha de web). Esqueleto 3 × 186 de radio 26 (antes 210/28). Error y vacío con `StatusMessage` (`wifi-off`,
  `storefront`) y los mismos textos; `Reintentar` tonal `medium`. (g) Página: como el detalle de la reserva (L17 d),
  «Volver» de vidrio FIJO (el mockup lo pone dentro de la foto que scrollea) y `PlanTopBar` con el nombre cuando la hoja
  llega a los botones (umbral 220 − 28 − 82 − 16 = 94 con 24 de zona segura); íconos claros en la barra de estado sobre la
  portada. Sale `CollapsibleHeader` de la agencia. En pantallas anchas, columna de 720 centrada (como la ficha) y la
  portada a todo el ancho. (h) RNT: la tarjeta «Agencia verificada» va siempre (toda agencia pública está habilitada) y la
  línea «Registro Nacional de Turismo {rnt}» solo si el VM lo tiene; una sola parada para el lector. Sale el
  `VerifiedBadge` («Verificada RNT») de la página. (i) Carril: `PlanRailCard variant="agency"` en un `Rail` de 220 con los
  primeros `SECTION_RAIL_LIMIT` (10), como los de Explorar; el título cuenta todos («Planes publicados (12)») y «Ver todos»
  los lista. Va dentro de la hoja con margen −16 (de borde a borde) y −2 arriba (los 2 de `Rail` para la escala ya
  cuentan en los 16 del mockup); abajo 36 + los 4 de `Rail` + zona segura. «Ver todos» (14/700 de la marca, nombre
  accesible «Ver todos los planes de {agencia}») hace `push(AppRoutes.agencyPlans(id))` y la lista de T8 vuelve con
  «Volver» a la página. Sin planes: «Planes publicados (0)», «Esta agencia no tiene planes disponibles por ahora.» (15/500
  `muted`) y ni «Ver todos» ni carril. Las tarjetas ya pasan la ref y la foto a `openPlan` (L13 l): el transform no pidió
  nada más. Sin comparar en el carril (como el mockup y como antes). (j) Cargando, error o no encontrada: la fila de 52
  con «Volver» tonal (antes `TopBar`), y un esqueleto de portada + hoja (oculto al lector) o `StatusMessage` con los
  mismos textos. El back de Android sigue siendo el del navegador, como antes (abierta en frío sin historial cierra la
  app, como L13 vio en la ficha): no se tocó. (k) `useHeroTopBar`: el scroll en el hilo de UI, el umbral en un shared
  value (L12), el foco (la barra de estado es una pila) y `photoOnTop` eran idénticos en el detalle de la reserva y la
  página; se extrajo en vez de copiarlo (refactor sin cambio de conducta: sus pruebas no cambiaron). (l) Quedan sin uso
  en `src` para T20: `CollapsibleHeader` (+ `headerMetrics`), `features/catalog/components/PlanCard.tsx` (solo lo prueba
  `score-and-headers.test`), `pageTitleStyle` y `VerifiedBadge` (solo desde `PlanCard`). `Grid` sigue (la lista ancha de
  Agencias y `PlanCardList`).
  Gotchas: (1) En RNTL 14 un elemento anfitrión tiene `parent` y `children` (solo anfitriones) y es el MISMO objeto
  mientras su nodo vive (test-renderer guarda un `WeakMap`): así sube `paintsAbove` y así se prueba que reordenar
  re-monta las tarjetas (`not.toBe` el elemento anterior, con un `toBe` antes de cambiar el orden para que no pase de
  casualidad). (2) El `radiogroup` del segmentado no sale en `getByRole` (no es `accessible`, L6 gotcha 6): por `testID`.
  (3) `getAllByTestId(/^agency-card-/)` ahora también encuentra `-cover`, `-avatar` y `-meta`: las pruebas que cuentan
  tarjetas usan `/^agency-card-ag-[a-z]+$/`. (4) ESLint no está instalado en `apps/viajero` (`expo lint` lo instalaría):
  `npx eslint` lo baja a la caché de npx y falla por no haber `eslint.config.*`; no usarlo.
  Para T16 en adelante: `useHeroTopBar(alto)` + `PlanTopBar({ testID })` sirven para cualquier foto + hoja; `paintsAbove`
  para probar superposiciones (el avatar de Perfil, T18).
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 155 suites + 1 omitida,
  2073 pasan, 6 omitidos; antes de T15 eran 152 y 2022), sin avisos de `act`. Pruebas nuevas o rehechas:
  `agency-format.test.ts` (6), el VM de la agencia (+4: `rntNumber`), `agencies-list-design.test.tsx` (20: cabecera y
  contador, esqueleto, `radiogroup`, orden con `sortAgencies`, re-escalonado, tarjeta, portada sin foto, avatar y su aro,
  avatar encima de la portada, tipografía, meta que se parte, «Nueva», botón y su nombre, holgura, recarga, error, vacío,
  rejilla, oscuro), `agency-page-design.test.tsx` (20: portada, «Volver», barra de estado y barra de arriba, hoja, avatar
  y su aro, avatar encima de la portada, nombre y meta, RNT, descripción, «Ver todos», carril, `openPlan` con la ref de la
  foto, tope de 10, sin planes, recarga, cargando, error, no encontrada, oscuro, columna ancha), `agencies.test.tsx` (+1 de
  punta a punta con el router real: «Ver todos» → `/agencia/{id}/planes` → «Volver»; textos nuevos) y
  `score-and-headers.test.tsx` (Agencias y la página ya sin `TopBar` ni cabecera colapsable). Sin emulador, adb ni la app
  real (prohibido en esta tarea): la comparación con `FinalAgencias` y `FinalAgencia` en claro y oscuro, el avatar encima
  de la portada en Android e iOS, el corte de la meta con ciudades largas, el thumb y el re-escalonado reales, el snap del
  carril, el transform desde el carril de la agencia, la barra de arriba y los íconos de la barra de estado, y
  TalkBack/VoiceOver quedan para el orquestador y T21.
- L19 (T16, 2026-11-27; commits 022bf7e pausa en el guard, 22cc8f5 pausa en `SessionProvider` + `AppNavigation`,
  30659c7 fases del view model, 1d37654 `LoginPhotoFan`, ef451d3 botón «Apariencia», e2ec382 login como `FinalLogin`,
  155e743 `Button` `mutedText` + `Checkbox` `textSize`, 6f779db consentimiento como `FinalConsentimiento`). Qué quedó:
  `sessionRedirect({ …, holdAuthScreen })` e `isScreenVisible({ …, holdAuthScreen })` (D-l): con la pausa, quien ya
  tiene sesión no sale de la pantalla de acceso (`isAuthScreen`: hoy solo `/login`) en ningún estado del
  consentimiento; sin sesión, o en cualquier otra ruta, no cambia nada. `SessionProvider`: `Session.holdAuthScreen` y
  `useAuthScreenHold()` → `{ hold, release }` estables (en un contexto aparte, así el login no se re-pinta al cambiar
  la pausa; sin provider no hacen nada); `AppNavigation` la pasa a `useGuard` y a `screenLayout`.
  `useLoginViewModel({ auth, demoAccount, authScreen, reduceMotion })` con `LoginPhase` (`form | loading | done`),
  `phase`, `loading` (derivado), `finishEntrance()` y `AUTH_HOLD_LIMIT_MS` (2000). `src/features/auth/login-photos.ts`
  con `LOGIN_FAN_PHOTOS` (`left` Guatapé, `center` el Peñol, `right` Santa Fe): el ÚNICO lugar de los `require`.
  `components/LoginPhotoFan({ phase, onGathered, liftOriginY })` + las puras `fanPose(lado, pose)` y `poseForPhase`,
  `FAN_LIFT_END` (960) y `LOGIN_FAN_HEIGHT` (290; `login-fan`, `login-fan-{left,center,right}` y su `-image`).
  `components/AppearanceButton` y, en el tema, `THEME_MODES`, `themeModeLabel` y `nextThemeMode`. `LoginView` y
  `LoginForm` reescritos (`login-screen`, `login-content`, `login-column`, `login-form`, `login-card`,
  `login-appearance`; locales `DemoAccountButton` y `LegalLinks`). Tokens: `Timings.fanCenter` (700 enfática),
  `fanFade` (500 `ease`), `loginFormOut` (420 enfática) y `loginFormFade` (320 `ease`). `Button({ variant: 'mutedText' })`
  y `Checkbox({ textSize: 'small' | 'regular' })` (13/19 o 14/21). `ConsentCheckboxes({ variant: 'inline' | 'card',
  errorMessage })` sobre la casilla Niebla; `ConsentView` restilado (`consent-screen`, `consent-scroll`,
  `consent-icon`, `consent-card`, `consent-divider`, `consent-actions`, `consent-checking`). Salen `BrandPanel` y
  `WelcomeHummingbird` (nadie más los usaba).
  Decisiones y desvíos: (a) **La pausa**: el view model la prende ANTES de `signIn` (supabase-js avisa la sesión nueva
  antes de responder) y la suelta cuando el abanico termina de subir (`onGathered` → `finishEntrance`, a los 960 ms),
  al fallar, al tope de 2 s (contado desde que entró, no desde el toque: con red lenta la reunión se ve igual), al
  instante con reduce motion y al desmontarse (una pausa olvidada dejaría a cualquiera con sesión clavado en el login).
  Solo al entrar: crear cuenta no pausa (lo decide T17 con su ruta). (b) Al soltarla el view model vuelve a `form`: con
  sesión el guard desmonta el login en ese mismo render (`screenLayout`), así que eso solo se ve si no hubo sesión (no
  debería pasar) y la pantalla no queda vacía. (c) El final de «listo» es el fondo solo (como el mockup antes de su
  catálogo); Explorar entra con el fundido nativo de `(tabs)` (`fadeThrough`, 320 ms) al soltar. No se adelanta la
  suelta a los 700 ms del `fl-cat` del mockup: al soltar, el guard cambia el login por su fondo vacío y se cortaría el
  final del abanico. (d) Si al soltar el consentimiento todavía se está verificando (red lenta, más de ~1 s), se pasa
  por el progreso de `/consentimiento` como antes: D-l no lo cubre. (e) **«Crear cuenta nueva» sigue como hoy**:
  `/registro` nace en T17, así que cambia al modo registro de esta misma pantalla (la tarjeta suma el nombre y las
  casillas, y el título pasa a «Crea tu cuenta» con su subtítulo); T17 lo cambia por `push` a `/registro`. (f)
  **Abanico**: poses en px y grados con el orden de CSS (`translate` y después `rotate`); `rotate(-12deg)
  translateX(-6px)` corre la foto sobre su eje girado → (d·cos θ, d·sin θ) = (−5,87, 1,25). Resortes con `withTiming` +
  bezier (D-g): `fanEnter` con las demoras 150/230 y `fanSpread` para «cargando», el error y «listo». El `scale(1.25)`
  es desde el centro de la PANTALLA, como `.fl-fan { inset: 0 }`: `transformOrigin` = alto de la ventana / 2 − (zona
  segura + 9). Cada foto es un marco con la sombra `floating` (solo el `boxShadow`: el borde del token oscuro achicaría
  la foto) y el recorte adentro (`overflow: hidden` en el mismo nodo cortaría la sombra en Android); se pintan
  izquierda, derecha, centro (los `z-index` 1/2/3) y son decorativas. El colibrí va dentro del abanico (sube con él) y
  «Apariencia» fuera (se queda), como el mockup. (g) **Reduce motion**: el abanico quieto en −9° / 0° / 9° en las tres
  fases (el CSS con 1 ms saltaría a ±12° al cargar; «sin resortes ni giros»), sin entradas, el formulario no baja y la
  pausa se suelta al instante. (h) **Login**: en un scroll con las distancias del mockup (9 / 26 / 218 / 6 / 20) en vez
  de posiciones absolutas, para que entre en pantallas bajas y con el teclado (sigue el `KeyboardAvoidingView`);
  columna de 420 centrada en pantallas anchas (sale el panel de marca de más de 640). «Entrar» 17/800 (L5 b) con el
  progreso de `Button` en vez del anillo del mockup; sigue ocupado en «listo» mientras el formulario se va. Campos
  `Field` (foco de L5 d; sin el tracking de 2 px de la contraseña). «Cuenta demo» (solo `__DEV__`, rellena igual que
  antes): contorno `borderStrong` de 46 con el matraz, más tenue que el `outline` de `Button`, local; antes se llamaba
  «Usar cuenta demo». Enlaces legales con rol `link`, 13/600 `muted`, sin el subrayado que pone el navegador al
  mockup. El error es una caja `dangerContainer` con `alert-circle` (una parada, `alert`). «Apariencia»: el ícono
  dice el modo (teléfono, sol, luna; el mockup dibuja el sol), el nombre «Apariencia: {modo}» y además
  `announceForAccessibility` (un nombre que cambia en el botón enfocado no siempre se relee). (i)
  **Consentimiento**: escudo con alerta (`shield-alert`, 34) en un círculo menta de 72, título 28/34 (`screenTitle` con
  la interlínea del mockup), párrafo 15/23 `body`, centrados; tarjeta con borde (no flota), relleno 18, 14 entre las
  casillas y el separador `divider`; los dos botones fijos abajo, fuera del scroll (siempre a mano): «Aceptar y
  continuar» (56) y «Cerrar sesión» `mutedText` de 48 (el mockup lo pinta en `muted`, no en la marca: variante nueva).
  Aire arriba y antes de la tarjeta: 73 / 73 (el mockup) en pantallas de 760 o más y 32 / 32 en las bajas, para que la
  segunda casilla no quede bajo los botones. Verificando: el progreso de la marca en lugar de la tarjeta y sin
  «Aceptar»; sin poder verificar: la caja `dangerContainer` que se anuncia y «Reintentar» primario en lugar de
  «Aceptar». El aviso de las casillas dice «Debes aceptar ambos documentos para continuar.» (antes «…para crear tu
  cuenta.», que aquí no aplica; el registro lo conserva). Textos y conducta iguales (atrás bloqueado, guardar, error).
  (j) `ConsentCheckboxes` pasa a la casilla Niebla (22, radio 7, enlaces en la marca a 700 subrayados); el aviso
  arranca a 34 (caja + aire) en vez de 48. (k) `ButtonSpinner` queda (lo usa Perfil hasta T18).
  Gotchas: (1) El efecto del abanico dependía de un objeto `{ x, y, rotate }` nuevo en cada render: cada tecla en el
  formulario reiniciaba las animaciones y atrasaba el aviso de «listo». `useMemo` sobre los shared values (prueba
  «re-pintar sin cambiar de fase…»). (2) En las pruebas de rutas (mock de Reanimated) «listo» termina al instante y la
  pausa se suelta enseguida: la espera se prueba en las unitarias con reloj falso; la de rutas comprueba que con la
  sesión ya avisada y `signIn` sin responder el login sigue montado. (3) Si el servidor falso responde en la misma vuelta,
  React junta los renders y «cargando» no se ve: las pruebas de fases usan una compuerta. (4) El relleno de un
  `ScrollView` va en `contentContainerStyle`, no en `style`. (5) Una prueba con `<StrictMode>` no sirvió para detectar
  un efecto repetido (pasaba con y sin la protección): no se dejó ni la prueba ni la protección.
  Para T17: sumar `/registro` a `isAuthScreen` (`session-redirect.ts`) y a `safeDestination`; «Crear cuenta nueva» →
  `push` a la ruta nueva; `useLoginViewModel` y `LoginForm` pierden el modo registro (nombre, casillas, `toggleMode`,
  el atrás de Android del modo); `ConsentCheckboxes` `inline` ya es Niebla a 13/19. Para T18: `THEME_MODES` /
  `themeModeLabel` para el segmentado de Apariencia.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 161 suites + 1 omitida,
  2144 pasan, 6 omitidos; antes de T16 eran 155 y 2073). Pruebas nuevas o rehechas: `session-redirect.test.ts` (+5),
  `global-state.test.tsx` (+2), `tests/app/auth-screen-hold.test.tsx` (4, con las rutas reales: la pausa frena al guard,
  al soltarla va al inicio o al consentimiento, y «Cuenta demo» + «Entrar» con la sesión avisada antes de responder),
  `login-view-model.test.ts` (+10: fases, la pausa antes de `signIn`, `finishEntrance` una vez, tope de 2 s, error,
  reduce motion, desmontar, crear cuenta sin pausa), `LoginPhotoFan.test.tsx` (11), `theme-mode.test.ts` (2),
  `AppearanceButton.test.tsx` (2), `login-design.test.tsx` (16), `ConsentCheckboxes.test.tsx` (8, rehecha),
  `consent-design.test.tsx` (9), `Checkbox.test.tsx` (+1), `Button.test.tsx` (+4) y los tokens de `motion.test.ts`;
  `LoginView.test.tsx` y `legal.test.tsx` cambian solo textos. `startup.test.tsx` sin cambios y en verde. Sin
  emulador, adb ni la app real (prohibido en esta tarea): la comparación con `FinalLogin` y `FinalConsentimiento` en
  claro y oscuro, el resorte real del abanico, la reunión al entrar con la cuenta demo y la llegada a Explorar sin
  pantallas vacías, el teclado sobre la tarjeta, el `transformOrigin` en Android (y en web), las fotos con su sombra en
  Android y TalkBack/VoiceOver (anuncio de «Apariencia») quedan para el orquestador y T21.
  **Corrección (35c7935; el orquestador midió ~0,6 s de fondo solo entre el abanico y Explorar)**: la pausa se suelta cuando el abanico EMPIEZA a subir (260 ms después de «listo», antes a los 960 del final), el abanico ya no se apaga solo (sale `fanFade`; lo tapa el fundido de la pantalla que entra), el login no pasa al fondo vacío del guard al soltarla (`AuthScreenLayout`: una vez a la vista queda montado hasta que la navegación lo quita) y con sesión sigue en «listo» mientras se va (sin sesión vuelve al formulario); tope de 2 s, error, reduce motion y crear cuenta sin cambios; jest 162 suites + 1 omitida, 2153 pasan, 6 omitidos; sin emulador.
- L20 (T17, 2026-11-27; commits cb61a1d modelo y reglas del paso 2, 5828e05 `ProfileRepository` sobre `ProfileApi`,
  2423dd5 `profiles` en `Dependencies` con un adaptador provisional, 271d511 guard de `/registro` y `/registro/datos`,
  58bd4b7 view model del registro, 1624888 view model de «Completa tus datos», 15c5b4c `useKeyboardHeight` compartido,
  76529e9 «Completa tus datos» como `FinalDatos`, 7ca3b65 el registro a `/registro` como `FinalRegistro`, ba7b3b2 los
  datos del viajero antes de abrir Wompi, también al reintentar). Qué quedó: en `core`, `DocumentType` (`as const`,
  claves en inglés y valores de la BD `cc`/`ce`/`ti`/`pasaporte`/`ppt`) + `LABEL_DOCUMENT_TYPE` en `enums.ts`;
  `models/traveler-details.ts` con `TravelerDetails`, `parseBirthDate(texto, now)` → `{ ok, date }` o `{ ok: false,
  problem: 'incomplete' | 'nonexistent' | 'future' | 'tooEarly' }`, `isValidBirthDate`, `maskBirthDate`, `formatBirthDate`,
  `BIRTH_DATE_MIN_YEAR` (1900), `normalizeDocumentNumber`, `documentNumberProblem(tipo, texto)` (`empty | digitsOnly |
  alphanumericOnly | length`), `isValidDocumentNumber`, `isNumericDocument`, `DOCUMENT_NUMBER_MIN/MAX_LENGTH` (4/20),
  `normalizePhone`, `isValidPhone`, `maskPhone`. `Profile` suma `createdAt`, `birthDate`, `documentType`,
  `documentNumber`, `photoPath` y `hasTravelerDetails`; `fromMap` lee las columnas de 0019 como opcionales.
  `data/services/profile-api.ts` (`ProfileApi`: `currentUserId`, `profile`, `updateProfile`, `uploadPhoto`,
  `removePhotos`, `signedPhotoUrl`; `PROFILE_PHOTOS_BUCKET`) y `data/repositories/profile-repository.ts`
  (`ProfileRepository({ api, clock })`: `current`, `updateTravelerDetails`, `updateBasics`, `uploadPhoto({ bytes,
  contentType })`, `removePhoto`, `photoUrl(path)`; `PROFILE_PHOTO_URL_SECONDS` 3600, `ProfilePhotoType`).
  `Dependencies.profiles`; en la app real `new ProfileRepository({ api: new ProvisionalProfileApi({ client }) })`
  (`src/composition/provisional-profile-api.ts`); en pruebas `tests/support/fake-profile-repository.ts`
  (`FakeProfileRepository`, `testProfile({ withDetails })`, `TEST_TRAVELER_DETAILS`) y `testDependencies` lo trae CON
  datos. En el router: `AppRoutes.signUp` (`/registro`), `travelerDetails` (`/registro/datos`), `travelerDetailsFrom(ubicación)`
  (`?desde=`, contrato) e `isPaymentLocation`; `isAuthScreen` suma `/registro` y `safeDestination` lo descarta. En
  `features/auth`: `useSignUpViewModel` + `signUpFieldErrors`, `views/SignUpView` (`screen-SignUpView`, `signup-card`,
  `signup-content`), `components/LegalLinks` (sale de `LoginForm`), `useTravelerDetailsViewModel({ profiles, from,
  onDone, clock })` (+ `DEFAULT_DETAILS_INTRO`, `PAYMENT_DETAILS_INTRO`, `DOCUMENT_INPUT`), `views/TravelerDetailsView({
  from })` (`screen-TravelerDetailsView`, `traveler-details-card`, `-scroll`, `-bar`, `signup-progress-segment`) y
  `components/DocumentTypeSelect` (`document-type-select`, `-button`, `-chevron`, `-menu`, `-option-{tipo}`,
  `DOCUMENT_MENU_HEIGHT`); rutas `src/app/registro/{index,datos}.tsx`. `useLoginViewModel`/`LoginForm`/`LoginView`
  pierden el modo registro (nombre, casillas, `toggleMode`, el atrás de Android del modo); «Crear cuenta nueva» hace
  `push('/registro')`. En `features/shared`: `loggableError(e)` (solo tipo y código) y `use-keyboard-height.ts` (sale de
  `PayBar`). En checkout: `traveler-details-gate.ts` (`travelerDetailsMissing(profiles, contexto)`);
  `useCheckoutViewModel({ bookings, profiles }, { vibrate?, onMissingTravelerDetails })` y
  `usePaymentResultViewModel({ gateway, profiles }, { …, onMissingTravelerDetails })`. `fakeRouter.dismissTo`.
  Decisiones y desvíos: (a) **`retryPayment` también exige los datos** (criterio del orquestador: reintenta el pago de
  una reserva ya creada, es otra puerta a Wompi). Las dos puertas usan el mismo `travelerDetailsMissing`, que pregunta
  al perfil EN CADA intento (dentro de `run`/`retryingPayment`, así el doble toque sigue bloqueado mientras consulta) y
  solo bloquea si el perfil se leyó y no los tiene; si no se pudo leer, sigue y lo registra con `loggableError`. Sin
  datos, `pay` sale ANTES de `reserve`/`resumePending` (no crea, no retoma, no consulta la pendiente, no abre Wompi) y
  la vista hace `push(travelerDetailsFrom(checkout(plan, fecha)))`; el resultado del pago, con `desde` = su misma URL
  (`?id=` o `?reserva=`). (b) **Volver a `desde` con `router.dismissTo`**: si el checkout sigue en la pila, vuelve a ESA
  instancia (conserva las personas y la pendiente: «el pago sigue donde estaba»), y si no (enlace directo) la abre en
  su lugar (`POP_TO` del `StackRouter` del fork: busca por nombre de ruta; si no está, reemplaza). Al volver NO se abre
  Wompi solo: el viajero toca «Pagar» otra vez (ahora sí pasa). `desde` pasa por `safeDestination` y además no puede
  ser `/registro/datos` mismo; uno inválido se ignora y la pantalla es el paso 2 del registro. (c) **Dos modos de la
  pantalla**: sin `desde` es el paso 2 del registro («Paso 2 de 2» y «Completar después» → Explorar, OK-8); con `desde`
  no tiene sentido ninguno de los dos (no es el registro y saltarlo no deja pagar), «Volver» regresa al checkout, y si
  `desde` es un pago (`isPaymentLocation`) el texto bajo el título pasa a «Antes de pagar, completa tus datos: las
  agencias los necesitan…» (el texto del encargo; sin `desde` de pago, el del mockup). Con eso T18 puede usar
  `travelerDetailsFrom('/perfil')`. (d) **`profiles` en la app real sin 0019** (lo pedía el encargo: «sin romper
  nada»): `ProvisionalProfileApi` lee la fila como hoy (`select()` = `*`, sin nombrar columnas nuevas) y NO escribe nada
  (guardar, foto y URL firmada lanzan `StateError` sin tocar el servidor). Si la fila no trae `tipo_documento` (base sin
  0019), `profile()` lanza: el perfil de viajero «no se puede leer» y el checkout NO bloquea el pago. Si leyera la fila
  vieja tal cual, `hasTravelerDetails` daría false para todos y nadie podría pagar, porque guardar los datos todavía
  falla. Consecuencia hasta T19: el registro llega a «Completa tus datos», pero «Guardar y continuar» muestra «No pudimos
  guardar tus datos…» (queda «Completar después»), y cada pago deja un `console.warn` con `StateError`. T19 reemplaza el
  adaptador por `ProfileApiSupabase` (anotado en T19). (e) **`hasTravelerDetails` = los cuatro campos del paso 2**
  (fecha, tipo, número y celular no vacíos); la foto no cuenta. El formulario pide los cuatro. (f) **Reglas**: la fecha
  es `DD/MM/AAAA` con máscara que nunca deja una barra al final (borrar se lleva la barra), real (31/02 no), desde 1900 y
  no futura en Bogotá (hoy sí); el número se guarda sin puntos, espacios ni guiones y en mayúsculas, solo dígitos en
  CC/CE/TI/PPT y letras y dígitos en pasaporte, de 4 a 20 (el `check` de D-f; no se fijó un largo por tipo para no
  rechazar documentos válidos); el celular son 10 dígitos que empiezan por 3, con máscara «310 456 7890», y si se pega
  con 57 adelante se quita (se guarda como hoy `telefono`: «3104567890»). `ProfileRepository.updateTravelerDetails`
  repite las reglas (`ArgumentError` sin llamar al servidor). (g) **Privacidad (R7)**: ni el número ni la fecha van a
  `console.warn`: los VM registran `loggableError(e)` = tipo + código (un error de check de Postgres trae la fila en
  `details` y uno de tipo de dato, el valor en el mensaje); el repositorio no registra errores; sus fotos huérfanas solo
  dicen que no se pudo borrar. (h) **Diseño `FinalDatos`**: fila de «Volver» a `inset + 5` con la barra de 2 tramos de 6
  (`progressbar` «Paso 2 de 2», una parada) y el texto 13/700; título 28/34 y texto 15/500/22 `muted` a 24; tarjeta
  flotante 18/12 a 24 del título; campos `Field` de 60 (12/600 y 16/600 como dejó T2, el mockup trae 700; sin el tracking
  de 0,02 em del número); el tipo es un campo de 60 con la flecha que gira 180° en 260 ms enfática y un menú `radiogroup`
  de `radio`s flotante (a 66, radio 20, relleno 6, sombra `menu`, opciones de 48 con radio 14, la elegida en
  `selectedTint` 800 con el check de la marca; el mockup usa #E8F4EE) que entra con `Timings.menu` (260, resorte de las
  hojas: opacidad, −6 px y 0,97 desde arriba); con reduce motion sin entrada ni giro. El menú se superpone a lo que
  sigue (`zIndex` 5 al abrir) y el scroll suma `DOCUMENT_MENU_HEIGHT − 130` abajo mientras está abierto para que se vea y
  se toque entero; se cierra al elegir, al tocar el campo, al enfocar otro campo, al tocar fuera (un fondo transparente
  bajo la tarjeta; el título deja pasar los toques) y con el atrás de Android. Aviso Ley 1581 12/600/18 con el candado
  15 de la marca. Abajo `BottomActionBar` con `keyboardHeight` (sube con el teclado): «Guardar y continuar» (56, con
  progreso) y «Completar después» `mutedText` (el mockup no lo trae, OK-8). Entradas `Appear` `form` (560/14) con la
  tarjeta 80 ms después. El error de guardado es la caja `dangerContainer` del login (`alert`) dentro de la tarjeta.
  Teclado del número `number-pad` o `default` (pasaporte, con `autoCapitalize: 'characters'`); la fecha `number-pad`
  (`maxLength` 10) y el celular `phone-pad`. Al abrir rellena con lo que el perfil ya tenga (si todavía no se escribió
  nada). Sin historial (la cuenta recién creada) «Volver» y el atrás de Android van a Explorar en vez de cerrar la app.
  (i) **Diseño `FinalRegistro`**: «Volver» tonal a `inset + 5`, «Crea tu cuenta» 30/36/800 (`TypeScale.display`) con el
  subtítulo 15/500/22 `muted` y el colibrí de 52 de la marca a la derecha, tarjeta flotante 18/10 a 26, campos con ícono
  (`user`, `mail`, `lock`): «Nombre completo» con el placeholder «Nombres y apellidos», «tu@correo.com» y «Mínimo 6
  caracteres»; las casillas (`ConsentCheckboxes` `inline`) con el relleno 8/4/6 del mockup; «Crear cuenta» 56 (800, no
  700: L5 b) y «Ya tengo cuenta — entrar» de texto (46; el mockup 44); los enlaces legales abajo con un espaciador
  (`flexGrow`, mínimo 24) en un scroll con `KeyboardAvoidingView` como el login. «Volver» y «Ya tengo cuenta — entrar»
  hacen `safeGoBack(router, '/login')`. Mismos textos y avisos que tenía el modo registro («Escribe tu nombre», «Correo
  inválido», «Mínimo 6 caracteres», «Debes aceptar ambos documentos para crear tu cuenta.», «No pudimos crear la cuenta.
  ¿Ese correo ya está registrado?»). (j) **Guard**: sin sesión `/registro` se ve y `/registro/datos` va a `/login`; con
  sesión y al día `/registro` → `/registro/datos`; con el consentimiento sin confirmar, `/registro` va a
  `/consentimiento?desde=%2Fregistro%2Fdatos` (al aceptar sigue con el paso 2, no vuelve al formulario de la cuenta).
  `/registro` es pantalla de acceso (`isAuthScreen`): no pasa al fondo vacío al irse (`AuthScreenLayout`), así «Completa
  tus datos» entra encima. Crear la cuenta NO pausa el guard: el VM del registro ni recibe la pausa. Si GoTrue pidiera
  confirmar el correo (sin sesión al registrarse), la pantalla se queda en el formulario sin aviso, como antes con el
  modo registro (con la confirmación apagada, que es la configuración actual, no pasa). (k) Transiciones: las dos rutas
  quedan con la de los flujos (`sharedAxisX`); al crear la cuenta el guard hace `dismissAll` + `replace`.
  Gotchas: (1) `cat > archivo` sin redirigir la entrada se quedó esperando la terminal y colgó el shell 2 min (se mató la
  tarea): los scripts de edición van a un archivo del scratchpad con la herramienta de archivos o con un heredoc
  `<<'EOF'` (comillas: sin expansión de backticks ni `${}`). Volvió el gotcha 9 de L4 en un `node -e` con backticks. (2)
  Con `renderHook` y un doble que responde en la misma vuelta, React junta los renders y un `[false, true, false]` de
  estados no se ve (L19 gotcha 3): se mira el estado final. (3) Un `Pressable` hermano (el fondo que cierra el menú) no
  recibe toques que caen sobre un hijo de otro hermano: el título lleva `pointerEvents: 'none'` en el estilo (el prop no
  existe en `Appear`) y la columna `box-none`. (4) Los enlaces dentro del texto de una casilla se buscan con `getByText`,
  no por rol (la casilla es una sola parada). (5) `BackHandler.addEventListener` tipa la escucha con un evento: en las
  pruebas se llama como `(l as () => unknown)()`, como `LoginView.test`.
  Para T18: el aviso «Completa tus datos» de Perfil puede llevar a `AppRoutes.travelerDetailsFrom(AppRoutes.profile)` (vuelve
  a Perfil al guardar, sin «Paso 2 de 2» ni «Completar después»); `useProfileViewModel` sigue con `auth.currentProfile()`
  (ya trae los campos nuevos) y puede pasar a `profiles.current()`, pero OJO: con `ProvisionalProfileApi` y una base sin
  0019 `profiles.current()` lanza, así que Perfil fallaría hasta T19 si cambia de fuente antes. `profiles.updateBasics`,
  `uploadPhoto`, `removePhoto` y `photoUrl` existen pero el adaptador provisional los rechaza: con el fake en Jest y
  contra la base real recién en T19. Para T19: `ProfileApiSupabase` en `profile-api.ts` reemplaza a
  `ProvisionalProfileApi` (borrar archivo y prueba) en `real-dependencies.ts`; el seed debe darle datos completos a la
  cuenta demo, si no, con 0019 aplicada el checkout la manda a «Completa tus datos».
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 170 suites + 1 omitida,
  2289 pasan, 6 omitidos; antes de T17 eran 162 y 2153), sin avisos de `act`. Pruebas nuevas o rehechas:
  `core/models/traveler-details.test.ts` (19: 31/02, futura, antes de 1900, «hoy» de Bogotá, máscaras, número por tipo,
  celular), `core/models/profile.test.ts` (7: `fromMap` con y sin columnas nuevas, `hasTravelerDetails`),
  `core/data/repositories/profile-repository.test.ts` (14: columnas, reglas, foto nueva antes de borrar la vieja, fallos),
  `composition/provisional-profile-api.test.ts` (5) y `dependencies.test.tsx` (`profiles`), `router/routes.test.ts` (+2),
  `router/session-redirect.test.ts` (+6), `features/shared/error-message.test.ts` (+1 `loggableError`),
  `auth/view-models/sign-up-view-model.test.ts` (8), `auth/view-models/traveler-details-view-model.test.ts` (24: no envía
  si falta algo, guarda y navega, con `desde` vuelve ahí, error sin el número ni la fecha en el registro, «Completar
  después» sin guardar, `desde` inválido, máscaras, tipos), `auth/views/TravelerDetailsView.test.tsx` (24),
  `auth/views/SignUpView.test.tsx` (15), `login-view-model.test.ts` y `LoginView.test.tsx` sin los casos del modo
  registro (pasaron a las de `/registro`) y con «Crear cuenta nueva» → `/registro`, `app/route-names.test.tsx` (+8:
  `/registro` sin y con sesión, `/registro/datos` sin y con sesión y con `desde`, login → registro → «Volver», crear la
  cuenta → datos → «Completar después» → Explorar, y → «Guardar y continuar» → Explorar), checkout: VM (+6: sin datos no
  reserva ni abre Wompi, tampoco retoma la pendiente, con datos igual, se vuelve a preguntar en cada pago, perfil
  ilegible no bloquea, doble toque), `CheckoutView.test.tsx` (+3, con la URL exacta `/registro/datos?desde=%2Fcheckout%2Fplan-1%2Ffecha-1`),
  `payment-result-view-model.test.ts` (+3 de `retryPayment`) y `payment-routes.test.tsx` (+2 de punta a punta con el
  router real: checkout → datos → guardar vuelve al MISMO checkout con las 2 personas, sin recargar el plan, y el pago
  sigue; «Intentar de nuevo» → datos → vuelve a `/pago/resultado`). `startup.test.tsx` y las pruebas de checkout de
  antes, en verde (solo cambió cómo se arma el VM en dos de ellas). Sin emulador, adb ni la app real (prohibido en esta
  tarea; tampoco se crearon cuentas ni se escribió en Supabase): la comparación con `FinalRegistro` y `FinalDatos` en
  claro y oscuro, el menú con su resorte y los toques sobre la parte que sobresale de la tarjeta (Android con Fabric),
  el teclado sobre la barra, las máscaras con el teclado real, la transición registro → datos, el atrás de Android y
  TalkBack/VoiceOver quedan para el orquestador y T21; el registro de punta a punta contra la base, para T19.
  Verificación del orquestador (2026-11-27, emulador Pixel 9 Pro XL 448×997 dp, cuenta demo, sin crear cuentas ni
  pagar): tsc limpio y jest 170 suites + 1 omitida, 2289 pasan. En el dispositivo, `/registro/datos` sin `desde`:
  «Paso 2 de 2», máscaras de fecha y celular con el teclado real, el menú abre con la flecha girada, las opciones que
  sobresalen de la tarjeta SÍ reciben toques (Pasaporte cambia el placeholder a «AB123456»), el atrás de Android con el
  menú abierto lo cierra sin salir, el aviso «Este documento solo lleva números.» con letras en CC, «Guardar y
  continuar» con datos válidos muestra la caja «No pudimos guardar tus datos…» sin llamar al servidor (`save:
  StateError`), y «Completar después» → Explorar. Con `desde` de checkout: sin barra ni «Completar después», con el
  texto «Antes de pagar…»; abierta por enlace desde Explorar, «Volver» vuelve a Explorar (hay historial, `safeGoBack`).
  Dos arreglos (7a08f31): (1) abrir el menú no soltaba el campo enfocado: con el teclado en pantalla de un teléfono, el
  teclado se quedaba sobre las opciones (el emulador con teclado físico lo escondía; `mInputShown` seguía en true) →
  `Keyboard.dismiss()` al tocar el campo del tipo; (2) en un teléfono alto el contenido del scroll terminaba bajo la
  tarjeta y el fondo `absoluteFill` que cierra el menú no cubría el hueco hasta la barra (tocar ahí no lo cerraba y el
  toque siguiente caía en una opción) → `flexGrow: 1` en el contenido. No visto en el dispositivo: `/registro` (hay que
  cerrar sesión y volver a entrar con la contraseña de la cuenta demo), el modo oscuro de las dos pantallas, el
  teclado en pantalla sobre la barra y la transición registro → datos: quedan para T21. Un caso suelto (la fecha tomó
  el foco y cerró el menú justo después de un Fast Refresh) no se repitió en dos intentos.
- L21 (T18, 2026-11-27; commits 6e51517 `expo-image-picker` + `expo-file-system` y el plugin con los permisos en
  español, ed4b3b8 splash oscura sobre el fondo Niebla, 83325e3 cámara y galería (`devicePhotoPicker`), 32484d8 view
  model con borrador, guardar y foto, 7ddfc66 `Field` contorneado + `menuEntering` compartido, 3340317 `ProfileAvatar`
  y `EditProfileSheet`, 72d4ea2 Perfil como `FinalPerfil`, 3a7356e leer la foto con `fetch` en web, f160ee3
  `expo-image-picker` cargado al elegir la foto). Qué quedó: dependencias (OK-2, con `npx expo install`)
  `expo-image-picker ~58.0.10` y `expo-file-system ~58.0.15` directas; en `app.json` el plugin `expo-image-picker` con
  `photosPermission` «Diverso usa tu galería solo para elegir la foto de tu perfil.», `cameraPermission` «Diverso usa la
  cámara solo para tomar la foto de tu perfil.» y `microphonePermission: false` (bloquea `RECORD_AUDIO`: no hay video), y
  la splash oscura en `#0E1613` (`darkPalette.background`; L4 gotcha 8, la imagen es transparente). En
  `features/profile`: `photo-picker.ts` (`PhotoSource` `camera | library`, `PickedPhoto { uri, contentType }`,
  `PickPhotoResult` `picked | canceled | denied | unsupported`, la interfaz `PhotoPicker { pick, read }`,
  `PHOTO_PICKER_OPTIONS` = `mediaTypes: ['images']`, `allowsEditing`, `aspect: [1, 1]`, `quality: .5`,
  `photoContentType(asset)` y `devicePhotoPicker`); `profile-format.ts` (`travelerSinceText(createdAt)` «Viajero desde
  noviembre de 2026» con el mes de Bogotá y `phoneText(phone)` «+57 310 456 7890»); `useProfileViewModel({ auth,
  profiles }, { photoPicker })` con `phone`, `travelerSince`, `showDetailsNotice`, `photoUrl`, `photoKey`, `avatarPop`,
  `canEdit`, `edit` (`open`, `name`, `phone`, `phoneError`, `saving`, `message`, `pop`, `initial`, `hasPhoto`,
  `photoUri`, `photoKey`), `openEdit`, `cancelEdit`, `setDraftName`, `setDraftPhone`, `pickPhoto(source)`,
  `removePhoto`, `save(): 'saved' | 'unchanged' | 'failed' | null` y los textos `LOAD_ERROR`, `SAVE_ERROR`,
  `PHOTO_UPLOAD_ERROR`, `PHOTO_REMOVE_ERROR`, `CAMERA_DENIED_MESSAGE`; `components/ProfileAvatar({ size, initial,
  photoUri, photoKey, pop })` (`-photo`), `components/EditProfileSheet({ draft, email, onChangeName, onChangePhone,
  onPickPhoto, onRemovePhoto, onCancel, onSave })` (`edit-profile-sheet`, `-avatar`, `-name`, `-phone`, `-email`,
  `photo-source-menu`), `InfoCard` restilada (`trust-card`, `-icon`) y `ProfileView` (`profile-scroll`,
  `profile-column`, `profile-card`, `profile-avatar`, `traveler-details-notice`, `section-basic-info`, `basic-info`,
  `basic-info-{name,email,phone}`, `basic-info-icon`, `appearance-picker`, `legal-documents`, `sign-out-button`,
  `status-bar-backdrop`). Sale `AppearancePicker`. En `ui`: `Field({ variant: 'filled' | 'outlined' })` (`FieldVariant`)
  y `menuEntering` en `ui/components/motion` (sale de `DocumentTypeSelect`, que ahora lo importa). En pruebas:
  `tests/support/fake-image-picker.ts` y `fake-file-system.ts` (para `jest.mock(…, () => require(…))`), y
  `FakeProfileRepository` suma `photoFailure`, `photoUrlFailure`, `uploadedBytes`, `signedPaths` y `signedPhotoUrl`.
  Decisiones y desvíos: (a) **Dos fuentes hasta T19** (lo pedía el encargo: Perfil no puede romperse sin 0019): lo
  básico (nombre, teléfono, alta) sale de `auth.currentProfile()`, que funciona hoy, y el perfil de VIAJERO (datos del
  paso 2 y foto) de `profiles.current()`, en paralelo. Si el de viajero no se lee (con `ProvisionalProfileApi` y una
  base sin 0019 lanza `StateError`), la pantalla se ve igual, con la inicial y SIN el aviso «Completa tus datos» (no
  se sabe si faltan); se registra solo `loggableError`. Si falla lo básico pero el de viajero se lee, se muestra este;
  si fallan los dos, «No pudimos cargar tu perfil.» con «Reintentar» y «Editar perfil» deshabilitado. (b) **Nombre y
  teléfono**: hoy NO hay ningún camino que los escriba (`AuthRepository` solo lee `profiles`), así que «Guardar cambios»
  llama a `profiles.updateBasics` y, hasta T19, el adaptador provisional lo rechaza sin tocar el servidor: la hoja
  muestra «No pudimos guardar los cambios. Revisa tu conexión e intenta de nuevo.». No se agregó ninguna escritura
  nueva contra la base real. (c) **Borrador** (el mockup): nada toca el perfil hasta guardar, «Cancelar», el velo y el
  atrás lo descartan (no mientras guarda). Guardar escribe solo lo que cambió: primero nombre y celular, después la
  foto (`uploadPhoto` o `removePhoto`). El nombre vacío conserva el anterior (`d.name.trim() || st.name` del mockup);
  el celular vacío se guarda como null (deja de tener los datos del paso 2: vuelve el aviso), uno inválido no se envía
  y muestra en su campo el aviso de «Completa tus datos»; el celular solo se valida si cambió (un dato viejo que no es
  celular no traba guardar el nombre). Sin cambios, la hoja se cierra sin escribir ni avisar (el mockup avisa siempre).
  Si los datos se guardan y la foto falla, los datos quedan guardados, la hoja sigue abierta con el aviso de la foto y
  reintentar solo sube la foto. (d) **Foto**: «Cambiar foto» siempre (abre el menú «Tomar foto» / «Elegir de la
  galería») y «Quitar foto» (de texto) al lado solo si hay foto; el mockup tiene un solo botón que alterna entre los
  dos textos (para cambiar una foto habría que quitarla primero). El menú va en el flujo de la hoja, debajo de la fila
  de la foto (no flota: no tapa los campos ni necesita un fondo que lo cierre), con el estilo del menú del tipo de
  documento (radio 20, relleno 6, sombra `menu`, opciones de 48 con radio 14) y su entrada `menuEntering`; ícono de
  18 de la marca en cada opción. La foto elegida se ve en el avatar de 72 (pop) y se sube al guardar: bytes con
  `new File(uri).arrayBuffer()` (en web, `fetch(uri)`: `expo-file-system` no corre ahí) y `uploadPhoto({ bytes,
  contentType })`; el avatar pasa a la URL firmada nueva (si no se puede firmar, a la foto local recién subida). Un
  error de subida (o el archivo ya no está) no toca la anterior: aviso «No pudimos subir la foto. Tu foto anterior
  sigue igual.». La galería NO pide permiso (Android y iOS usan su selector de fotos); la cámara sí
  (`requestCameraPermissionsAsync`), y negado da «Para tomar la foto, permite el acceso a la cámara en los ajustes del
  teléfono.» sin abrirla. Si la cámara o la galería fallan al abrir: «No pudimos abrir la cámara/tu galería. Intenta de
  nuevo.»; un formato que el bucket no acepta (HEIC, GIF): «Esa foto no tiene un formato compatible. Elige una JPG, PNG
  o WebP.» (el tipo sale de `mimeType` o de la extensión). `expo-image-picker` se carga con `require` al elegir la
  foto, no al importar (como `react-native-webview`): su JS lanza al cargarse si falta el nativo, así que un dev build
  sin reconstruir o una OTA sobre un binario viejo no se cae al abrir Perfil; solo falla «Cambiar foto». (e) Los
  avisos de la hoja van en una caja `dangerContainer` con `alert` dentro de la hoja (como el login): el snackbar
  quedaría debajo del `Modal`. «Perfil actualizado.» sale al cerrar, 3,2 s (`SnackbarDurations.short`), a 112 (sobre la
  barra); sigue en 14/600 (el `Snackbar` de T2; el mockup de Perfil usa 14/700). (f) **Avatar** (`ProfileAvatar`): la
  foto con `expo-image` (`cacheKey` = la ruta, la URL firmada cambia cada hora) sobre `mint` mientras carga, o la
  inicial 800 en `onBrand` sobre la marca (36 en 92, 28 en 72); si la foto no carga, la inicial. La inicial va oculta al
  lector (el nombre está al lado); la foto se anuncia «Foto de perfil». Pop .85 → 1 en 420 ms (`Timings.avatarPop`) cada
  vez que sube el contador (guardar en el de 92, elegir foto en el de 72), nunca al montar; sin pop con reduce motion.
  (g) **Aviso «Completa tus datos»** (no está en `FinalPerfil`): tarjeta `warning` (radio 22, relleno 16) con
  `alert-circle` en un círculo `surface` de 40, «Completa tus datos» 15/800 y «Las agencias los necesitan para el seguro
  y la lista de viajeros. Sin ellos no puedes pagar.» 13/500/20 en `onWarning`, flecha; un solo botón (el texto va de
  pista) con la presión de las tarjetas. Lleva a `AppRoutes.travelerDetailsFrom(AppRoutes.profile)`; al guardar ahí
  vuelve a Perfil. **Perfil se recarga cada vez que toma el foco** (`useFocusEffect`, antes `useEffect`): así el aviso
  desaparece al volver, también si los datos se completaron desde el checkout; mientras recarga se ve lo anterior. (h)
  **Diseño `FinalPerfil`**: «Perfil» 28/36/800 a `inset + 7` dentro del scroll (como el mockup; la barra de estado se
  tapa con el fondo, como Explorar), 16 a los lados, 22 entre bloques y abajo la holgura de la barra (112); tarjeta de
  lista (26) con relleno 22/16/18, avatar 92 con el botón de cámara de 36 (`inverse`, borde 3 `surface`, a −2/−2, área
  táctil 44), nombre 20/800, «Viajero desde…» 14/600 `muted` (sin fecha de alta no se muestra) y «Editar perfil»
  contorneado de 42 (radio 21, 18 a los lados, lápiz 16). Secciones con título 16/800 (`cardTitle`, interlínea 21) a
  10; «Información básica» en una tarjeta interna con filas 14/16, ícono 18 de la marca en un círculo `background` de 36,
  etiqueta 12/700 `muted` y valor 15/700 de una línea; cada fila es una sola parada del lector («Teléfono: +57 310 456
  7890»); sin teléfono «Sin agregar». «Apariencia» con `SegmentedControl` `radio` (`THEME_MODES`/`themeModeLabel`, sin
  persistir, como antes). «Confianza»: `InfoCard` con `shield-check` y `lock` 20 en círculos menta de 40, título 15/800 y
  texto 13/500/20 `body`. «Documentos legales»: filas 15/700 + «Versión v2-2026-10» 12/600 y la flecha 18 `muted`, con
  el nombre «Política de tratamiento de datos, versión v2-2026-10» para el lector. «Cerrar sesión» `dangerOutline` de 52
  (16/800, el mockup 15/800; L5 b) con `log-out` 18 y el progreso mientras cierra. (i) **Hoja**: `BottomSheet` «Editar
  perfil» (velo «Cerrar sin guardar») con 16 entre piezas; Nombre y Teléfono con el `Field` contorneado nuevo (borde
  `borderStrong`, sin relleno; foco con la marca y el halo), 12/600 y 16/600 como el relleno (el mockup 700, L5 d);
  Teléfono con «+57», `phone-pad`, la máscara «310 456 7890» y el placeholder «300 000 0000»; el correo en una caja
  `background` de radio 18 (una sola parada: «Correo: … El correo es tu usuario para entrar y no se cambia desde
  aquí.»); «Cancelar» contorneado y «Guardar cambios» el CTA, de 54 (1 : 1,3), con progreso al guardar y todo
  bloqueado mientras tanto. El botón de cámara de la tarjeta abre la hoja (como el mockup), no el menú.
  Gotchas: (1) `git rm` deja el borrado preparado: el `git commit` siguiente lo incluyó aunque no estaba en su `git add`
  (el commit de los componentes borraba `AppearancePicker` con la vista vieja usándolo); se rehízo con `git reset --soft
  HEAD~2` y dos commits nuevos. (2) `import()` dinámico no corre en Jest («A dynamic import callback was invoked without
  --experimental-vm-modules»): la carga perezosa va con `require` tipado. (3) `jest.doMock` dentro de
  `jest.isolateModulesAsync` no se deshace al salir: el doble que lanza contaminó las pruebas siguientes del archivo; la
  prueba del dev build sin el nativo va en su propio archivo (`photo-picker-without-native.test.ts`). (4) En las
  pruebas `global` no tiene tipo (tsc): `globalThis.fetch`. (5) El nombre sale dos veces (tarjeta e «Información
  básica»): un `getByText(nombre)` encuentra dos; `consent-guard-review.test` busca «Santiago» dentro de `profile-card`.
  (6) jest-expo ya simula los módulos nativos (`ExponentImagePicker`), así que las pruebas que solo montan la app no
  necesitan `jest.mock`; las que eligen fotos usan los dobles de `tests/support`. (7) Para comprobar que la prueba de
  rutas de la recarga sirve, con `useEffect` en lugar de `useFocusEffect` falla (el aviso sigue al volver).
  Quedan sin uso para T20: `SectionLabel`, `OutlinedButton`, `TextButton`, `Divider` y `SegmentedButton` (solo los
  exporta `ui/components/index.ts`) y `features/shell/components/ButtonSpinner`.
  Para T19 (qué falta para que la foto funcione de punta a punta): `ProfileApiSupabase` en lugar de
  `ProvisionalProfileApi` (`profile()` con la fila completa; `updateProfile`; `uploadPhoto` a `profile-photos` con
  `contentType`; `removePhotos`; `signedPhotoUrl` con `createSignedUrl(path, 3600)`); el bucket privado y sus políticas
  para `<uid>/<timestamp>.<ext>` (jpg/png/webp, 5 MB) y el trigger de `foto_path` de 0019. La app no comprueba el
  tamaño antes de subir (con recorte cuadrado y calidad .5 suele quedar muy por debajo de 5 MB); si el bucket la
  rechaza, el aviso de subida. Con 0019 aplicada `profiles.current()` se lee: aparecen el aviso «Completa tus datos» y
  la foto, y el view model puede dejar `auth.currentProfile()` y leer solo `profiles.current()` (cambian las pruebas que
  usan el nombre de `FakeAuth`, como la de «Santiago»). Hasta entonces cada vez que Perfil toma el foco queda un
  `console.warn` con `StateError` (perfil de viajero ilegible). No se maneja `getPendingResultAsync` (Android que mata la
  actividad mientras la cámara está abierta: la foto se pierde y hay que elegirla de nuevo). El dev build se
  reconstruye por `expo-image-picker`, sus permisos y la splash (OK-3).
  Verificación: `npx tsc --noEmit` limpio y `npx jest` en verde antes de cada commit (al final 178 suites + 1 omitida,
  2406 pasan, 6 omitidos; antes de T18 eran 170 y 2291), sin avisos de `act`. Pruebas nuevas o rehechas:
  `tests/app-config.test.ts` (3: plugin con los permisos, splash oscura, versiones), `profile/photo-picker.test.ts` (10:
  opciones, galería sin permiso, cancelar, HEIC, cámara con permiso y negado, error al abrir, `photoContentType`, `File`
  y `fetch` en web), `profile/photo-picker-without-native.test.ts` (1), `profile/profile-format.test.ts` (6: medianoche
  UTC y año nuevo en Bogotá, teléfonos), `profile/view-models/profile-view-model.test.ts` (43, rehecha: borrador que no
  toca el perfil, nombre vacío, sin cambios, celular vacío e inválido, error al guardar sin datos en el registro, doble
  toque, foto cancelada, elegida, subida, URL sin firmar, error de subida y de lectura sin borrar la anterior, datos
  guardados con la foto fallida, permiso negado, errores al abrir, quitar, perfil ilegible sin aviso ni error),
  `profile/components/ProfileAvatar.test.tsx` (8), `profile/components/EditProfileSheet.test.tsx` (14),
  `profile/views/ProfileView.test.tsx` (22, rehecha: «Viajero desde» con 1 dic 03:30 UTC → noviembre, información
  básica, aviso con y sin datos y con perfil ilegible, apariencia, cerrar sesión, editar y guardar con el pop y el
  snackbar de 3,2 s, error amable, foto de la galería de punta a punta con los dobles, subida fallida, permiso negado,
  quitar foto), `profile/views/profile-design.test.tsx` (23: claro y oscuro con `StyleSheet.flatten`), `Field.test.tsx`
  (+4), `motion/menu-entering.test.ts` (1), `route-names.test.tsx` (+1: Perfil → aviso → guardar → Perfil sin el
  aviso, con el router real) y `consent-guard-review.test.tsx` (el nombre dentro de la tarjeta). Las rutas no
  cambiaron. Sin emulador, adb ni la app real (prohibido en esta tarea; tampoco se reconstruyó el dev build ni se tocó
  Supabase): la comparación con `FinalPerfil` en claro y oscuro, la hoja con su resorte y el teclado, el menú de la
  foto, la cámara y la galería reales con sus permisos en español, el recorte cuadrado, el pop, el snackbar, la splash
  oscura y TalkBack/VoiceOver quedan para el orquestador (tras el rebuild, OK-3) y T21; guardar y la foto de punta a
  punta, para T19.
  Verificación del orquestador (2026-11-27, emulador Pixel 9 Pro XL, cuenta demo, sin crear cuentas ni pagar): tsc
  limpio y jest 178 suites + 1 omitida, 2406 pasan. **Rebuild del dev build de Android (OK-3) hecho**: en el worktree
  de ruta corta `C:/dv/vb` en 73a6a4d, `npm install`, `expo prebuild --platform android --clean --no-install`,
  `local.properties` con `cmake.dir` y `gradlew assembleDebug` (BUILD SUCCESSFUL, 10 min 48 s). El APK de 235 MB (4
  ABI) no entraba en el emulador (470 MB libres: «Requested internal only, but not enough space»); se reempaquetó con
  `-PreactNativeArchitectures=x86_64` (76 MB, 37 tareas) y `adb install -r` conservó la sesión y la conexión a Metro.
  El manifiesto final trae `CAMERA` y no `RECORD_AUDIO`. En el dispositivo: Perfil en claro y oscuro (tarjeta con la
  inicial, «Viajero desde noviembre de 2026», información básica con «+57 310 456 7890», segmentado que cambia el
  tema, Confianza, documentos con «Versión v2-2026-10», «Cerrar sesión»), sin el aviso «Completa tus datos» (perfil de
  viajero ilegible sin 0019, `console.warn` con `StateError`) y sin taparse con la barra de estado. Hoja «Editar
  perfil» igual a `FinalPerfil`; guardar un nombre distinto muestra «No pudimos guardar los cambios…» y Perfil no
  cambia (también con el teclado abierto: `keyboardShouldPersistTaps` de `BottomSheet`); «Cancelar» no toca nada.
  Cámara: el permiso del sistema (en Android el texto NO se personaliza: el `cameraPermission` en español es solo de
  iOS); negado → «Para tomar la foto, permite el acceso a la cámara en los ajustes del teléfono.»; concedido → la
  cámara del emulador, la foto, el recorte cuadrado (`ExpoCropImageActivity`) y la foto en el avatar de 72 con «Quitar
  foto». Galería: el selector del sistema sin pedir permiso (en este Android pide «Done» aun con una sola foto),
  cancelar no cambia nada, elegir → recorte → la foto en la hoja (el aviso de la cámara se limpia). Guardar con foto →
  «No pudimos subir la foto. Tu foto anterior sigue igual.» y el avatar grande sigue con la inicial; «Quitar foto»
  vuelve a la inicial. Detalle menor: el aviso de cámara negada sigue a la vista si después se abre la galería y se
  cancela. Bundle viejo: un Fast Refresh que pasó por el `import` de `expo-image-picker` previo a f160ee3 dejó la
  pantalla roja «Cannot find native module 'ExponentImagePicker'»; recargar la app lo resolvió (el código actual solo
  tiene `import type`). No visto: la splash oscura (pide poner el emulador en modo oscuro), el pop y el snackbar de un
  guardado exitoso (tras T19), reduce motion y TalkBack: quedan para T21.
- L22 (T19, 2026-11-28; commits 677f0b5 `supabase test db` lee las pruebas SQL (pie TAP), 78b5696 migración 0019 +
  sus pruebas, 95ca677 política de datos y versión legal `v3-2026-11` en los tres lugares, 3eb27c0 la cuenta demo con
  sus datos en el seed, d286e36 `ProfileApiSupabase`, 8a41302 la app real sobre `ProfileApiSupabase` sin el adaptador
  provisional). Qué quedó: `supabase/migrations/0019_datos_viajero.sql`: tipo `public.document_type` (`cc`, `ce`,
  `ti`, `pasaporte`, `ppt`); en `profiles` `fecha_nacimiento date`, `tipo_documento`, `numero_documento text` y
  `foto_path text`, todas opcionales, con `profiles_documento_completo` (tipo y número van juntos),
  `profiles_numero_documento_formato` (`^[A-Z0-9]{4,20}$`) y `profiles_fecha_nacimiento_minima` (desde 1900-01-01);
  trigger `profiles_guard_datos` (`before insert or update of fecha_nacimiento, foto_path`) con
  `guard_profile_datos()` (`security definer`): `FECHA_NACIMIENTO_INVALIDA` si es posterior a `(now() at time zone
  'America/Bogota')::date` y `FOTO_PATH_INVALIDO` si `foto_path` no calza `^<id del perfil>/[a-z0-9._-]+\.(png|jpe?g|webp)$`
  (`~*`) o no existe en `storage.objects` de `profile-photos`; solo revalida lo que cambió. Bucket `profile-photos`
  PRIVADO, 5 MB (5242880), `image/png`, `image/jpeg`, `image/webp` (`on conflict do update`); `es_foto_de_mi_perfil(name)`
  (sql `stable`, solo `authenticated`: con sesión, exactamente `<uid>/<archivo>` y extensión png/jpg/jpeg/webp) y las
  políticas `profile_photos_select/insert/update/delete` `to authenticated`. `version_documentos_legales()` →
  `v3-2026-11`. Las políticas de `profiles` no cambian (`profiles_select_own`: titular y admin; `profiles_update_own`:
  sin cambiar el `rol`). `supabase/tests/0019_datos_viajero.sql` (87): seed (la demo con datos, santiago sin ellos),
  tipo y columnas, bucket privado de 5 MB con 3 tipos, el viajero sube png/jpg/webp/JPEG, lee, renombra y borra solo lo
  suyo; no sube a la carpeta ajena, a la raíz, a una subcarpeta, ni `.svg`/`.html`/sin extensión; otro viajero, una
  agencia, el admin y el anónimo no leen ni escriben su carpeta; checks (tipo sin número, número sin tipo, puntos,
  minúsculas, < 4 y > 20, antes de 1900), nacimiento futuro en Bogotá (también con la sesión en UTC+14 y UTC−11),
  `foto_path` ajeno, inexistente, de otro bucket, svg, con `..`, sin carpeta o URL → `FOTO_PATH_INVALIDO`, también sin
  sesión; editar el nombre con la foto ya borrada; otro viajero, una agencia y el anónimo no ven la fila ni la
  encuentran por el número (el admin sí, como antes); el `rol` no cambia (tampoco colado con los datos);
  `registrar_consentimiento` con `v2-2026-10` → `VERSION_DESACTUALIZADA`; cuentas que solo aceptaron la v2 (viajero y
  agencia) vuelven a tener los dos pendientes y el registro con la v2 no guarda consentimientos; con la v3 sí. Seed:
  `viajero@demo.com` con 1996-08-14, `cc` 1036123456 (el celular 3104567890 ya venía); `santiago@demo.com` sin datos
  para ver «Completa tus datos». Textos legales (OK-9): la política de datos pasa a 8 secciones, igual en la app y en el
  panel: «2. Datos que tratamos» nombra fecha de nacimiento y tipo y número de documento (los 5 tipos) «para poder
  pagar una reserva» y la foto opcional; «3. Finalidades» suma el seguro de viaje y la lista de viajeros de la salida
  (por eso son obligatorios para pagar) y mostrar la foto; «4. Quién ve tus datos» (nueva): solo el titular, la agencia
  solo los de sus propias salidas «cuando el panel de agencias lo permita», la foto nunca, el equipo de Diverso solo
  para solicitudes o autoridad; «5. Derechos del titular» suma cómo corregir cada dato; «7. Seguridad y conservación»
  suma el almacenamiento privado con enlaces de una hora, el borrado de la foto anterior y la conservación/supresión;
  «8. Autorización y vigencia» avisa que un cambio de fondo pide aceptar de nuevo y cita `v3-2026-11`. Versión en
  `LEGAL_VERSION` (app), `VERSION_LEGAL` (panel) y 0019. En la app: `ProfileApiSupabase` y `PROFILE_SELECT` en
  `core/data/services/profile-api.ts` (`select`/`update` de `profiles` con `.single().throwOnError()`; `storage`
  `upload(path, bytes, { contentType, upsert: false })`, `remove`, `createSignedUrl`; los errores de Storage se lanzan
  crudos); `real-dependencies.ts` usa `new ProfileRepository({ api: new ProfileApiSupabase({ client }) })`; se borraron
  `composition/provisional-profile-api.ts` y su prueba. Pruebas SQL: todas con un pie TAP y 0002 con su propio
  `begin … rollback`; 0002 y 0005 usan `version_documentos_legales()` en vez de `v2-2026-10`.
  Decisiones y desvíos: (a) **`supabase test db` no podía quedar en verde tal cual**: es `pg_prove` (pgTAP) y las
  pruebas del repo son scripts de psql con `NOTICE`, así que TODAS daban «No plan found in TAP output» (FAIL) desde
  antes de T19. Se sumó a cada archivo un pie (`\echo '1..1'` y `\echo 'ok 1 - <archivo>'`) que solo se imprime si el
  archivo llegó al final (con `ON_ERROR_STOP` una aserción que falla corta antes): `pg_prove` marca `ok` o `FAIL` por
  archivo. 0002 era el único sin `begin` y `pg_prove` lo corre suelto: habría guardado sus datos; ahora trae su propio
  `begin … rollback`. El envoltorio documentado sigue sirviendo (con el aviso de siempre). README actualizado. (b)
  **Columnas nombradas en `ProfileApiSupabase`** (`PROFILE_SELECT`), no `*`: si la app nueva habla con una base sin
  0019 (R11), leer el perfil de viajero falla con 42703 → «no se puede leer» → el checkout NO bloquea el pago y Perfil
  se ve sin el aviso, igual que con el adaptador provisional. Con `*` la fila vieja parecería un perfil SIN datos y
  nadie podría pagar (guardarlos también fallaría). (c) **`useProfileViewModel` sigue con dos fuentes** (L21 lo dejaba
  como opción): `auth.currentProfile()` hace `select()` = `*` y funciona con y sin 0019, `profiles.current()` necesita
  0019. Pasar a una sola fuente ahora no cambia nada visible y quita esa red de seguridad mientras la nube no tenga
  0019; se revisa después del push (T20 o después: cambian las pruebas que usan el nombre de `FakeAuth`). Solo se
  actualizaron los comentarios. (d) **El guardia también aplica sin sesión** (a diferencia de `guard_agency_logo_url`):
  ningún proceso necesita guardar una fecha futura ni una foto que no existe; el seed pasa por él. (e) **Bucket**:
  exactamente un nivel (`array_length(storage.foldername(name), 1) = 1`, el `<uid>/<archivo>` del encargo) y la
  extensión de imagen también en `select` (un objeto que no es imagen no se lista ni se firma; igual no se puede
  subir). El admin NO lee las fotos (D-f: nadie más las necesita); sí sigue viendo la fila de `profiles` como antes, y
  la política lo dice («El equipo de Diverso solo consulta estos datos…»). (f) **Número**: la BD tiene el check de D-f
  (letras y dígitos, 4–20); «solo dígitos salvo pasaporte» queda solo en la app (la app es más estricta que la BD, nunca
  al revés). (g) **Texto legal, para revisión jurídica**: se quitó «No solicitamos … datos de menores de edad» porque la
  app acepta tarjeta de identidad (7 a 17 años) y la frase sería falsa; en su lugar, el artículo 7 de la Ley 1581
  (autorización del representante, interés superior). La foto se declara opcional y no biométrica. Para corregir fecha
  o documento hay que escribir al canal de atención: una vez completos, la app no deja editarlos (Perfil solo enlaza
  «Completa tus datos» si faltan) — hueco de producto, no de T19. La política no promete nada que la base no haga hoy
  (la agencia todavía no ve estos datos: «cuando el panel de agencias lo permita»). (h) La prueba del panel compara
  ahora TODOS los títulos y párrafos de la política con `legal-document.ts` (antes solo los de pagos). (i) El panel
  sigue con identificadores en español (`VERSION_LEGAL`, `POLITICA_DATOS`, `secciones`…): el `CLAUDE.md` pide
  renombrarlos, pero es todo el feature `legal` del panel, fuera del alcance de T19.
  Gotchas: (1) un script de node escrito con heredoc perdió la barra de `"\\echo"` y el pie quedó `echo '1..1'` (error
  de sintaxis en psql); otro heredoc largo con comillas simples cortó el shell («unexpected EOF»): los scripts y textos
  largos se escriben con la herramienta de archivos (y la barra con `String.fromCharCode(92)`). (2) Los `.sql` del repo
  están en CRLF en el árbol de trabajo (`core.autocrlf`): los scripts que agregan líneas respetan el fin de línea del
  archivo (el índice queda en LF). (3) `storage.extension('<uid>/sin')` devuelve `sin` (sin punto devuelve el nombre
  entero): igual cae fuera de la lista. (4) 0005 fijaba `v2-2026-10` y 0002 registraba con ella: con 0019 las dos
  fallaban; ahora usan `version_documentos_legales()` y el valor exacto lo fija solo 0019. (5) `LegalPage.test.tsx` del
  panel busca `VERSIÓN V2-2026-10` en mayúsculas: un `rg v2-2026` sin `-i` no la encuentra. (6) `supabase test db` y
  `db reset` son locales por defecto en la CLI 3.4 («Target: local stack (127.0.0.1:54332)»), pero la salida menciona
  el proyecto enlazado: nada de `--remote`. (7) `supabase migration up --local` avisa que `--local` sobra (es el
  default) y desaparece en la v4.
  Verificación: `supabase db reset` + `supabase test db` en verde antes de cada commit con SQL (al final 18 archivos,
  «All tests successful»), y cada archivo también con el envoltorio `begin … rollback` (0019: 87). Una mutación
  (política sin extensión ni nivel) hace fallar 0019. App del viajero: `npx tsc --noEmit` limpio y `npx jest` 178
  suites + 1 omitida, 2424 pasan, 6 omitidas (antes 2406: +7 de `legal-document.test.ts`, +16 de
  `core/data/services/profile-api.test.ts`, −5 de `provisional-profile-api.test.ts`; `dependencies.test.tsx` comprueba
  que `profiles` va sobre `ProfileApiSupabase`). Panel: `npx tsc --noEmit` limpio y `npx vitest run` 78 archivos, 1105
  pasan. De punta a punta contra el Supabase LOCAL con una prueba temporal de Jest (entorno `node`, cliente real,
  `ProfileApiSupabase` + `ProfileRepository`, las cuentas demo del seed; borrada después, sin crear cuentas): la cuenta
  demo llega con los datos completos; una foto PNG se sube, se guarda la ruta, se firma y la URL firmada devuelve los
  mismos bytes; reemplazarla deja solo la nueva en el bucket; santiago no firma la foto, no lee la fila, no sube a esa
  carpeta ni la lista; Storage rechaza `image/gif`, un `.svg` y 5 MB + 1 byte; `FOTO_PATH_INVALIDO` (inexistente y
  ajena), `FECHA_NACIMIENTO_INVALIDA` (mañana en Bogotá) y el cambio de `rol`; santiago guarda sus datos (pasaporte
  «ab-123 456» → `AB123456`, revertido después); `registrar_consentimiento` con la v2 → `VERSION_DESACTUALIZADA` y con
  `v3-2026-11` bien; al final la base quedó como el seed (sin fotos). Sin emulador, adb ni la app (prohibido): el
  registro de punta a punta (crea una cuenta), «Editar perfil» con una foto real del dispositivo, el pop y el snackbar
  de un guardado exitoso, el paso de una cuenta vieja por `/consentimiento` en la app (en SQL: con solo la v2 tiene los
  dos pendientes) y «Aceptar documentos» en el panel quedan para el orquestador y T21.
  Para el push a la nube (OK-1, lo hace el orquestador): (1) **Qué se rompe si la nube recibe 0019 ANTES que los
  clientes nuevos**: todas las cuentas de la nube quedan con consentimientos v2 → pendientes. El **panel desplegado con
  `VERSION_LEGAL = 'v2-2026-10'`** (el de `main` hoy) manda la v2 → `registrar_consentimiento` responde
  `VERSION_DESACTUALIZADA`: ninguna agencia puede aceptar y queda trabada en «Aceptar documentos»; una agencia nueva se
  registra sin consentimientos (`handle_new_user` no los guarda con otra versión) y cae en lo mismo. La **app del
  viajero** con la v2 (cualquier build, dev build o bundle de Metro de `main` u otra rama; tiendas: no hay, EAS está
  fuera de alcance): los viajeros van a `/consentimiento` y al aceptar falla igual; el registro crea la cuenta sin
  consentimientos. Lo que NO se rompe: los clientes viejos no piden las columnas nuevas ni el bucket. (2) **Al revés**
  (cliente nuevo contra la nube sin 0019, R11): la v3 da `VERSION_DESACTUALIZADA` para todos y el perfil de viajero es
  ilegible (42703): el checkout no bloquea, pero «Completa tus datos» y la foto no guardan. (3) **Orden sugerido**: tener
  listo el build del panel de esta rama (`v3-2026-11`) → `supabase db push` (solo agrega 0019: la nube debería estar en
  0018; revisar antes `supabase migration list`) → desplegar el panel enseguida (la ventana entre los dos es el corte
  de las agencias) → recargar la app (Metro/dev build). Mientras esta rama no esté en `main`, todo lo que corra desde
  `main` contra la nube queda con la v2. (4) **Cuenta demo**: el seed NO corre con `db push`. En la nube
  `viajero@demo.com` (si existe) queda sin fecha ni documento → el checkout la manda a «Completa tus datos» (se puede
  completar desde la app). Para dejarla como en local, en el SQL editor de la nube: `update public.profiles set
  fecha_nacimiento = date '1996-08-14', tipo_documento = 'cc', numero_documento = '1036123456' where id = (select id
  from auth.users where email = 'viajero@demo.com');`. Las cuentas demo de la nube (viajeros y agencias) pasarán una vez
  por `/consentimiento` y «Aceptar documentos»: es el efecto buscado (OK-9); si se quiere evitar en las demo, insertar
  sus consentimientos con `version_documentos_legales()` como el bloque «Autorizaciones…» del seed. (5) **Después del
  push**: `select public.version_documentos_legales()` = `v3-2026-11`; en el dashboard, `profile-photos` privado, 5 MB y
  los 3 tipos (el límite global de Storage de la nube debe ser ≥ 5 MB). Las pruebas de `supabase/tests` NO se corren en
  la nube (modifican datos y dependen de las cuentas demo). (6) **Riesgos que quedan**: fotos huérfanas y sin cuota por
  usuario → resuelto con una sola foto por viajero (`<uid>/avatar`, 0020): ver L27 (lo que queda: el objeto de una
  cuenta borrada y, como mucho, una foto vieja por viajero si su borrado falla); el admin ve
  el documento (como toda la fila); el texto legal es borrador y lo de menores necesita revisión jurídica.
  Verificación del orquestador (2026-11-28, emulador Pixel 9 Pro XL con el dev build de T18, Metro en 8083 contra el
  Supabase LOCAL: `EXPO_PUBLIC_SUPABASE_URL=http://localhost:54331` + `adb reverse tcp:54331`): `supabase db reset` +
  `supabase test db` (18 archivos, «All tests successful»), tsc del viajero y del panel limpios, jest 178 suites + 1
  omitida (2424 pasan) y vitest del panel en verde. De punta a punta en el dispositivo, con una cuenta de prueba LOCAL
  (`t19.prueba@diverso.test`, contraseña aleatoria no guardada; se borró con el `db reset` final): `/registro` con los
  avisos de campos vacíos y casillas → «Crear cuenta» → «Completa tus datos» paso 2 → «Completar después» → Explorar;
  Perfil muestra el aviso «Completa tus datos» (ahora sí se lee el perfil de viajero) → la pantalla en modo `desde`
  Perfil → guardar escribe fecha, `cc`, número y celular en `profiles` y vuelve a Perfil SIN el aviso; «Editar
  perfil» → galería → recorte → «Guardar cambios» → snackbar «Perfil actualizado.», la foto en el avatar de 92 (URL
  firmada) y un solo objeto en `profile-photos/<uid>/`; con los consentimientos de la cuenta bajados a v2 por SQL, la
  app abre en «Antes de continuar», la política dice «Versión v3-2026-11» con las secciones nuevas (datos para pagar,
  menores, «4. Quién ve tus datos») y aceptar guarda los dos consentimientos v3 y entra a Explorar. No se probó: el
  checkout bloqueando el pago de una cuenta sin datos (el `pay()` crea la reserva si los tiene; con la cuenta de
  prueba sin datos solo se abrió el checkout) — lo cubren `CheckoutView.test` y `payment-routes.test`. La nube: con
  `supabase migration list --remote` está en 0018; el push solo agrega 0019.
- L23 (T20, 2026-11-28; commits e11d8fd reloj de Bogotá en `core/utils`, 924ce40 salidas de las reservas en hora de
  Bogotá + Jest en Asia/Tokio, 08d68b6 vencimiento de la reserva pendiente, 047ba31 «hoy» del calendario de Filtros,
  ec67aca vigencia del RNT, 7622504 atrás de Android en frío (`useSafeBack`), 2ba4c40 aviso de la foto al cambiar de
  fuente, 091686c documento legal con `ScreenHeader` y la paleta, 3acfad6 404 con `StatusMessage`, da6a230 componentes
  sin referencias, 77231a3 sin `colorScheme` ni `components`, eaae248 sin Roboto, 8cf46a5 íconos viejos, 1c09061 escala
  M3, `AppText`, `AppInsets` y `AppRadii`, 67a2ded transiciones, curvas, duraciones y sombras viejas, 64d9eb9 helpers,
  constantes y tipos sin uso, ee0fa0c `expo-router/js-tabs`, 6d08c52 miembros de modelos sin uso). Qué quedó:
  **Horas en Bogotá** (decisión del 2026-11-28): `core/utils/bogota-time.ts` es el único lugar con la cuenta:
  `bogotaClock(instante)` (`BogotaClock`: año, mes 1–12, día, `weekday` 0 = domingo, hora, minuto), `bogotaDay(instante)`
  (el día de Bogotá como medianoche LOCAL, la convención de las `date` de Postgres de `dates.ts`, así se formatea con
  los mismos helpers), `todayInBogota(now)` = `bogotaDay(now)`, `bogotaTimeText(instante)` («06:00») y
  `bogotaInstant(año, mes, día, hora?, minuto?)` (lo inverso; `Plan.departureOf` y `travelerSinceText` lo usan).
  Cambiaron: `departureText` (tarjeta de Mis reservas y detalle: «mié 2 dic, 06:00» con día y hora de `departureAt` en
  Bogotá; sin `departureAt`, el día de la fecha del plan sin hora), `countdown` («hoy», «mañana», «en N días» por día de
  calendario de Bogotá entre `todayInBogota(now)` y el día de la salida), `dateBox` y la fecha larga del resumen de la
  reseña (`bookingDay`: la fecha del plan o el día de Bogotá de la salida congelada), `pendingBookingText` («Vence a las
  06:10»), el calendario de Filtros (`FiltersSheet` y `DatePicker`: el borde de «hoy», el primer día elegible, el arranque
  en mañana y el tope de 365 días salen de `todayInBogota()`) y `Agency.isVerified` («Verificada RNT» vigente hasta hoy
  inclusive en Bogotá). Revisado sin cambio, porque son `date` de calendario (se leen como medianoche local y se
  formatean con campos locales; correrlas a Bogotá sería el error contrario): las fechas del plan (`formatShortDate`,
  `formatLongDate`, `date-options`, «14 el 29/11» de `comparison-row`, `catalog-sections`, que ya usaba
  `todayInBogota`), la de nacimiento (`traveler-details`) y las del checkout (`PlanSummary`, `TripDetail`). No hay
  `toLocale*` ni `Intl.DateTimeFormat` (solo `Intl.Segmenter`); las comparaciones de instantes (`isUpcoming`,
  `hasDeparted`, la retención de 30 min) no dependen de la zona. Jest: `tests/support/jest-global-setup.js` (`globalSetup`)
  fija `TZ = 'Asia/Tokyo'` para toda la suite y `jest-setup.test.tsx` comprueba que el proceso está en UTC+9.
  **Atrás de Android en frío**: `useSafeBack(raíz)` (`src/router/use-safe-back.ts`, en `@/router`) devuelve el «Volver»
  (`safeGoBack` a la raíz lógica) y, con la pantalla enfocada, escucha `hardwareBackPress`: con historial devuelve false
  (lo atiende el navegador); sin historial hace lo de «Volver» y lo da por atendido (el criterio de la ficha, 472c054).
  Lo usan: la agencia (→ `/agencias`), sus planes (→ `/agencia/:id`), `/planes/:seccion` (→ `/`), el comparador (→ `/`),
  el checkout (→ `/plan/:planId`), el resultado del pago, que es la vuelta de Wompi (→ `/reservas`), la confirmación
  `/reserva/:id` (→ `/reservas`), el detalle `/reservas/:id` (→ `/reservas`; cambia su `BackHandler` propio por el
  hook), la reseña (→ `/reservas`), el documento legal (→ `/`, el guard decide si es el login), `/registro` sin sesión
  (→ `/login`) y la 404 (→ `/`). Conservan el suyo la ficha (vuelta animada), «Completa tus datos» (cierra el menú) y el
  consentimiento (bloquea). **Perfil**: `pickPhoto` limpia el aviso anterior al elegir otra fuente (cámara negada y luego
  la galería cancelada: sin aviso). **Limpieza**: 13 archivos de `src` (1560 líneas) y 6 de pruebas (805): `ui/components/material/{Buttons,Surfaces,TextField}`,
  `SectionLabel`, `page/{CollapsibleHeader,PageTitle}`, `plan/{Plan,PriceText}` (con `VerifiedBadge`,
  `ItineraryStepRow`, `CancellationCard`), `rating/PlanScore`, `feedback/EmptyState`, `features/catalog/components/PlanCard`
  (el viejo) y `features/shell/components/{TopBar,ButtonSpinner}`; las pruebas `material`, `CollapsibleHeader`, `plan`,
  `price-score` (lo de `AgencyAvatar` pasó a su prueba), `PlanCard` y `theme/components`. Dentro de archivos vivos:
  `RatingStars`, `ReviewStars` y `NewBadge`; `Stagger` (el componente); `DefaultTextStyle` y la prop `variant` de `Text`
  (la base es `BASE_TEXT_STYLE`, el `bodyMedium` de antes); del tema, `colorScheme` (`ColorScheme`, `materialSchemeFrom`,
  `light/darkColorScheme`), `components` (`ThemeComponents`, con `navigationBar` y `dialog`), `diverso`
  (`DiversoColors.light/dark`; la paleta de las agencias queda como `agencyPalette`) y `textTheme`; `AppText`,
  `AppInsets`, `AppRadii`, las semillas de `AppTheme`, `Radii.cta` y `TypeScale.dateBox`; `Shadows` y
  `cssBlurFromFlutter`; `PageTransitions`, `interval` y las curvas y duraciones viejas (quedan `Curves.easeInOut` y
  `Durations.skeleton` del esqueleto); `robotoFamily` y `robotoFiles`; 74 nombres de íconos viejos (quedan
  `explore_off_rounded` y `luggage_rounded`, por eso MaterialIcons se sigue cargando); `LABEL_BOOKING_STATUS`,
  `isValidDocumentNumber`, `AppRoutes.compare` y `reviewBase`, los `XViewModel = ReturnType<…>` de 10 view models que
  nadie importa, `Payment.referenceText`, `StartedCheckout.amount`, `ItineraryStep.toMap` y `PlanDate.toInsertMap`;
  `NO_PLAN_QUERY` pasó a su prueba. `@expo-google-fonts/roboto` con `npm uninstall` (una línea de `package.json`, siete
  del lock). Para poder borrar se migró lo que aún usaba la capa vieja, con el mismo color que daba la derivada (el
  inventario pedía «solo tokens y `ScreenHeader`»): `LegalView` (`ScreenHeader` en vez de `TopBar`, `muted`, `mint` al
  55 %, `onMint`, `ink`, los tamaños de `AppText` como números; testID `legal-view`), `NotFoundView` (`StatusMessage`
  con la ubicación de detalle y «Ir al inicio» tonal), `Skeleton` (`palette.tonal` = el `surfaceContainerHigh` de
  antes), `AgencyAvatar` y el emoji 40 de `PlanPhoto`/`BookingPhoto`. Los 6 imports de `expo-router/tabs` pasan a
  `expo-router/js-tabs`. Hecho: `rg "colorScheme\.|Roboto" src` no encuentra nada y `tsc --noEmit --noUnusedLocals`
  queda limpio también en `src`.
  Decisiones y desvíos: (a) **Jest en Asia/Tokio para toda la suite**: un `process.env.TZ` dentro de la prueba no cambia
  la zona (Jest le da a cada archivo su copia de `process.env`; probado), así que va en `globalSetup`, que corre en el
  proceso principal antes de los workers (y sirve con `--runInBand`). Tokio y no UTC: con UTC los campos locales son los
  UTC y una mezcla de los dos pasaría; en Tokio Bogotá, UTC y la zona local son tres relojes distintos. Antes de T20 la
  suite pasaba entera con `TZ=UTC` (escondía el error: las pruebas armaban la salida con `new Date(a, m, d, h)` local y
  la leían local); con Tokio fallaba una (`booking-detail-design`, «en 12 días»). Esas pruebas pasan a `bogotaInstant` o
  a UTC. (b) Las prioridades no cambian: `departureText` y `countdown` mandan con la salida congelada, la caja y la
  reseña con la fecha del plan. `Booking.departure` sigue cayendo a la medianoche local de la fecha del plan si falta
  `salida_at`, pero la columna es `not null` desde 0005: no se tocó. (c) `isVerified` y el calendario de Filtros no son
  horas, pero dependían del día del teléfono y se ven (la insignia, el «hoy»): pasan a Bogotá con su prueba. (d) **Atrás
  centralizado en un hook, no en `AppNavigation`**: cada pantalla ya tenía su raíz en su «Volver»; el hook usa ese
  mismo destino para el back de Android, así no pueden divergir. (e) **Qué se dejó aunque solo lo usen pruebas**: lo
  que les sirve para observar o reiniciar código vivo (`contrastRatio`, `glyphOf`/`iconNames`, `forgetPlansToCompare`,
  `forgetPlanPresentations`, `FAN_LIFT_START`, los getters de `ConsentViewModel`); los patrones de `AppRoutes` (los
  prueba la tabla de rutas). Falsos positivos del análisis: las vistas que se exportan como ruta (`export { X as default }`),
  `WompiPaymentModal.native` y los mapas que se leen por clave (`Easings`, `Timings`, `Entrances`, `PressScale`,
  `LABEL_*`, `SORT_LABELS`, `DOCUMENT_INPUT`, `PLAN_SECTION_SLUGS`). Siguen porque se usan: `Grid` (la lista ancha de
  Agencias y `PlanCardList`), `pageBackground` y `textColor` del tema (`AppNavigation`, `AppShell`, `Text`; son
  `background` e `ink`), `screenOptions`. (f) **Cómo se buscó**: un script con el servicio de lenguaje de TypeScript
  (`findReferences` de cada export, de cada propiedad de objeto exportado y de cada miembro de clase de `src`, sin contar
  `import`/`export`), `rg` del identificador exacto en `src` y `tests`, y `tsc --noUnusedLocals`. (g)
  **`expo-router/js-tabs`**: en 58.0.33 `./tabs` y `./js-tabs` apuntan al mismo archivo (`build/layouts/Tabs.js`); el
  `@deprecated` es del `Tabs` de la raíz y recomienda `js-tabs`. Sin cambio de conducta. (h) **Roboto no pide
  rebuild**: no estaba en ningún plugin de `app.json` (`expo-font` va sin opciones; la fuente se cargaba en tiempo de
  ejecución con `useFonts`).
  Gotchas: (1) Git Bash descarta `TZ=Asia/Tokyo` (pasa `TZ=UTC`): para correr algo en otra zona a mano hay que lanzarlo
  desde node con `env`. Con el `globalSetup` ya no hace falta. (2) Para probar `appFonts` en Android y web:
  `jest.isolateModules` + `jest.replaceProperty(Platform, 'OS', …)` sobre el `react-native` del módulo aislado. (3)
  `consent.test` exige que, mientras el guard espera, no haya ningún testID `^screen-` montado; el documento legal se ve
  en ese estado, por eso su testID es `legal-view`. (4) Después del `npm uninstall`, los commits anteriores a eaae248 no
  compilan con el `node_modules` compartido (falta Roboto): para revisar uno, reinstalar. (5) `git rm` deja el borrado
  preparado (L21 gotcha 1): los commits de la limpieza van con `git commit -- <rutas>`. (6) Heredocs largos de bash con
  backticks y comillas se rompieron otra vez (backticks ejecutados, «unexpected EOF»): los scripts van a archivo.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` completo en verde antes de cada commit; los commits intermedios de
  la limpieza (091686c a 77231a3) se revisaron además con `tsc` en un worktree temporal (solo falla el import de Roboto
  que ya no está en el `node_modules` compartido). Al final 173 suites + 1 omitida, 2372 pasan y 6 omitidas (antes de T20
  178 + 1 y 2424; neto −52: entran las de abajo y salen las del código borrado). Nuevas o rehechas: `bogota-time.test` (+10),
  `booking-format.test` (salida, cuenta y caja en Bogotá, +5), `ReviewView.test` (+1), `checkout-pending.test` (+1),
  `FiltersSheet.test` (+1, y la de «los anteriores a hoy» en hora de Bogotá), `other-models.test` (+1), `jest-setup.test`
  (+1), `tests/app/cold-back-routes.test.tsx` (19 con el router real: 12 pantallas en frío y 7 con historial),
  `profile-view-model.test` (+1), `fonts.test` (+3: sin Roboto en Android, web e iOS), `app-config.test` (+1) y
  `tokens.test` (lista blanca: el tema solo trae paleta, sombras, fondo y color de texto). Sin emulador, adb, la app ni
  Supabase (prohibido en esta tarea): quedan para el orquestador y T21 las horas con el emulador en UTC (Mis reservas,
  detalle, reseña, el vencimiento de la pendiente y el «hoy» de Filtros de 19:00 a 24:00 de Bogotá), el back de Android
  con enlaces directos en frío (`diverso://agencia/<id>`, `/agencia/<id>/planes`, `/planes/fin-de-semana`,
  `/comparar?ids=…`, `/checkout/<plan>/<fecha>`, `/pago/resultado?id=…`, `/reserva/<id>`, `/reservas/<id>`,
  `/resena/<id>`, `/legal/privacidad`, una ruta que no existe) y con historial, el aviso de la cámara negada y la galería
  cancelada, el documento legal y la 404 en claro y oscuro, el color de los esqueletos y el arranque sin Roboto (Metro
  con `-c`).
  Verificación del orquestador (2026-11-28): los 19 commits sin líneas de atribución; `npx tsc --noEmit` limpio y
  `npx jest` 173 suites + 1 omitida, 2372 pasan y 6 omitidas (un aviso nuevo, «A worker process has failed to exit
  gracefully», que la corrida de T19 no tenía: revisarlo en T21 con varias corridas y `--detectOpenHandles`). En el
  emulador (Pixel 9 Pro XL, zona GMT, dev build de T18 sin rebuild, Metro nuevo con `--clear` en 8084 contra el
  Supabase LOCAL): arranque en frío sin Roboto y sin errores en Metro (los `AppText.photoEmoji` del log del Metro
  anterior eran estados intermedios que Fast Refresh empujó durante la limpieza); «Cuenta demo» entra directo a
  Explorar (el seed deja los consentimientos en v3); con el reloj en 14:47 UTC (09:47 de Bogotá), Mis reservas muestra
  DIV-FUT02 «jue 3 dic, 09:00 en 5 días» y DIV-FUT01 «mié 9 dic, 07:00 en 11 días» (`salida_at` 14:00 y 12:00 UTC: antes
  de T20 se veían 14:00 y 12:00). Atrás de Android en frío (`am force-stop` + `am start -d <enlace>`, captura, back,
  captura y `mCurrentFocus`): la app sigue en primer plano en las 11 y cada una llega a su raíz: la agencia a Agencias,
  sus planes a la agencia, `/planes/fin-de-semana`, `/comparar?ids=…`, `/legal/privacidad` y la 404 a Explorar, el
  checkout a la ficha del plan, y `/pago/resultado?id=x`, `/reserva/<id>`, `/reservas/<id>` y `/resena/<id>` a Mis
  reservas. Con historial: Explorar → ficha → fila de la agencia → back vuelve a la ficha (no a Agencias). Perfil: con
  la cámara negada (`pm revoke` + `user-fixed`), «Tomar foto» muestra el aviso; «Elegir de la galería» → back cancela →
  el aviso ya no está (el permiso se devolvió con sus flags de antes). No se probó en el dispositivo: el vencimiento de
  la reserva pendiente (usa el mismo `bogotaTimeText` que Mis reservas, y lo cubre `checkout-pending.test`), el «hoy»
  de Filtros entre las 19:00 y las 24:00 de Bogotá (habría que mover el reloj del emulador), `/registro` sin sesión, y
  el documento legal, la 404 y los esqueletos en oscuro (quedan para el recorrido de T21). Queda un proceso de node
  escuchando en el 8083 (el Metro anterior, que `TaskStop` no cerró en Windows) y el `adb reverse tcp:8083`.
- L24 (T21, 2026-11-28; commit 7ed59a0 el VM del consentimiento cancela su tiempo límite al desecharse). El aviso «A
  worker process has failed to exit gracefully» de L23 no venía de T20: en 44428bb (antes de T20, en un worktree
  temporal con `npm ci`) salió en 1 de 3 corridas, y en efa0a2b en 6 de 8. **Causa**: `ConsentViewModel.check()` arma un
  `setTimeout` de 15 s (`timeoutMs`) que solo limpia su `finally`, cuando la consulta responde; `dispose()` no lo
  cancelaba. «verificando: el progreso de la marca…» (`consent-design.test.tsx`) y «mientras se verifica muestra un
  indicador…» (`legal.test.tsx`) montan `ConsentProvider` con un `pendingConsents()` que nunca responde y con
  temporizadores reales: al desmontar quedaba vivo en el worker un temporizador real de 15 s. Si ese archivo le tocaba
  a un worker en sus últimos 15 s, el worker no salía en los 500 ms que le da `jest-worker` (`FORCE_EXIT_DELAY`) y Jest
  lo mataba; por eso iba y venía según el orden de los archivos. **Cómo se encontró**: `--detectOpenHandles` (en banda)
  no ve nada, porque al terminar la corrida el temporizador ya venció; un `--require` de diagnóstico por `NODE_OPTIONS`
  (en el scratchpad, sin commit) anotó la pila de cada `setTimeout` real y, al recibir el worker la orden de terminar,
  listó los que seguían vivos: en cada worker colgado había uno solo, el `TimeoutError('consentimiento: tiempo
  agotado')` de `consent-view-model.ts`, creado durante uno de esos dos archivos. **Arreglo**, en la app y con la prueba
  primero: el VM guarda el tiempo límite de cada consulta en vuelo (`timeouts`, un `Set`: tras un cambio de usuario
  puede haber dos) y `dispose()` los cancela; «dispose cancela el tiempo límite de cada consulta en curso» en
  `consent-view-model.test.ts` (roja antes del arreglo: quedaban 2 temporizadores). Sin tocar esas pruebas ni usar
  `forceExit`. Verificación: `npx tsc --noEmit` limpio; 3 corridas con el diagnóstico sin ningún worker colgado y 3
  corridas seguidas de `npx jest` sin el aviso, las tres con 173 suites + 1 omitida, 2373 pasan y 6 omitidas (+1, la
  nueva). Gotcha: `git worktree remove` de un worktree con `node_modules` falla en Windows («Filename too long»); se
  borró con `fs.rmSync` de node.
- L25 (T21, 2026-11-28; commits 5f9162c el registro espera a la vista la verificación del consentimiento, aea4806 el
  abanico del login espera sus fotos, 1c5e961 nombre accesible de las tarjetas de plan, 3d99782 tarjeta de Mis reservas
  y su «Cancelar», 2fe1ccf «Agregar a comparar» con el plan). Los tres defectos que el orquestador vio en el emulador.
  **1. Hueco entre «Crear cuenta» y «Completa tus datos» (~0,6 s de fondo solo).** Causa: con la sesión nueva el
  `ConsentViewModel` vuelve a `checking` y consulta `consentimientos_pendientes()`, y `sessionRedirect` mandaba
  `/registro` en `checking` (igual que en pendiente o error) a `/consentimiento?desde=%2Fregistro%2Fdatos`. El guard
  hacía `dismissAll` + `replace` (el registro se iba con el fundido de `/consentimiento`), el consentimiento mostraba su
  progreso mientras respondía y, al quedar `accepted`, su `isScreenVisible` pasa a false (el redirect lo mandaría a
  `desde`): en ese mismo render `screenLayout` lo cambiaba por el fondo vacío, y recién después montaba
  `/registro/datos` y entraba desde la derecha. Evidencia en Jest (un `Profiler` alrededor del stack que anota los
  testID de cada commit; script de diagnóstico sin commit): `[SignUpView] → [consent-screen] ×3 → [] → [] →
  [TravelerDetailsView]`, dos commits sin ninguna pantalla. El problema es el desvío, no el tiempo de la consulta.
  Saltarse la consulta no es seguro: `handle_new_user` (0002) guarda la autorización solo si `consentimiento_version` =
  `version_documentos_legales()` y, si no, la omite SIN error, así que el registro no puede saber si quedó (es el caso
  de R11: una app con la versión vieja). **Arreglo**, en el guard (quien decide): con sesión, en `/registro` y el
  consentimiento `checking`, `sessionRedirect` devuelve null. El registro se queda a la vista (no es pantalla
  protegida) y con la respuesta va directo a `/registro/datos` (aceptado, entra encima: `AuthScreenLayout`) o a
  `/consentimiento?desde=%2Fregistro%2Fdatos` (pendiente o error). `/registro/datos` y todo lo protegido siguen sin
  montarse mientras se verifica. `useSignUpViewModel`: con la sesión abierta (`auth.currentUserId()` después de
  `signUpTraveler`) sigue cargando hasta que el guard se lleva la pantalla (un segundo toque no crea otra cuenta); sin
  sesión (si GoTrue pidiera confirmar el correo) deja de cargar, como antes. El login NO cambia: al soltar su pausa ya
  no tiene nada que mostrar (el abanico subió), así que si todavía se verifica sigue yendo al progreso de
  `/consentimiento` (L19 d). La corrección de T16 (35c7935) no se tocó.
  **2. Tarjetas blancas del abanico en frío (~0,2 s, en claro).** Causa: `LoginPhotoFan` arrancaba la entrada al
  montarse, con las 3 `Image` todavía sin decodificar (en el dev build las sirve Metro por HTTP); en oscuro llegaron a
  tiempo por azar. **Arreglo**, en el componente: el grupo de las fotos (`login-fan-photos`) queda montado (así
  cargan) pero con opacidad 0 hasta que las 3 avisan `onLoadEnd` (cargó o falló) o pasa `FAN_PHOTOS_WAIT_LIMIT_MS`
  (500); ahí aparece y arranca la entrada de siempre. Si la fase cambió mientras esperaban, entran directo a su pose y,
  en «listo», suben y avisan `onLiftStart` (la pausa del guard no espera al tope de 2 s). Reduce motion: también las
  espera y aparecen quietas y de golpe, sin fundido. El temporizador del tope se cancela al desmontar (L24). Por qué no
  precargar en la puerta de arranque (`AppRoot`, que retiene la splash por las fuentes): en Android `Image.prefetch` de
  RN es `prefetchToDiskCache` de Fresco (`ImageLoaderModule.kt`: bytes en disco, sin decodificar) y es para URI remotas
  (en release los `require` son recursos), así que no garantiza nada; además retrasaría la splash a todos, también a
  quien ya tiene sesión y nunca ve el login, y ataría `composition` a las fotos de `features/auth`. Sin dependencias
  nuevas ni cambio nativo (no pide rebuild).
  **3. Nombres del lector de pantalla.** `planAccessibilityLabel(plan, { rntBadge, spots })` en
  `ui/components/plan/plan-card-text.ts` (en el índice), como `agencyAccessibilityLabel`: «{título}, [verificada RNT],
  {lugar}, {duración}, puntaje 4.5 con 6 reseñas | nueva, sin reseñas todavía, $ 475.000 por persona, [cupos]», con
  `placeAndDuration` y `formatCOP`. La usan las cuatro: `PlanRailCard` (con «22 cupos»), `PlanListCard` (con «dom, 29
  nov: 22 cupos»), `PlanWideCard` («verificada RNT» solo si pinta la insignia: `badge` `verified` y
  `agency.isVerified`) y `PlanCompactCard`. Sale «Abrir {título}»: el rol `button` ya dice que se toca, como en las
  agencias. `bookingAccessibilityLabel(booking, now)` en `booking-format.ts`: «{plan}, {agencia}, reserva {código},
  {estado en minúscula}, salida {departureText} {countdown}, [reembolso], {personas}, total {formatCOP}» (salida y cuenta
  en hora de Bogotá, de T20). «Cancelar» de la tarjeta: `accessibilityLabel` «Cancelar la reserva DIV-FUT02» (el texto
  sigue «Cancelar»). `CompareToggle` pide `planTitle` y se nombra con `compareToggleLabel(selected, título)`: «Agregar
  a comparar: {título}» / «Quitar de comparar: {título}» (tarjeta ancha, de lista y la ficha).
  Decisiones y desvíos: (a) El nombre de las tarjetas de plan suma la insignia de cupos (el encargo no la listaba, pero
  la tarjeta la muestra y el lector no la oye de otro modo) y el de la reserva, la línea de reembolso cuando la tarjeta
  la pinta (va dentro del botón). (b) Una sola función para las cuatro: lleva lugar, duración y puntaje aunque alguna no
  los pinte (la compacta no pinta el puntaje; la ancha `verified`, la duración; las de agencia, el lugar); lo que
  depende de lo que se ve y afirma algo (RNT) o cambia por tarjeta (cupos) va por opción. (c) «Agregar a comparar:
  {título}» con la acción primero: se oye qué hace antes del título largo. (d) No se tocaron «Reseñar», «Completar pago»
  ni «Ya pagué, verificar», que también se repiten en la lista: no estaban en el encargo (para la próxima pasada). (e)
  Relacionado y sin tocar: al aceptar en `/consentimiento`, esa pantalla también pasa al fondo vacío hasta que monta el
  destino (mismo mecanismo que el defecto 1); no estaba en el encargo.
  Gotchas: (1) Un `<Profiler onRender>` alrededor de `AppNavigation` deja ver CADA commit en las pruebas de rutas (las
  consultas de RNTL ya ven el árbol nuevo ahí): mirando entre un `act` y otro, los dos commits vacíos no se veían. (2)
  `renderWithTheme(...).rerender(ui)` cambia el árbol entero y pierde los providers: para otro caso, `unmount` y otro
  `renderWithTheme`. (3) En Jest las `Image` nunca avisan `onLoadEnd`: `tests/support/login-fan.ts`
  (`loadLoginFanPhotos`) lo dispara con `fireEvent(…, 'loadEnd')`; sin eso el abanico espera su tope (las pruebas de
  rutas pasan igual: la entrada arranca a los 500 ms del reloj falso). (4) Con la respuesta en la misma vuelta, React
  junta los renders del VM del registro (L19 gotcha 3): se mira el estado final. (5) Los `node -e` con backticks y `\n`
  se rompieron otra vez (L20, L23): los scripts van a un archivo del scratchpad.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` completo antes de cada commit; al final 2 corridas seguidas sin
  el aviso del worker, las dos con 174 suites + 1 omitida, 2397 pasan y 6 omitidas (antes 173 + 1 y 2373; +24).
  Nuevas o rehechas: `tests/app/sign-up-handoff.test.tsx` (3, con el router real y cada commit: al día, «Completa tus
  datos» sin cuadros vacíos y con «Crear cuenta» cargando mientras se verifica; pendiente o sin verificar, el
  consentimiento y nunca los datos), `session-redirect.test` (+1; la de `/registro` sin confirmar queda para pendiente
  y error), `sign-up-view-model.test` (+2), `LoginPhotoFan.test` (+4: espera las 3, tope, entrar antes de que carguen,
  reduce motion), `plan-card-text.test` (+3), `section-cards.test` (+3), `list-card-and-tile.test` (+1),
  `booking-format.test` (+4), `BookingsView.test` (+2) y `CompareToggle.test` (+1). Cambia solo la búsqueda por nombre
  en `explore`, `plan-list`, `catalog-routes`, `open-plan`, `agency-page-design`, `agencies`, `CompareTray`,
  `PlanCardList`, `PlanDetailView` y `BookingDetailView`; `login-design` carga las fotos al montar. Sin emulador, adb,
  Metro, navegador ni Supabase (prohibido en esta tarea). Queda para el orquestador en el dispositivo: (1) crear una
  cuenta en `/registro` (grabando a 10 fps como antes): «Crear cuenta» sigue cargando sobre el formulario y «Completa
  tus datos» entra desde la derecha encima, sin cuadros de fondo solo ni «Antes de continuar»; (2) «Cuenta demo» →
  Explorar sigue como tras 35c7935, y salir → login sin cambios; (3) arranque en frío en CLARO (`am force-stop` y
  abrir): el abanico aparece con las fotos ya pintadas, sin tarjetas blancas, y con reduce motion quieto y con fotos;
  (4) TalkBack: una tarjeta de Explorar dice título, lugar y duración, puntaje, precio por persona («verificada RNT» en
  «Lo más reservado», los cupos en «Para este fin de semana»); el botón de comparar, «Agregar a comparar: {título}»; en
  Mis reservas la tarjeta resume plan, agencia, código, estado, salida y cuenta, personas y total, y «Cancelar» dice
  «Cancelar la reserva DIV-FUT02». Ojo con cómo lee TalkBack «$» y «4.5» con la voz del teléfono.
  Verificación del orquestador (T21, 2026-11-28): commits 7ed59a0, 64debba, 5f9162c, aea4806, 1c5e961, 3d99782,
  2fe1ccf y cfd7a9f sin líneas de atribución; `npx tsc --noEmit` limpio; `npx jest` sin el aviso del worker en las 4
  corridas mías (2 tras 7ed59a0: 173 suites + 1, 2373 pasan; 2 tras L25: 174 + 1, 2397 pasan). Dev build: desde 73a6a4d
  (el de T18, OK-3) solo cambió JS (Roboto, la config de Jest), así que no se reconstruyó. En el emulador (Pixel 9 Pro
  XL, Metro en 8084, Supabase LOCAL): **oscuro** (`cmd uimode night yes`): splash oscura con el colibrí menta, los
  esqueletos, las 4 pestañas, la agencia, la ficha, el checkout (sin tocar «Pagar con Wompi»), Filtros, el comparador,
  el documento legal, la 404, el login, `/registro` y «Completa tus datos» se ven bien. **Reduce motion** (las 3 escalas
  globales de animación en 0 y después restauradas): la ficha abre con un fundido de ~100 ms, sin la transformación
  desde la tarjeta. **Lector de pantalla**: `uiautomator dump --compressed` (lo que ve TalkBack; el volcado normal trae
  también los glifos de los íconos y la pantalla de atrás del `transparentModal`, que TalkBack no ve) en 13 pantallas:
  ningún control sin etiqueta, pestañas con rol `tab` y la elegida seleccionada, controles segmentados como radios, el
  slider de precio como `SeekBar` con valor y acciones, y las hojas (Filtros, Editar perfil, Cancelar) dejan fuera lo de
  atrás; con TalkBack encendido, al abrir Filtros el foco va al título de la hoja. No se pudo recorrer elemento por
  elemento con adb (los toques inyectados saltan la exploración táctil y Alt+flechas no mueve el foco): queda para una
  persona con TalkBack (y VoiceOver, sin Mac). Tras L25 la tarjeta de plan dice «Cabalgata cafetera y tubing, verificada
  RNT, Fredonia, 1 día, puntaje 4.8 con 6 reseñas, $ 189.000 por persona», la de reserva «Graffiti tour Comuna 13 con
  guía local, Comuna 13 Graffiti Tours, reserva DIV-FUT02, confirmada, salida jue 3 dic, 09:00 en 5 días, 1 persona,
  total $ 75.000», su botón «Cancelar la reserva DIV-FUT02» y el de comparar «Agregar a comparar: Cabalgata cafetera y
  tubing». **Web** (`expo start --web` en 8080): login, Explorar, la ficha, `/reservas` recargada y `/agencias` sin
  errores en la consola; 4 avisos de Reanimated (las entradas personalizadas no corren en web: el contenido aparece sin
  animar). **Transiciones** (screenrecord a 10 fps + desvío de cada cuadro): registro → datos sin cuadros vacíos
  (antes ~0,6 s; cuenta local `t21b.prueba@diverso.test`); cerrar sesión ~0,2 s de fondo (antes ~0,6 s); «Cuenta demo»
  → Explorar igual que tras 35c7935; arranque en frío en claro sin tarjetas blancas, pero con ~0,5 s de fondo liso entre
  la splash y el login mientras el abanico espera las fotos (en el dev build las sirve Metro por HTTP; en release van en
  el APK): mirarlo en un build de release. Queda fuera: el mismo fondo vacío al aceptar en `/consentimiento` (mismo
  mecanismo que el registro, L25); «Reseñar», «Completar pago» y «Ya pagué, verificar» repiten su etiqueta entre
  reservas; las cuentas locales `t21.prueba@` y `t21b.prueba@diverso.test` (contraseñas aleatorias, no guardadas) quedan
  en el Supabase local hasta el próximo `db reset`. Los primeros cuadros de un relanzamiento muestran un login viejo: es
  la captura de la tarea que guarda Android, no la app. Quedan escuchando un node en 8083 (Metro anterior, TaskStop no lo
  cierra en Windows) y el Metro de 8084.
- L26 (T21, 2026-11-28; commits 61c3365 `AuthScreenLayout` pasa a llamarse `StickyScreenLayout`, 4850753 el
  consentimiento sigue a la vista hasta que monta el destino). El fondo vacío al aceptar en «Antes de continuar» que
  quedó fuera en L25 (e). **Causa**: el mismo mecanismo que el defecto 1 de L25, en el consentimiento.
  `isScreenVisible` es «el redirect no la sacaría de su ubicación»; con la respuesta «aceptado», `sessionRedirect` en
  `/consentimiento` devuelve `desde` (o `/`), así que en ese mismo render `screenLayout` cambiaba el consentimiento por
  el fondo vacío, y recién en el efecto siguiente `useGuard` hacía `dismissAll` + `replace` y se montaba el destino. El
  login y el registro no tienen ese hueco porque, una vez a la vista, se quedan montados mientras el guard los saca
  (`AuthScreenLayout`, T16); el consentimiento no estaba en ese grupo. Evidencia en Jest (el `Profiler` de L25 alrededor
  del stack, anotando los testID de cada commit desde el toque): aceptar → Explorar `[consent-screen (tarjeta, botón
  cargando)] → [] → [screen-CatalogView]`; aceptar → `desde` igual, con `[screen-ProfileView]`; crear la cuenta con el
  consentimiento pendiente y aceptar `[consent-screen] → [] → [screen-TravelerDetailsView]`; un enlace a `/perfil` con
  la verificación en curso que responde «al día» `[] → [] → [screen-ProfileView]` (dos commits vacíos), y «Cerrar
  sesión» en el consentimiento `[] → [login-screen]`. Después del arreglo: `[consent-screen …] ×2 → [destino]` en los
  cuatro y `[consent-screen] → [login-screen]` al cerrar sesión.
  **Arreglo**, en el guard (quien decide qué se pinta mientras saca a alguien de una pantalla): `isStickyScreen(path)`
  en `session-redirect.ts` (las de acceso + `/consentimiento`: pantallas sin datos protegidos de las que el guard saca
  al usuario), y `screenLayout` envuelve esas en `StickyScreenLayout` (el `AuthScreenLayout` de T16, renombrado con el
  servicio de lenguaje de TypeScript porque ya no es solo de acceso): una vez a la vista se quedan montadas hasta que la
  navegación las quita, y el destino entra encima. Si nunca estuvo a la vista (un enlace a `/consentimiento` sin sesión),
  sigue sin montarse. `isScreenVisible` y `sessionRedirect` no cambian: las protegidas siguen pasando al fondo vacío en
  ese mismo render y no se montan mientras se verifica (`consent.test` sin tocar); `isAuthScreen` queda solo para la
  pausa (D-l). `ConsentView`: como ahora sigue a la vista con `accepted`, ya no vuelve a ofrecer nada en ese estado: si
  se aceptó ahí (`saved`), la tarjeta queda con «Aceptar y continuar» cargando y «Cerrar sesión» deshabilitado; si no
  hubo que aceptar (el enlace en frío), el progreso, nunca las casillas. Si al volver a consultar el servidor pide otra
  versión (`pending`), se puede aceptar de nuevo (no se queda cargando). Por qué no en `isScreenVisible` (el
  consentimiento siempre visible con sesión): un `/consentimiento` que nunca estuvo a la vista asomaría un instante, y
  cerrar sesión seguiría pasando por el fondo vacío; la regla «una vez a la vista, se queda» ya existía para el login.
  Sin demoras ni animaciones, sin dependencias nuevas ni cambio nativo (no pide rebuild).
  Decisiones y desvíos: (a) Cambia también «Cerrar sesión» en el consentimiento (mismo mecanismo; no estaba en el
  encargo): ya no hay fondo vacío, pero en ese instante la tarjeta cambia por el progreso (sin sesión el VM vuelve a
  `checking`) mientras entra el login. No se congeló la tarjeta: queda para mirar en el dispositivo. (b) El login que
  suelta su pausa con la verificación en curso (L19 d) pasa por el progreso del consentimiento; ahora ese progreso sigue
  a la vista hasta Explorar, sin el fondo vacío al quedar aceptado. (c) El registro al día (5f9162c) y el login de T16
  (35c7935) no se tocaron: solo cambió el nombre del componente que ya usaban.
  Gotchas: (1) El script del servicio de lenguaje (en el scratchpad, sin commit) renombró el símbolo y sus usos, pero
  `getEditsForFileRename` no devolvió cambios con las rutas de Windows y `findRenameLocations` con `findInComments` solo
  mira los archivos que importan el símbolo: los dos imports del archivo renombrado y los comentarios de `SignUpView`,
  `useLoginViewModel` y `LoginPhotoFan` se cambiaron a mano (nombre de módulo y comentarios, ningún string de
  contrato). (2) Mantener una pantalla a la vista mientras se va obliga a mirar qué pinta en el estado en que se va: sin
  el cambio de `ConsentView`, el `Profiler` mostraba la tarjeta con las casillas al responder «al día» un enlace en frío.
  (3) Las pruebas de rutas no llegan a ver el botón volver a su texto (sin el cambio de `ConsentView`, las tres de
  aceptar pasaban igual; solo caía la del enlace en frío): eso lo prueba `consent-design.test`. (4) Los `node -e` con
  comillas dentro de un heredoc se rompieron otra vez (L20, L23, L25): los scripts van a un archivo del scratchpad.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` completo antes de cada commit; tras 4850753, 2 corridas seguidas
  sin el aviso del worker, las dos con 175 suites + 1 omitida, 2407 pasan y 6 omitidas (antes 174 + 1 y 2397; +10).
  Nuevas: `tests/app/consent-handoff.test.tsx` (4, con el router real y cada commit: aceptar → Explorar, aceptar →
  `desde` `/perfil`, un enlace con la verificación en curso que responde «al día», «Cerrar sesión»),
  `sign-up-handoff.test` (+1: crear la cuenta con el consentimiento pendiente → aceptar → «Completa tus datos», sin
  volver al formulario), `consent-design.test` (+3: aceptado desde ahí sigue cargando; si el servidor pide otra versión
  se puede volver a aceptar; al día sin aceptar, el progreso) y `session-redirect.test` (+2, `isStickyScreen`);
  `sticky-screen-layout.test` es `auth-screen-layout.test` renombrado. Contra el código de antes, 9 de las 10 estaban en
  rojo (la de «otra versión» no: es la guarda de no quedarse cargando). Sin emulador, adb, Metro, navegador ni Supabase
  (prohibido en esta tarea). Queda para el orquestador en el dispositivo (grabando a 10 fps como en L25): (1) una
  cuenta con el consentimiento pendiente (en el Supabase local, borrar sus filas de `public.consents`) → «Antes de
  continuar» → las dos casillas → «Aceptar y continuar»: el botón sigue cargando y Explorar entra con su fundido encima,
  sin cuadros de fondo solo; (2) lo mismo entrando por un enlace protegido en frío (`diverso://perfil`,
  `/reservas/<id>`): al aceptar llega a ese enlace, y si la cuenta está al día el progreso de «Antes de continuar» sigue
  hasta que entra, sin mostrar las casillas; (3) crear una cuenta con el consentimiento pendiente (R11: la app con otra
  versión legal) → aceptar → «Completa tus datos» entra desde la derecha encima, sin volver al formulario; (4) «Cerrar
  sesión» en «Antes de continuar»: sin fondo vacío; mirar si se nota el cambio de la tarjeta por el progreso durante el
  fundido del login; (5) que siga igual: registro al día → «Completa tus datos» (5f9162c), «Cuenta demo» → Explorar
  (35c7935) y salir → login, y que con el consentimiento pendiente ninguna pantalla protegida asome.
  Verificación del orquestador (2026-11-28): 61c3365, 4850753 y ae8556f sin líneas de atribución; revisado que
  `isStickyScreen` solo suma `/consentimiento` (comparación exacta) a las de acceso y que `screenLayout` sigue cambiando
  las protegidas por el fondo vacío. `npx tsc --noEmit` limpio y `npx jest` 2 corridas sin el aviso del worker (175
  suites + 1, 2407 pasan). En el emulador contra el Supabase LOCAL, con los consentimientos de `viajero@demo.com`
  dejados pendientes por SQL (se borraron sus filas v3): **antes** del arreglo, «Aceptar y continuar» → ~0,6 s de fondo
  vacío (6 cuadros a 10 fps) → Explorar; **después**, el botón sigue cargando sobre el consentimiento y Explorar entra
  con su fundido encima (un cuadro con las dos pantallas superpuestas), sin cuadros vacíos. «Cerrar sesión» en «Antes de
  continuar»: sin fondo vacío; la tarjeta pasa a la rueda de progreso ~0,5 s mientras se cierra la sesión y después
  entra el login (se lee como «procesando»; se deja así). Al final se volvió a entrar con la cuenta demo y se aceptó: sus
  dos consentimientos v3 quedan con `origen = 'app'` (el seed los pone con `seed`; el próximo `db reset` lo deja igual).
  No se probaron en el dispositivo el enlace protegido en frío (punto 2) ni el registro con el consentimiento pendiente
  (punto 3, necesita otra versión legal en la app): los cubren `consent-handoff.test` y `sign-up-handoff.test`.
- L27 (fuera de las T, riesgo (6) de L22; 2026-11-28; rama `fix/profile-photo-single-slot` desde `feat/viajero-rediseno`;
  commits 1c23b7d migración 0020 y pruebas SQL, 992481b la app, aec0811 las fotos sin caché HTTP tras la verificación del
  orquestador: ver «Corrección» al final). **Por qué**: con 0019 cada foto era un objeto nuevo
  (`<uid>/<timestamp>.<ext>`): guardar `foto_path` y RECIÉN ENTONCES borrar la anterior, sin garantía. Quedaban
  huérfanas si ese borrado fallaba, si fallaba el de rescate (guardar la ruta falló) o si la app moría entre pasos, y las
  políticas dejaban subir cualquier `<uid>/<nombre>.(png|jpg|jpeg|webp)`: llamando a la API directo se llenaba la
  carpeta (sin cuota). **Diseño** (elegido por el usuario): UN objeto por viajero, `<uid>/avatar`, sin extensión (el
  nombre no depende del formato), que se pisa con `upsert`. El tipo real lo sigue exigiendo el bucket (png/jpeg/webp,
  5 MB, de 0019) y Storage lo sirve con el Content-Type con que se subió (comprobado en local: sin extensión responde
  `image/jpeg`). `0020_foto_perfil_unica.sql`: `es_avatar_de_mi_perfil(name)` (igualdad exacta con `auth.uid() ||
  '/avatar'`; `revoke`/`grant` como 0019); las cuatro `profile_photos_*` recreadas: `insert` y `update` (`using` y
  `with check`) solo el avatar (es la cuota, y el upsert de Storage pide insert + update + select del mismo objeto);
  `select` y `delete`, el avatar o `es_foto_de_mi_perfil` (los nombres de 0019, sin cambios). `guard_profile_datos`: un
  `foto_path` NUEVO debe ser exactamente `new.id || '/avatar'` y existir en `profile-photos` (si no,
  `FOTO_PATH_INVALIDO`); un valor que no cambia sigue sin revalidarse. **Fotos de 0019**: se siguen leyendo y borrando
  por su dueño, pero no se crean, pisan ni renombran; un `foto_path` viejo vale mientras no cambie. Al subir una foto,
  la app pisa `<uid>/avatar`, pasa `foto_path` a `<uid>/avatar` y borra la vieja (sin garantía: si falla queda ese
  objeto, pero ya no crecen). Limpiar a mano va por la API de Storage (dashboard o `remove` con la service role): un
  `delete` directo en `storage.objects` falla aunque sea postgres (`storage.protect_delete()`), y borrar la fila no
  borra el archivo. **App**: `profileAvatarPath(uid)` (única fuente del nombre); `ProfileApi.uploadPhoto(…, {
  overwrite })` → `x-upsert` y `cacheControl` `PROFILE_PHOTO_CACHE_SECONDS` (primero 60 s; desde aec0811, 0: ver
  «Corrección»);
  `ProfileRepository.uploadPhoto`: valida el tipo (`PROFILE_PHOTO_TYPES`, `ArgumentError` sin llamar al servidor; se
  fue `PHOTO_EXTENSION`), pisa el avatar, escribe `foto_path` solo si todavía no es el avatar y, si era uno viejo, lo
  borra después de guardar; NUNCA borra el avatar recién subido (si guardar la ruta falla, queda sin usar y el próximo
  intento lo pisa; la foto que se ve sigue siendo la anterior). `removePhoto` sin cambios (null primero, después el
  archivo). **Foto nueva en pantalla**: `expo-image` usaba `cacheKey = foto_path`; con la ruta fija mostraría la foto
  vieja (en memoria y en disco, también tras reiniciar). La URL sola tampoco alcanza: el token de `createSignedUrl` es
  el mismo dentro del mismo segundo (comprobado en local: dos firmas seguidas dan la misma URL; con 1 s de diferencia,
  otra) y bajaría la foto en cada carga. Ahora `ProfileRepository.photo(path)` firma y lee en paralelo la versión del
  objeto (`ProfileApi.photoVersion` = `storage.info()`: `version`, o el ETag) y la clave es `<ruta>#<versión>`: igual
  entre cargas (no se vuelve a bajar), distinta al pisar (en local, la `version` cambia en cada upsert y el `id` del
  objeto no). Si la versión no se puede leer, la clave es la URL firmada (nunca una clave vieja). El VM guarda `photoKey`
  en el estado y, después de subir, vuelve a pedir `profiles.photo` (URL firmada y versión nuevas); si no se puede
  firmar, usa la URI local de la foto como URL y como clave. **Pruebas**: SQL `0020_foto_perfil_unica.sql` (nuevo: el
  `delete` directo bloqueado; las cuatro políticas y permisos; subir y pisar el avatar con insert, upsert `on conflict`
  y update sin crear otro objeto; ya no se sube un nombre de 0019, `avatar.jpg`, `Avatar`, subcarpetas ni fuera de la
  carpeta; no se renombra el avatar ni se pisa o renombra una foto vieja; otro viajero, una agencia y el anónimo no leen,
  pisan ni borran el avatar ajeno; las fotos viejas se leen y se borran; `foto_path` solo acepta `<id>/avatar` si existe,
  un viejo que no cambia no se revalida, de avatar no se vuelve a un nombre viejo, y sin sesión aplica igual).
  `0019_datos_viajero.sql` cambió porque 0020 cambia lo que afirmaba (`supabase test db` corre sobre la base con todas
  las migraciones): las fotos que subía (`<uid>/<timestamp>.jpg`, png, webp, JPEG) pasan a ser objetos que ya existían
  (creados como postgres), sube y actualiza el avatar, «una foto de 0019 ya no se actualiza» (0 filas) y `foto_path`
  acepta el avatar; marcado con «(0020)», como 0005 con 0006/0007. TS primero en rojo (39 fallaban) y después en verde:
  `profile-repository.test` (avatar, mismo nombre para png/webp, avatar ya guardado = solo pisar, vieja borrada después
  de guardar, el avatar nunca se borra, tipo inválido, `photo` con versión / sin versión / al pisar), `profile-api.test`
  (`x-upsert` y `cache-control` de la subida, `info`, orden de los pedidos, al pisar se firma otra vez y cambia la
  clave), `profile-view-model.test` (pisar el avatar pide otra firma y cambia `photoKey`; recargar la mantiene; foto
  vieja se sigue viendo), `ProfileView.test` (la `cacheKey` que recibe `expo-image` cambia al pisar). Verificación:
  `supabase db reset` + `supabase test db` (19 archivos, «All tests successful»); en el viajero `npx tsc --noEmit`
  limpio y `npx jest` 2 corridas seguidas sin el aviso del worker (175 suites + 1 omitida, 2426 pasan y 6 omitidas;
  antes 2407); en el panel `npx tsc --noEmit` limpio y `npx vitest run` 78 archivos / 1105 (el panel no lee fotos de
  perfil). Además, a mano contra el Storage LOCAL con la cuenta demo (script del scratchpad, sin commit): upsert dos
  veces → el mismo objeto con otra `version`, sin `upsert` → 409, `<uid>/otra.jpg` → 403 (RLS), `text/html` → 415, la
  URL firmada sirve `Content-Type` del objeto; el avatar se borró al final. En local la descarga firmada responde
  `Expires` (vencimiento del token) y no el `Cache-Control` del objeto. De ahí saqué, MAL, que la frescura no dependía de
  los 60 s: `info` sí manda el `Cache-Control` del objeto, y esas pruebas (Python sin caché HTTP) no podían verlo.
  Sin emulador, adb, Metro ni nube; sin dependencias nuevas ni cambio nativo (no pide rebuild).
  Queda para el orquestador **en el dispositivo** (contra el Supabase LOCAL): (1) cuenta sin foto → «Editar perfil» →
  galería → guardar: el avatar se ve y en la base hay UN objeto `<uid>/avatar` y `foto_path = '<uid>/avatar'`;
  (2) cambiar la foto por OTRA imagen (cámara y galería): la tarjeta de 92 y la hoja muestran la nueva al instante, sin
  un cuadro con la vieja; salir de la pestaña y volver, y cerrar y abrir la app: sigue la nueva; sigue habiendo un solo
  objeto; (3) una foto de 0019: subir `<uid>/1764300000000.jpg` con la service role (dashboard local) y dejar
  `foto_path` en ese nombre (con `profiles_guard_datos` deshabilitado un momento) → Perfil la muestra → cambiar la
  foto: `foto_path` pasa a `<uid>/avatar` y el objeto viejo desaparece; (4) «Quitar foto»: `foto_path` null, sin
  objetos en la carpeta, la inicial; (5) sin red al guardar: el aviso «No pudimos subir la foto…» y la foto de antes.
  **Antes del push de 0020 a la nube** (la nube ya tiene 0019: 44428bb): `supabase migration list` (debe faltar solo
  0020) y dry-run; consultas de solo lectura de qué hay: `select name from storage.objects where bucket_id =
  'profile-photos'` y `select id, foto_path from profiles where foto_path is not null` (no hay app publicada, así que
  deberían ser pocas o ninguna: las de pruebas siguen leyéndose y se pueden borrar desde el dashboard; NUNCA con SQL).
  0020 no mueve datos: recrea las políticas y las funciones. Orden: push de 0020 y recargar los clientes juntos: la app
  de antes de 992481b (nombres con timestamp) contra 0020 ya no puede subir fotos (403 → «No pudimos subir la foto…»), y
  esta app contra una nube sin 0020 tampoco (`<uid>/avatar` no tiene extensión → RLS y `FOTO_PATH_INVALIDO`); en los
  dos casos solo falla la foto, con el aviso, y la anterior sigue. Después del push: las cuatro políticas en el
  dashboard, y una foto subida y cambiada desde la app contra la nube (que `storage.info()` responda; si no, la clave
  pasa a ser la URL firmada: la foto se ve igual de nueva, pero se baja en cada carga). Queda igual: al borrar una
  cuenta su avatar queda en el bucket (`profiles` cae en cascada, Storage no); la supresión es manual por la API.
  **Verificación del orquestador** (2026-11-28, emulador con el dev build contra el Supabase LOCAL): SQL 19/19, tsc y
  jest 2× (2426) en verde; la primera foto (A) bien: un objeto `<uid>/avatar` y `foto_path`. **Defecto**: al pisarla
  con B (17:39:52) el bucket quedó bien (un objeto, `version` a734… → ed21…), pero la hoja que se cerraba y la tarjeta
  de 92 mostraron A en todos los cuadros (grabación a 10 fps); tras un arranque en frío (pasado más de 60 s), B.
  **Causa** (la confirmó el orquestador): el Storage manda el `Cache-Control` del objeto también en `GET
  /storage/v1/object/info/…` (`cache-control: max-age=60`, `etag`, `last-modified`), y la red de React Native en Android
  (OkHttp, con caché HTTP) reusó la respuesta de `info()` de la carga anterior durante 60 s: `photoVersion()` dio la
  versión de A, la clave `<ruta>#<versión>` era la de A y `expo-image` mostró A. Con el `max-age=3600` por defecto de
  supabase-js habría durado una hora. Jest no lo veía (la API es un doble sin caché HTTP) ni mis pruebas a mano (Python,
  sin caché HTTP). **Gotcha**: en Storage, `info` devuelve el `Cache-Control` del OBJETO y la caché HTTP de RN (OkHttp;
  NSURLCache en iOS) lo respeta; cualquier GET de metadatos de un objeto que se pisa en la misma ruta hereda su TTL.
  **Corrección** (aec0811): `PROFILE_PHOTO_CACHE_SECONDS = 0` → toda foto se sube con `cache-control: max-age=0`, así
  `info` responde `max-age=0` y la caché del teléfono tiene que volver a preguntar (comprobado en local: con 60 `info`
  responde `max-age=60` y con 0, `max-age=0`; `info` ignora `If-None-Match` y responde 200 siempre, así que la
  revalidación siempre trae la versión actual). No se pierde nada: la imagen la sigue guardando `expo-image` con su
  clave (ruta + versión), cada firma es otra URL (la CDN casi nunca reusa una), y la Smart CDN de la nube (Pro o más)
  no usa este TTL: invalida al pisar, en hasta 60 s, y el TTL es solo para los clientes (documentación de Supabase
  «Smart CDN»; en el plan gratis, según storage-js, el TTL vale «en el navegador y en la CDN»: con 0 no se cachea, y
  con firmas nuevas en cada carga tampoco se aprovechaba). Comparado con: (a) una versión del lado de la BD (RPC que
  lea `storage.objects.version`; PostgREST responde por POST y sin `max-age`): no depende de la semántica HTTP y
  arreglaría también los objetos ya subidos con 60, pero ata un contrato público a columnas internas de Storage que
  están cambiando (versionado: `archived_at`, `is_versioned`) y no cambia nada para los bytes de la imagen; (b)
  `list` (POST, no se cachea): búsqueda por prefijo y API en reemplazo. Se eligió arreglar la causa (el TTL del
  objeto), sin SQL nuevo: 0020 no cambia. **Pruebas** (primero en rojo, 3 fallaban): `fake-supabase` suma una caché
  HTTP opcional (`httpCache`: reusa un GET sin llegar al servidor mientras su `max-age` no venza, como OkHttp);
  `profile-api.test`: toda subida lleva `cache-control: max-age=0` (con y sin `overwrite`), y con `ProfileRepository`
  encima y un Storage falso que devuelve en `info` el `Cache-Control` con que se subió: subir A, `photo`, pisar con B,
  `photo` → `#v2` y la segunda lectura de la versión llega al servidor (con 60 daba `#v1`, el defecto del
  dispositivo); y un control con el objeto guardado con `max-age=60` que da la versión vieja (lo que pasaba). Resultados:
  `npx tsc --noEmit` limpio; `npx jest` 2 corridas seguidas sin el aviso del worker (175 suites + 1 omitida, 2428 pasan
  y 6 omitidas, +2). Sin cambios de SQL (no hizo falta `db reset`), ni emulador, adb, Metro o nube. **Para volver a
  mirar en el dispositivo** (Supabase LOCAL; recargar el bundle con aec0811): (1) el avatar que dejó la verificación
  (`viajero@demo.com`) sigue guardado con `max-age=60`: la PRIMERA vez que se pisa, si `info` se leyó en los 60 s de
  antes (abrir Perfil y cambiar la foto enseguida), todavía puede verse la vieja hasta 60 s; para probar limpio, pisarla
  una vez y esperar más de 60 s, o quitarla y subir otra; desde ahí el objeto queda con `max-age=0` (en la base,
  `metadata->>'cacheControl'`); (2) con ese objeto: A → guardar → B → guardar enseguida: la hoja y la tarjeta muestran
  B en el primer cuadro después de guardar (grabar a 10 fps), y otra vez con C; (3) salir de la pestaña y volver, y un
  arranque en frío: sigue la última; (4) los puntos (1), (3), (4) y (5) de arriba siguen valiendo. En la nube no puede
  haber avatares con 60 (con 0019 `<uid>/avatar` no se podía subir: no tiene extensión) y una foto vieja de 0019 tiene
  otra ruta (su `info` cacheado no se cruza con el del avatar): todo avatar nace con `max-age=0`. Después del push, en
  la primera foto subida contra la nube: `metadata->>'cacheControl' = 'max-age=0'` (consulta de solo lectura).
  Verificación del orquestador (2026-11-28): 1c23b7d, 992481b, 421b8ec, aec0811 y aa6652b sin líneas de atribución;
  revisado 0020 (`es_avatar_de_mi_perfil` compara el nombre exacto con sesión; insert/update solo el avatar, también en
  el `with check`; select/delete el avatar o los nombres de 0019; el trigger sigue `security definer` y solo cambia la
  regla de la ruta). `supabase test db` 19 archivos en verde, `npx tsc --noEmit` limpio y `npx jest` sin el aviso del
  worker (175 suites + 1; 2426 pasan con 992481b, 2428 con aec0811). En el emulador contra el Supabase LOCAL con
  `viajero@demo.com` y dos fotos de prueba en la galería (una A verde y una B naranja, borradas al final): con 992481b
  la primera foto dejó un solo objeto `<uid>/avatar` y `foto_path` apuntándolo, pero pisarla por la B mostró la A en
  la hoja y la tarjeta hasta reiniciar: el `info()` con `max-age=60` salía de la caché HTTP de OkHttp (confirmado con
  las cabeceras del endpoint `object/info`). Con aec0811: «Quitar foto» deja `foto_path` en null y el bucket vacío;
  A (17:54:02) → B (17:54:27) → A (17:54:52), cada cambio dentro del minuto que antes fallaba: la tarjeta muestra la
  foto recién guardada, el bucket tiene siempre UN objeto con versión nueva y `max-age=0`; la última sigue al cambiar
  de pestaña y tras un arranque en frío. No se probaron en el dispositivo la foto de antes de 0020 que pasa al avatar ni
  guardar sin red (los cubren `0020_foto_perfil_unica.sql` y las pruebas del repositorio y del VM).
- L28 (fuera de las T: pedido del usuario sobre T10 y T15; 2026-11-28; rama `feat/viajero-plan-open-agency-search` desde
  `origin/main` ea258a3; commits ec52159 tiempos de la apertura, 4badbfc el plan de la tarjeta en el primer cuadro,
  6418501 la tarjeta se ve hasta que se dibuja la foto de la ficha, 90a9c46 filtro de agencias en el VM, 91db844 el
  buscador en «Agencias», 0328173 una prueba de checkout que fallaba al cambiar el minuto). **Qué se midió** (el
  orquestador, emulador Android con el dev build, «Cabalgata cafetera y tubing» en «Lo más reservado», `screenrecord`
  analizado a 30 fps): del toque a la ficha quieta y completa ~1,3 s: ~0,2 s de presión de la tarjeta, ~0,37 s de la
  foto y la hoja creciendo (t = 1,67 → 2,03 s) y ~0,45 s de esqueleto a pantalla completa esperando el detalle
  (2,03 → 2,47 s). Y dos cuadros en blanco: (a) al tocar, la foto de la tarjeta se vuelve un marcador vacío un cuadro
  justo antes de crecer; (b) cuando el esqueleto pasa a la ficha, la foto grande de arriba se pone blanca un cuadro
  (brillo medio de ~199 a 231, se pierde el detalle) y vuelve.
  **Causas** (en el código): (1) los tiempos de T10 (foto 480 ms, velo 420, hoja y barra 420 tras 200 y 280, vidrio 240
  tras 300: todo quieto a los 700 ms) vivían como constantes sueltas en `use-container-transform.ts`. (2) El detalle se
  pedía DESPUÉS de montar la ficha y en serie (`planDetail` y recién entonces `reviews.byPlan`), y hasta que llegaban
  las dos la ficha era `PlanDetailSkeleton`, aunque la tarjeta ya tenía el mismo plan: `catalog.search` y
  `catalog.planDetail` piden la MISMA fila (`*, agencies(*), plan_dates(*)`, `catalog-api.ts`). (b) El esqueleto pintaba
  la foto de la tarjeta con SU `Image` (`plan-detail-skeleton-photo`) y la ficha cargada montaba OTRA, la de
  `PlanGallery`, en otro lugar del árbol: la del esqueleto se desmontaba y la de la galería nacía vacía. expo-image con
  la caché por defecto (`cachePolicy: 'disk'`) hace `skipMemoryCache(true)` (`ExpoImageViewWrapper.createPropOptions`,
  Android): toda vista nueva lee y decodifica de disco, y mientras tanto se ve el fondo de la pantalla (`#F2F5F2`: el
  salto a 231). (a) El recorte de la ficha se dibuja sobre la tarjeta desde el primer cuadro (progreso 0 = el
  rectángulo de la tarjeta), pero su foto es también una vista de expo-image recién montada y sin decodificar: ese
  cuadro la tarjeta quedaba tapada por el marcador gris del esqueleto (antes) o por el fondo de la ficha (con el plan
  de una). La foto de la tarjeta no se oculta en ningún momento: la tapa la ficha.
  **Nuevos tiempos** (tokens de `src/ui/theme/motion.ts`, todos entre un 35 y un 40 % menos, la misma familia de
  curvas): `Timings.containerTransform` 480 → 300 ms (ida y vuelta, enfática), `dim` 420 → 260, nuevos `planRise` 260
  (hoja y barra al entrar y la entrada por defecto sin tarjeta; antes 420), `planRiseOut` 150 (antes 240),
  `planGlassIn` 150 `ease` (antes 240) y `planGlassOut` 75 (antes 120); `PlanOpen` = demoras de hoja, barra y vidrio
  120 / 170 / 190 (antes 200 / 280 / 300) y `photoWait` 120. Toda la apertura queda quieta a los 430 ms de empezar a
  crecer (antes 700); la vuelta (botón y back de Android con `BackHandler` + `useFocusEffect` de T10) dura 300. Reduce
  motion sigue igual: fundido de 150 ms (`reducedFade`), sin escala ni recorte, y no espera a la foto. La presión de la
  tarjeta (`pressCard` 160, compartida por todas las tarjetas) no cambió: la ficha se abre al soltar (`onPress`), y
  abrirla al apoyar el dedo rompería el scroll de los carriles. Lo que sí se recortó del traspaso es lo nuestro: la
  espera a la foto tiene tope de 120 ms (lo normal es 1 a 3 cuadros) y el refresco del VM ya no repinta la hoja entera
  al arrancar (`update` no pinta si nada cambia), que justo al montar le quitaba el hilo de JS al `onDisplay` que
  destapa la ficha.
  **Pintar de una en vez de precargar**: `openPlan(router, plan, foto)` deja el plan de la tarjeta en
  `src/features/plan/plan-preview.ts` (`rememberPlanPreview` / `takePlanPreview(planId)`: consumible y solo del mismo
  id, como el origen de T10 y la reserva adelantada de `bookings/between-screens.ts`); `openPlan(router, id)` (reservas)
  no deja nada. La ficha lo toma al montarse y `usePlanDetailViewModel({ initial, notify })` lo pinta en el primer
  cuadro: sin esqueleto, `loading` false, y `load` lo refresca en segundo plano (cupos y fechas de ahora) pidiendo plan
  y reseñas A LA VEZ (`Promise.all`; si fallan las reseñas sigue fallando todo, gotcha 13). Mientras llegan las reseñas
  (`reviewsLoading`) su sección muestra `ReviewsSkeleton` (una o dos tarjetas de 60, ocultas al lector) y no «Carga al
  volver a abrir…». Si el refresco falla con el plan de la tarjeta a la vista, se queda y avisa «No pudimos actualizar
  el plan.» (como el detalle de la reserva con «No pudimos actualizar la reserva.»); sin plan de la tarjeta (enlace
  directo, reservas, reintentar), el error de siempre. El comparador también pasa el plan. `PlanOrigin` ya no lleva
  `photoUri`, el esqueleto ya no lleva foto y se fue la barra de estado clara del esqueleto: la foto que crece es la
  galería de la ficha desde el primer cuadro, y el refresco re-pinta la MISMA galería (misma `key` `0-<url>`, mismo
  lugar), o sea la misma vista nativa: arregla (b) de raíz. Por qué no precargar al apoyar el dedo: el plan ya estaba en
  la tarjeta, así que lo que queda en camino (cupos frescos y las reseñas, al final de la hoja) no está en lo que se ve
  al abrir; precargar pedía los repositorios en las tarjetas (`ui/` → `composition`) o una petición que empezara fuera
  del VM (su dueño, con su error y su desmontaje), para ganar solo lo que tarda el montaje. Costo conocido: si la lista
  venía de una búsqueda con fecha, el plan de la tarjeta trae solo las salidas de ese día y la barra puede cambiar de
  fecha cuando llega el refresco (~0,4 s).
  **(a) La tarjeta se ve hasta que se dibuja la foto**: abierta desde una tarjeta y con foto (`heroPhoto` =
  `plan.mainPhoto` al montar), el recorte (`plan-transition-clip`) arranca con opacidad 0, sin velo y sin crecer; la
  primera foto de la galería pasa su `onDisplay` (`PlanPhoto.onDisplay` → `PlanGallery.onHeroDisplay` →
  `useContainerTransform().onHeroDisplay`) y recién ahí la ficha se ve en el rectángulo de la tarjeta y crece. Tope
  `PlanOpen.photoWait` (120 ms, `setTimeout` limpiado al desmontar): una foto lenta o rota no frena la apertura. No
  esperan: un plan sin fotos (el emoji sobre menta es una `View` que se dibuja en el primer cuadro), la ficha sin
  tarjeta, iOS (plan B) ni reduce motion. Atrás mientras espera: vuelve sin haber crecido y navega una sola vez. La
  entrada que arrancó se recuerda (`started`): un `onDisplay` tardío no la reinicia, y si reduce motion llega un render
  tarde la cambia a fundido como antes. Descartados: `placeholder` (otra imagen que también carga async),
  `transition={0}` (ya es el valor por defecto: el vacío es del decodificado, no de un fundido) y `cachePolicy:
  'memory-disk'` (la clave de memoria de Glide incluye el tamaño: la de la tarjeta de 278 × 156 no le sirve a la foto
  de la ficha).
  **Buscador de «Agencias»** (`src/features/agencies`): `agency-search.ts` con `matchesAgencyQuery` / `filterAgencies`
  puras: `normalizeSearch` (la de Explorar y de `plans.busqueda`, 0011) sobre nombre + municipio, y CADA palabra tiene
  que estar («jerico» → Jericó; «tours jardin» → «Café y Montaña Tours» de Jardín); vacío, espacios o solo comodines no
  filtran; no reordena. `useAgenciesViewModel` suma `query`, `setQuery`, `clearQuery`, `searching`, `total` y
  `noMatches`; `agencies` = filtrar(ordenar(raw)), en memoria, sin volver a consultar; se combina con el orden en los dos
  sentidos y lo escrito sobrevive a una recarga (y se aplica si se escribió mientras cargaba). Vista: el `SearchBar` de
  Explorar (52, `surface`, lupa, ✕ «Borrar búsqueda»), FIJO en la cabecera entre el título y el segmentado,
  placeholder «Buscar agencia o municipio…», nombre «Buscar agencias», `returnKeyType="search"`; solo con agencias o
  cargando, como el segmentado. «N verificadas»: sin buscar, el total («11 verificadas»); buscando, «3 de 11
  verificadas» (`agencyCountLabel`), en una región `accessibilityLiveRegion="polite"` (TalkBack lo anuncia). No baja a
  «3 verificadas»: es un dato del directorio (`agencias_publicas` solo devuelve habilitadas, L18 e) y diría que solo hay
  tres, pero quien busca necesita saber cuántas quedaron. Sin coincidencias: `StatusMessage` con la lupa, «Sin
  resultados» (encabezado), «No encontramos agencias con «xyz». Prueba con otro nombre o municipio.» y «Limpiar
  búsqueda» tonal; el segmentado y el buscador siguen (no es «Aún no hay agencias»). Teclado: el `ScrollView` con
  `keyboardShouldPersistTaps="handled"` (una tarjeta se abre al primer toque con el teclado abierto) y
  `keyboardDismissMode="on-drag"`; escribir no cambia la `key` de la lista (no re-escalona; la tarjeta que sigue es el
  mismo elemento) y la lleva arriba SIN animar (con el scroll de antes, las primeras coincidencias quedaban arriba,
  fuera de la vista). La barra de pestañas no se tocó.
  Gotchas: (1) en Jest el `onDisplay` de expo-image no llega solo: `fireEvent(imagen, 'display')` sobre el anfitrión
  (`ExpoImage` le pasa `...props`); sin él las aperturas con foto esperan los 120 ms del tope. (2) `scrollTo` del
  `ScrollView` de prueba es un `jest.fn` del PROTOTIPO (`@react-native/jest-preset/jest/mocks/ScrollView.js`, compartido
  por todos): `jest.spyOn(ScrollView.prototype, 'scrollTo')` y `mockClear()` después de montar. (3)
  `checkout-pending.test.tsx` fallaba a veces en la corrida completa: armaba dos `testPendingBooking()`, cada una con su
  `Date.now()`, y si entre la pantalla y la aserción cambiaba el minuto la hora de «Vence a las» no coincidía (0328173).
  (4) `sd` no está en esta máquina (Windows sin brew): los reemplazos fueron con Edit.
  Verificación: TDD (cada prueba primero en rojo: las de (b) con «Unable to find an element with testID: plan-hero»
  mientras cargaba, las de (a) con el recorte sin opacidad). `npx tsc --noEmit` limpio y `npx jest` 2 corridas seguidas
  sin el aviso del worker: 176 suites + 1 omitida, 2481 pasan y 6 omitidas (antes 175 + 1 y 2428: +53 y una suite
  nueva). Pruebas: `motion.test.ts` (+5: los tokens, 35–40 % menos que T10 pieza por pieza, la misma familia de curvas,
  todo quieto antes de 450 ms, `photoWait` menor que la presión), `container-transform.test.tsx` (+9 netas: 300 ms, la
  vuelta y el back de Android en 300, hoja, barra y vidrio a los 120/170/190; el plan de la tarjeta sin esqueleto, la
  MISMA foto antes y después del detalle (b), el marcador de reseñas, el aviso si el refresco falla; (a) el recorte
  invisible sin crecer ni velo hasta `onDisplay`, el tope de 120, sin fotos, sin tarjeta y con reduce motion no esperan,
  atrás mientras espera), `plan-detail-view-model.test.ts` (+7: en paralelo, `initial` de una, refresco sin pasar por
  cargando ni repintar al arrancar, fallo que conserva y avisa, otro id), `open-plan.test.tsx` (+3, reescrita: el plan
  viaja, solo el id lo olvida, se consume una vez), `agency-search.test.ts` (8, nueva), `agency-format.test.ts` (+3),
  `agencies-view-models.test.ts` (+9) y `agencies-list-design.test.tsx` (+9: campo y lugar, filtra, «1 de 4
  verificadas» `polite`, con el orden, ✕, «Sin resultados» + «Limpiar búsqueda», sin re-escalonar y arriba sin animar,
  teclado, sin agencias no hay buscador); además las de las tarjetas, la agencia y el comparador ahora esperan el plan
  en `openPlan`. Sin emulador, adb, Metro (8083/8084), nube ni `.env`; sin dependencias nuevas ni cambio nativo (no pide
  rebuild: recargar el bundle).
  **Para el orquestador en el dispositivo** (emulador con el dev build, Metro con este commit): (1) la misma grabación
  (`screenrecord`, 30 fps, «Cabalgata cafetera y tubing» en «Lo más reservado»): del toque al primer cuadro de la ficha,
  ~0,2 s como antes (la presión) más 1 a 3 cuadros de espera a la foto (nunca más de 4: 120 ms); la foto llega a
  pantalla completa en ~7–9 cuadros (0,30 s; antes 11); hoja y barra quietas ~13 cuadros (0,43 s) después de empezar a
  crecer; CERO cuadros de esqueleto (título, chips, agencia, fecha y precio ya están mientras crece); del toque a la
  ficha quieta y completa ~0,65–0,75 s (antes ~1,3); las reseñas, al final de la hoja, llegan después (primero el
  marcador). (2) Cuadros en blanco, cuadro a cuadro: al tocar, la foto de la tarjeta nunca pasa por gris ni por el fondo
  (el primer cuadro del recorte ya trae la foto); ~0,4 s después de abrir (cuando llega el detalle fresco) el brillo
  medio de la foto de arriba no salta (nada parecido al 199 → 231) ni pierde detalle; repetir desde «Para este fin de
  semana», «En pocas horas», «Mejor calificados», los resultados de una búsqueda y el carril de una agencia. (3) Atrás:
  el back de Android y «Volver» hacen la vuelta en ~9 cuadros (0,3 s) hasta la tarjeta y recién ahí la lista responde;
  con la ficha scrolleada, la copia de la foto como en T10. (4) Reduce motion: fundido de 150 ms al abrir y al volver,
  sin escala. (5) Sin red después de cargar la lista (modo avión): abrir una tarjeta muestra el plan entero, el aviso
  «No pudimos actualizar el plan.» y, en reseñas, «Carga al volver a abrir…». (6) Comparador → «Ver plan»: sin
  transform (como antes), pero sin esqueleto. (7) «Agencias»: «jerico» (o «JERICÓ») encuentra la de Jericó; un pedazo
  del nombre («montaña», «tours») y dos palabras de nombre y municipio; el contador pasa a «N de M verificadas» y vuelve
  al borrar; con «Nombre» o «Más planes» elegido el filtro respeta el orden y al cambiar el orden buscando se
  re-escalona solo lo filtrado; «xyz» → «Sin resultados» con «xyz» y «Limpiar búsqueda» (vuelven todas); el ✕ del
  campo; scrollear abajo y escribir: la lista queda arriba sin saltos raros; arrastrar la lista cierra el teclado; con el
  teclado abierto, tocar una tarjeta abre la agencia al primer toque; la barra de pestañas con el teclado hace lo mismo
  que antes; TalkBack: el campo se anuncia «Buscar agencias», el contador se anuncia al cambiar y «Sin resultados» se lee
  como encabezado; claro y oscuro. Sin verificar: todo lo de arriba en el dispositivo, iOS (sigue el plan B de T10: sin
  transform, pero con el plan de la tarjeta de una) y web.
  **A/B del orquestador** (2026-11-28, emulador Android, el mismo dev build con JS de producción: Metro `--no-dev
  --minify` en 8085; «Cabalgata cafetera y tubing», una apertura de calentamiento y 3 grabadas por rama,
  `screenrecord` a 30 fps). Parpadeo: ARREGLADO (en `main`, 2–3 destellos de un cuadro por apertura, al tocar y a
  ~2,4 s; en esta rama, ninguno; sin esqueleto). Velocidad: EMPEORÓ. `main`: toque → empieza a crecer 0,33 / 0,33 /
  0,27 s, toque → quieta 0,97 / 1,10 / 1,00 s. Esta rama (hasta f4dbe8b): 0,77 / 0,77 / 0,77 s y 1,20 / 1,20 / 1,20
  s. Una apertura: presión 1,43–1,57 s, un cambio leve de pantalla entera a 1,93 s (la ficha montándose con opacidad 0
  y la barra de estado), crece desde 2,20 s y quieta a 2,60 s: crecía corto, pero arrancaba ~0,45 s tarde.
  **Causas** (confirmadas en el código): (1) el primer commit de la ficha pintaba el plan ENTERO (4badbfc): todas las
  fotos de la galería (una vista de expo-image y un pedido de Glide cada una), la hoja completa (agencia, secciones,
  itinerario, reseñas con sus esqueletos animados), la barra de reserva, «Elige la fecha», el aviso y la barra de
  arriba, en el mismo commit que tenía que aparecer; antes era un esqueleto liviano: el montaje se veía ~0,2 s más
  tarde que en `main`. (2) La espera a la foto (6418501) era un `setTimeout` de 120 ms de JS agendado en un efecto
  pasivo DESPUÉS de ese commit, y el `onDisplay` también llega por JS: con el hilo de JS ocupado (ese render y los
  re-renders de después: foco, alto de la barra, reduce motion) vencía tarde (~270 ms entre el montaje y el
  arranque). Además la barra de estado pasaba a clara en el montaje, con la ficha todavía invisible sobre la lista (el
  «cambio leve» de 1,93 s). En la presión no corre nada caro: `openPlan` mide con `measureInWindow` (síncrono en
  Fabric), guarda dos referencias y hace `push`.
  **Arreglo** (commit a922699): (1) **primer render liviano**: abierta desde una tarjeta, la ficha monta solo la foto
  de arriba (la PRIMERA de la galería, `PlanGallery firstPhotoOnly`) y la cabecera de la hoja (`PlanFacts`: chips,
  título, puntaje), que es lo único que se ve en los primeros cuadros (hoja, barra y vidrio entran a los 120 / 170 /
  190 ms). El resto (las otras fotos y los puntos, la agencia y las secciones, la barra de reserva, «Elige la fecha»,
  el aviso, la barra de arriba, comparar y la barra de estado clara) se monta un cuadro DESPUÉS de que la foto empieza a
  crecer (`useContainerTransform().detailed`, vía `afterNextFrame` = `requestAnimationFrame`), sin remontar la foto ni la
  cabecera (mismos elementos: probado). La hoja, la barra y el vidrio arrancan sus demoras desde que la foto empezó a
  crecer pero recién con el resto montado: si ese render se demora entran tarde, nunca vacías. Sin tarjeta, iOS o con
  reduce motion, la ficha entera desde el primer render, como antes. (2) **el tope en el hilo de UI**: en el commit del
  montaje (`useLayoutEffect`), el recorte, la foto y el velo quedan agendados con `withDelay(PlanOpen.photoWait)`: si
  el hilo de JS está ocupado, crece igual a los 120 ms. Si el `onDisplay` llega antes, se arranca en el acto (todavía
  no había empezado nada); si llega después, se ignora (ya creció). Atrás mientras espera cancela el arranque agendado
  (el recorte queda invisible) y el resto de la ficha. Descartado: arrancar con una `ImageRef` ya decodificada de la
  tarjeta (`Image.loadAsync` al apoyar el dedo): en Android una `ImageRef` también pasa por Glide (`DecodedModelLoader`)
  y se pone en la vista con `postAtFrontOfQueue`, así que tampoco garantiza el primer cuadro, y decodificaba una foto
  entera por cada toque que termina en scroll. Riesgo a mirar: el montaje del resto cae durante los primeros cuadros
  del crecimiento (antes caía después): si en el teléfono se ve un tirón, pasarlo al final de la foto (300 ms) cuesta
  ~0,2 s de «quieta».
  **Pruebas** (primero en rojo, 4 fallaban): `container-transform.test.tsx` (+5): el primer render trae una sola foto,
  el título y nada de barra, «La experiencia», itinerario, puntos ni barra de estado; al `onDisplay` la ficha se ve y
  crece con la hoja todavía liviana y el resto queda pedido para el cuadro siguiente (retenido con un doble de
  `afterNextFrame`), y al soltarlo llega sin remontar la foto; con ese cuadro retenido la foto crece entera y hoja,
  barra y vidrio siguen en 0 hasta que el resto se monta; al montar ya hay tres `withDelay(120)` (recorte, foto y
  velo: el tope vive en la animación, no en un temporizador de JS); sin tarjeta, la ficha entera de una. Las del plan
  de la tarjeta (L28) ahora esperan ese cuadro para leer la barra, las reseñas y el aviso. Gotchas: (1) en Jest
  `requestAnimationFrame` es `setTimeout(0)` (`react-native-worklets`, `mockedRequestAnimationFrame`), igual que lo
  que Reanimated agenda «en el hilo de UI»: no se pueden separar con el reloj; por eso el doble de `afterNextFrame`.
  (2) Las exportaciones de `react-native-reanimated` no se espían con `jest.spyOn` («Cannot redefine property»): el
  archivo lo mockea con `{ __esModule: true, ...actual, withDelay: jest.fn(actual.withDelay) }`. (3) Un estilo animado
  leído justo después de un `set` en el mismo tick puede ser el viejo: avanzar el reloj antes de leerlo.
  Verificación: `npx tsc --noEmit` limpio y `npx jest` 2 corridas seguidas sin el aviso del worker (176 suites + 1
  omitida, 2486 pasan y 6 omitidas; +5). Sin emulador, adb ni Metro.
  **Para volver a medir** (la misma A/B: dev build, Metro `--no-dev --minify` en 8085, «Cabalgata cafetera y tubing»,
  una de calentamiento y 3 grabadas por rama a 30 fps, `main` contra a922699): (1) toque → empieza a crecer: igual o
  menos que `main` (~0,3 s); ahí entra la espera a la foto, que con el hilo de JS libre debería ser 1 a 3 cuadros y
  nunca más de 4 (tope de 120 ms en el hilo de UI). (2) toque → quieta: claramente menos que `main` (~1,0 s); lo
  esperado, arranque + ~0,43 s (barra quieta), o sea ~0,7–0,8 s. (3) Cero destellos: al tocar (la foto de la tarjeta
  nunca gris ni del fondo) y ~0,4 s después (llega el detalle fresco); tampoco cuando, un cuadro después de arrancar,
  se monta el resto (la foto de arriba sigue igual, la hoja aparece ya con su contenido). (4) Ningún cambio de pantalla
  entera antes de que la foto crezca (la barra de estado pasa a clara recién al crecer). (5) Mirar si hay un tirón en
  los primeros cuadros del crecimiento (el montaje del resto). (6) La vuelta con el back de Android y «Volver» (~9
  cuadros) y reduce motion (fundido de 150 ms) como antes. El buscador de «Agencias» no cambió.
  **Segunda A/B del orquestador** (a922699, igual que la primera; tiempos desde el toque): `main` crece a 0,33 s,
  foto a pantalla completa a 0,76, completa y quieta a 0,96 (el cambio esqueleto → contenido, con el destello
  blanco), 2–3 destellos. a922699: crece a 0,43 / 0,40 / ~0,45 s, foto completa a 0,73 / 0,66 / ~0,7, completa y
  quieta a 1,13 / 1,07 / 1,20, cero destellos, sin tirón al crecer. Cuadro a cuadro (t:diferencia): presión 1,37–1,50,
  montaje 1,73–1,77, crece 1,80–2,10 (0,30 s), y hoja y barra entran recién de 2,23 a 2,50: ~0,43 s DESPUÉS de empezar
  a crecer, no a los 120 / 170 / 190 ms. **Causa**: con a922699 hoja, barra y vidrio esperaban al commit diferido, que
  montaba TODO lo demás (en el dispositivo, ~0,3 s), y el refresco del detalle (red ~0,4 s) caía en ese mismo tramo y
  re-pintaba la hoja entera aunque el plan fuera igual. La espera a la foto NO llegó al tope: crece 30–70 ms después
  del montaje (1,77 → 1,80), o sea por el `onDisplay` (1–2 cuadros de decodificado); bajar el tope a 60–80 ms no
  cambiaría ese caso y abriría la puerta al destello cuando el decodificado tarda. Tampoco se arrancó a crecer con la
  foto transparente encima de la de la tarjeta: con la curva enfática, en el primer cuadro el recorte ya va por ~⅓ y
  por la foto transparente se vería la lista, no la tarjeta (la vista de la tarjeta no crece con el recorte).
  **Medido en Jest con el `Profiler` de React** (suma de `actualDuration` por commit, 30 aperturas tras 3 de
  calentamiento, plan con 5 fotos, agencia, 6 «Incluye», 8 pasos, política, 4 reseñas y 8 salidas; Node con JIT y
  SIN React Compiler, que en Jest no corre (`babel-preset-expo` lo prende solo si el `caller` trae
  `supportsReactCompiler`): sirven para comparar, no son tiempos del teléfono). Antes (a922699): 1er commit 9 ms
  (mediana), el diferido 15–21, el del detalle fresco 22–25; el esqueleto sin tarjeta (lo de `main`) 5. Partes sueltas
  al montar: reseñas ×4 6–7, itinerario de 8 pasos 2,7–4, galería de 5 fotos 2,9–4 (1 foto 1–1,7), «Incluye» 1,5–2,
  barra de reserva ~2, cabecera 1,2–2, agencia ~1, «Elige la fecha» oculta ~1, aviso ~0. Después (2f559f2): 1er commit
  5,6 ms (media; mediana 6, contra 4,7 del esqueleto), primer viewport 10,4, lo de abajo 18 (con la apertura quieta)
  y el detalle fresco 22 en Jest (sin el compilador, cualquier cambio de estado re-pinta todo el árbol; con el
  compilador y el plan igual, solo cambian las reseñas).
  **Arreglo**: (1) 4c7f25c: si el plan fresco es igual al que se ve (`JSON` de `Plan`: lo normal, la misma fila de
  hace segundos), se queda el MISMO objeto y solo llegan las reseñas: no se re-pinta la hoja durante la apertura. (2)
  2f559f2: **tres etapas** (`PlanStage` de `useContainerTransform`): `photo` (el primer render: solo la foto de arriba;
  la cabecera también salió de ahí), `firstScreen` (un cuadro después de que la foto empieza a crecer: cabecera,
  agencia, «La experiencia», «Incluye», la barra de reserva, comparar, los puntos, el aviso y la barra de estado clara)
  y `full` (con la apertura quieta, `OPEN_SETTLES` = 430 ms desde que empezó a crecer, sacado de los tokens:
  itinerario, punto de encuentro, política, reseñas, las otras fotos, la barra de arriba y «Elige la fecha»). Hoja,
  barra y vidrio arrancan en el efecto de LAYOUT del commit del primer viewport (antes, en un efecto pasivo del commit
  de todo). Scrollear la ficha o deslizar la galería antes de `full` lo monta en el acto (`onScrollBeginDrag` →
  `showFull`), y «Cambiar» monta «Elige la fecha» ya abierta. Nada se remonta entre etapas (cada parte tiene su lugar
  en el árbol: probado con la foto y la cabecera). Sin tarjeta, iOS y reduce motion: `full` desde el primer render.
  **Pruebas** (primero en rojo, 5 + 1 fallaban): `container-transform.test.tsx`, el bloque de etapas rehecho (9): el
  primer render es solo la foto (ni cabecera, ni barra, ni agencia, ni puntos, ni barra de estado); al `onDisplay`
  crece con la hoja vacía y, al soltar el cuadro retenido, llega SOLO el primer viewport, con la misma foto; hoja y
  barra entran a sus demoras (a los 134 ms la hoja ya, la barra no; a los 184 la barra) sin que lo de abajo esté; lo
  de abajo y las otras fotos a los ~430 ms sin remontar foto ni cabecera; con el primer viewport retenido, hoja, barra
  y vidrio esperan aunque la foto termine; scrollear monta lo de abajo; «Cambiar» abre la hoja igual; el tope en el
  hilo de UI y sin tarjeta todo de una. `plan-detail-view-model.test.ts` (+1): plan fresco igual → el mismo objeto.
  Gotcha: el `Profiler` en Jest mide con resolución de 1 ms (sumar muchas corridas) y con `jest.useFakeTimers` hay
  que dejar `performance` sin falsear (`doNotFake: ['performance']`); el script quedó fuera del repo (scratchpad).
  Verificación: `npx tsc --noEmit` limpio y `npx jest` 2 corridas seguidas sin el aviso del worker (176 suites + 1
  omitida, 2491 pasan y 6 omitidas). Sin emulador, adb ni Metro.
  **Para volver a medir** (la misma A/B, `main` contra 2f559f2): (1) toque → crece: lo esperable es el montaje como el
  de `main` (el primer commit ya cuesta casi lo mismo que su esqueleto) más los 1–2 cuadros del `onDisplay`, o sea
  ~0,35–0,40 s: el objetivo de ≤ 0,35 queda justo y esos 1–2 cuadros son exactamente lo que evita el destello (sin
  ellos `main` crece antes, pero con el cuadro vacío); si aparecen esperas de 4 cuadros, es el tope y conviene
  mirarlo. (2) Hoja, barra y vidrio: ~0,12 / 0,17 / 0,19 s después de empezar a crecer (si el commit del primer
  viewport tarda más, la hoja se corre lo que tarde, la barra seguramente no). (3) Completa y quieta: ~0,43–0,45 s
  después de empezar a crecer, ~0,8–0,85 s desde el toque (`main` 0,96). (4) Cero destellos, también cuando entra el
  primer viewport y cuando, ya quieta, se monta lo de abajo (fuera de la vista: no debería verse nada; mirar los
  puntos y la barra de abajo). (5) Scrollear enseguida después de abrir: el itinerario y lo demás están al llegar; y
  deslizar la galería enseguida (la primera vez puede no moverse si las otras fotos todavía no estaban: el arrastre
  las monta). (6) «Cambiar» enseguida después de abrir abre «Elige la fecha». (7) La vuelta (back de Android y
  «Volver») y reduce motion, como antes. Riesgo que queda: si el plan fresco SÍ cambió (otros cupos), su commit
  re-pinta la hoja cuando llegue la red, aunque sea durante los fundidos.
  Verificación del orquestador de las tres vueltas (2026-11-28; emulador Pixel 9 Pro XL, dev build, JS de producción
  con Metro `--no-dev --minify` en 8085 contra el Supabase LOCAL, «Cabalgata cafetera y tubing», una apertura de
  calentamiento y 3 grabadas a 30 fps; tiempos desde el toque): `main` arranca la foto en 0,27–0,33 s y queda completa
  en 0,96–1,10 s con 2–3 destellos por apertura (la foto de la tarjeta vacía al tocar y la del encabezado en blanco al
  llegar los datos); ec52159…f4dbe8b: 0,77 s y 1,20 s, sin destellos; a922699: 0,40–0,45 s y 1,07–1,20 s; 2f559f2:
  0,44–0,53 s y 0,90–1,17 s, sin destellos ni esqueleto. Es decir: parpadeos resueltos, la expansión pasó de 0,43 a
  0,30 s y el total quedó a la par de `main`, pero la foto arranca ~0,15 s después (montar la pantalla más 1–2 cuadros
  hasta que la foto está dibujada, que es lo que evita el destello). En el emulador con el dev build; falta medirlo en
  un build de release en un teléfono. Buscador de Agencias verificado en el emulador: «guatape» y «MEDELLIN» (sin
  tildes, mayúsculas, nombre o ciudad), «N de 11 verificadas», orden por Nombre con el filtro, estado vacío con
  «Limpiar búsqueda» que vuelve a las 11. `npx tsc --noEmit` limpio y `npx jest` 2 corridas sin el aviso (176 suites
  + 1, 2491 pasan).
