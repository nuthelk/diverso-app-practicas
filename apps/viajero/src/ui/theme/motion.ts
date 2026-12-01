import { Easing } from 'react-native';
import { Easing as ReanimatedEasing, ReduceMotion, type WithTimingConfig } from 'react-native-reanimated';

/**
 * Lenguaje de movimiento. Arriba, lo que queda de la app anterior (§3.9): la curva del pulso del
 * esqueleto (RN Animated) y las opciones de transición del stack nativo. Abajo, el de Niebla (S2).
 * T20 borró las transiciones de página puras (`PageTransitions`), `interval` y las curvas y
 * duraciones que ya nadie usaba.
 */

/** Una curva cubic-bezier: `points` para `Easing.bezier` de Reanimated o CSS; `fn` para RN Animated. */
export interface Curve {
  points: readonly [number, number, number, number];
  fn: (t: number) => number;
}

function cubic(x1: number, y1: number, x2: number, y2: number): Curve {
  return { points: [x1, y1, x2, y2], fn: Easing.bezier(x1, y1, x2, y2) };
}

export const Curves = {
  /** El pulso del esqueleto. */
  easeInOut: cubic(0.42, 0.0, 0.58, 1.0),
} as const;

/** Duraciones en milisegundos (§3.9). */
export const Durations = {
  /** Pulso del skeleton (repeat reverse, opacidad .45 → 1, easeInOut). */
  skeleton: 1100,
} as const;

/**
 * Opciones para `<Stack.Screen options={...}>` de Expo Router (native-stack). El stack nativo no
 * admite curvas ni escalas propias: es la aproximación más cercana (`animationDuration` solo
 * aplica en iOS).
 */
export const screenOptions = {
  sharedAxisX: { animation: 'slide_from_right', animationDuration: 380 },
  fadeThrough: { animation: 'fade', animationDuration: 320 },
  zoomIn: { animation: 'fade', animationDuration: 440 },
} as const;

// ---------------------------------------------------------------------------------------------
// Movimiento Niebla (S2 del plan del rediseño).
// ---------------------------------------------------------------------------------------------

/** Puntos de un `cubic-bezier()` de CSS: x en [0, 1]; y puede pasarse de 1 (rebase de un «resorte»). */
export type BezierPoints = readonly [number, number, number, number];

/** Curvas de los `<style>` de los mockups (`odd/diseno/niebla/`). */
export const Easings = {
  /** La enfática de todo lo que entra, sale o se reacomoda. */
  emphasized: [0.2, 0, 0, 1],
  /** Thumb del segmentado. */
  segmented: [0.3, 1.25, 0.5, 1],
  /** Hojas inferiores, menú desplegable y pop del avatar. */
  sheet: [0.3, 1.2, 0.5, 1],
  /** Hoja «Elige la fecha». */
  dateSheet: [0.3, 1.12, 0.5, 1],
  /** Pop del check de confirmación y de las estrellas. */
  pop: [0.3, 1.6, 0.5, 1],
  /** Abanico de fotos del login. */
  fan: [0.3, 1.3, 0.5, 1],
  /** El abanico que sube y se desvanece al entrar. */
  fanLift: [0.5, 0, 0.2, 1],
  /** `ease` de CSS: transiciones del mockup sin curva propia (presión del CTA, colores, foco). */
  ease: [0.25, 0.1, 0.25, 1],
  /** `ease-out` de CSS: el destello menta de la fecha elegida. */
  easeOut: [0, 0, 0.58, 1],
  /** `ease-in-out` de CSS: el pulso del paso activo del pago (`fpgPulse`). */
  easeInOut: [0.42, 0, 0.58, 1],
  /** `linear` de CSS: el arco del pago gira a velocidad constante (`fpgSpin`). */
  linear: [0, 0, 1, 1],
} as const satisfies Record<string, BezierPoints>;

export type EasingName = keyof typeof Easings;

/** Una animación de tiempo: `withTiming(valor, timingConfig(token, reduceMotion))`. */
export interface TimingToken {
  duration: number;
  easing: EasingName;
}

export const Timings = {
  segmented: { duration: 420, easing: 'segmented' },
  sheet: { duration: 520, easing: 'sheet' },
  dateSheet: { duration: 460, easing: 'dateSheet' },
  checkPop: { duration: 620, easing: 'pop' },
  starPop: { duration: 260, easing: 'pop' },
  menu: { duration: 260, easing: 'sheet' },
  avatarPop: { duration: 420, easing: 'sheet' },
  /** Cada foto del abanico entra a su ángulo. */
  fanEnter: { duration: 900, easing: 'fan' },
  /** «Cargando»: las fotos se separan. */
  fanSpread: { duration: 420, easing: 'fan' },
  /** «Listo»: el abanico sube y se desvanece. */
  fanGather: { duration: 700, easing: 'fanLift' },
  /** La foto del centro del abanico entra subiendo y creciendo (`flFanC`). */
  fanCenter: { duration: 700, easing: 'emphasized' },
  /** «Listo»: el formulario del login baja… */
  loginFormOut: { duration: 420, easing: 'emphasized' },
  /** …y se apaga (`opacity 320ms`, `ease`). */
  loginFormFade: { duration: 320, easing: 'ease' },
  /**
   * Tarjeta → ficha (D-a) y su vuelta: la foto crece hasta la ficha. 480 ms hasta L28; ahora 300
   * (−37,5 %): en el emulador la apertura entera tardaba ~1,3 s desde el toque.
   */
  containerTransform: { duration: 300, easing: 'emphasized' },
  /** Velo de las hojas. */
  scrim: { duration: 240, easing: 'emphasized' },
  /** La lista de abajo se apaga cuando se abre la ficha (420 hasta L28). */
  dim: { duration: 260, easing: 'emphasized' },
  /**
   * La hoja y la barra de la ficha suben 24 px y aparecen detrás de la foto (`PlanOpen`), y la ficha
   * entera entra así cuando no viene de una tarjeta (`transform 420ms var(--e)` hasta L28).
   */
  planRise: { duration: 260, easing: 'emphasized' },
  /** …y al volver se van antes que la foto; sin tarjeta, la ficha entera sale así (240 hasta L28). */
  planRiseOut: { duration: 150, easing: 'emphasized' },
  /** Los botones de vidrio de la ficha aparecen (`opacity 240ms`, sin curva = `ease`, hasta L28)… */
  planGlassIn: { duration: 150, easing: 'ease' },
  /** …y se van al volver (120 hasta L28). */
  planGlassOut: { duration: 75, easing: 'ease' },
  /** Fondo y color de un chip al elegirlo. */
  chip: { duration: 220, easing: 'emphasized' },
  pressCard: { duration: 160, easing: 'emphasized' },
  pressCta: { duration: 140, easing: 'ease' },
  /** Chips de categoría (`transform 120ms`, sin curva: `ease`). */
  pressChip: { duration: 120, easing: 'ease' },
  /** Color del texto de un segmento. */
  color: { duration: 200, easing: 'ease' },
  /** Borde y halo de un campo enfocado. */
  fieldFocus: { duration: 160, easing: 'ease' },
  /** Con reduce motion lo que se movía solo se funde (D-a: 150 ms). */
  reducedFade: { duration: 150, easing: 'ease' },
  /** La fecha elegida destella en menta al cambiar (`background-color 600ms ease-out`, en cada sentido). */
  dateFlash: { duration: 600, easing: 'easeOut' },
  /** Anillo que se expande y se apaga detrás del check de la confirmación (`fcRing`). */
  checkRing: { duration: 900, easing: 'emphasized' },
  /** El «tick» del check que se dibuja (`fcTick`). */
  checkTick: { duration: 360, easing: 'emphasized' },
  /** Una vuelta del arco de «Confirmando tu pago» (`fpgSpin`, en bucle). */
  paymentSpin: { duration: 1100, easing: 'linear' },
  /** Medio pulso del paso activo del pago: .35 → 1 (`fpgPulse` de 1600 ms, en bucle de ida y vuelta). */
  paymentPulse: { duration: 800, easing: 'easeInOut' },
  /** El aviso sube y aparece (el 8 % de los 3,8 s de `frdSnack`). */
  snackbarIn: { duration: 300, easing: 'emphasized' },
  /** …y al irse baja un poco y se apaga (el último 12 %). */
  snackbarOut: { duration: 460, easing: 'emphasized' },
  /** Un aviso dentro de una tarjeta se va: se recoge y se apaga mientras lo de abajo sube. */
  noticeCollapse: { duration: 320, easing: 'emphasized' },
  /** Una estrella de la reseña se enciende o se apaga (`color 160ms`). */
  starColor: { duration: 160, easing: 'ease' },
  /** La etiqueta de la calificación («¡Excelente!») entra de abajo (`frLabA 220ms ease-out`). */
  ratingLabel: { duration: 220, easing: 'easeOut' },
  /** El estado de la reserva cambia de color al cancelarla (`.frd-pill`: `background-color 300ms, color 300ms`). */
  statusColor: { duration: 300, easing: 'ease' },
} as const satisfies Record<string, TimingToken>;

/**
 * Demoras (ms) de lo que entra después de la foto al abrir la ficha desde una tarjeta
 * (`FinalExplorar`, `.fx-detail.is-open .fp-*`): la hoja, la barra de reserva y los botones de vidrio.
 * Hasta L28, 200 / 280 / 300; ahora ~38 % menos, como la foto: toda la apertura queda quieta a los
 * 430 ms (antes, a los 700).
 *
 * `photoWait`: lo más que la ficha espera, invisible sobre la tarjeta, a que expo-image dibuje su
 * foto (`onDisplay`) antes de crecer. Una vista de imagen nueva se decodifica de disco (la caché por
 * defecto, `disk`, no usa la de memoria) y sin esta espera la ficha tapaba la foto de la tarjeta con
 * un cuadro vacío. Si la foto tarda (o falla) más que esto, crece igual.
 */
export const PlanOpen = { sheetDelay: 120, barDelay: 170, glassDelay: 190, photoWait: 120 } as const;

/** Una entrada (opacidad 0 → 1 y desplazamiento → 0, curva enfática). */
export interface EntranceToken {
  duration: number;
  /** Desplazamiento inicial en px (hacia abajo; `sideways`, horizontal según el sentido). */
  distance: number;
}

export const Entrances = {
  explore: { duration: 640, distance: 18 },
  /** Listas de planes (T8). */
  list: { duration: 420, distance: 12 },
  agencies: { duration: 480, distance: 14 },
  /** «Completa tus datos». */
  form: { duration: 560, distance: 14 },
  confirmation: { duration: 620, distance: 16 },
  login: { duration: 760, distance: 16 },
  /** Lista de «Mis reservas» al cambiar de pestaña: entra desde la derecha o la izquierda. */
  sideways: { duration: 420, distance: 18 },
} as const satisfies Record<string, EntranceToken>;

/** Escalonado de las entradas: 60 ms por ítem (50 en listas densas), máximo 5 pasos. */
export const Stagger = { step: 60, tightStep: 50, maxSteps: 5 } as const;

/** Demora de entrada del ítem `index`; 0 con reduce motion (sin demoras). */
export function staggerDelay(index: number, reduceMotion: boolean, step: number = Stagger.step): number {
  if (reduceMotion) return 0;
  return Math.min(Math.max(0, index), Stagger.maxSteps) * step;
}

/** Escala al presionar, por tipo de control. */
export const PressScale = { rail: 0.97, list: 0.985, chip: 0.96, cta: 0.98 } as const;

export type PressKind = keyof typeof PressScale;

/** Escala al presionar; 1 con reduce motion (las transformaciones no se animan). */
export function pressScaleFor(kind: PressKind, reduceMotion: boolean): number {
  return reduceMotion ? 1 : PressScale[kind];
}

/** Duración y curva de la presión de cada tipo: CTA 140 `ease`, chip 120 `ease`, tarjetas 160 enfática. */
export function pressTimingFor(kind: PressKind): TimingToken {
  switch (kind) {
    case 'cta':
      return Timings.pressCta;
    case 'chip':
      return Timings.pressChip;
    case 'rail':
    case 'list':
      return Timings.pressCard;
  }
}

/** Cuánto queda visible un snackbar (3,2 s el de perfil, 3,8 s el de cancelar una reserva). */
export const SnackbarDurations = { short: 3200, long: 3800 } as const;

/** La curva como `Easing.bezier` de Reanimated (worklet), con los mismos puntos del CSS. */
export function easingFor(name: EasingName) {
  const [x1, y1, x2, y2] = Easings[name];
  return ReanimatedEasing.bezier(x1, y1, x2, y2);
}

/**
 * Configuración de `withTiming` para un token. Reduce motion lo decide `useReduceMotion()` (que sí
 * reacciona al cambio): con él la duración es 0, y a Reanimated se le dice `Never` para que no
 * aplique por su cuenta el valor que leyó al arrancar (D-h).
 */
export function timingConfig(token: TimingToken, reduceMotion: boolean): WithTimingConfig {
  return {
    duration: reduceMotion ? 0 : token.duration,
    easing: easingFor(token.easing),
    reduceMotion: ReduceMotion.Never,
  };
}
