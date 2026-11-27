import { Easing } from 'react-native';
import { Easing as ReanimatedEasing, ReduceMotion, type WithTimingConfig } from 'react-native-reanimated';

/**
 * Lenguaje de movimiento (§3.9 y `diverso_core/lib/ui/page_transitions.dart`).
 *
 * Las curvas de Flutter son cubic-bezier: `puntos` sirve para `Easing.bezier` de Reanimated o
 * `cubic-bezier()` en CSS; `fn` ya es la función de RN Animated.
 */

export interface Curve {
  points: readonly [number, number, number, number];
  fn: (t: number) => number;
}

function cubic(x1: number, y1: number, x2: number, y2: number): Curve {
  return { points: [x1, y1, x2, y2], fn: Easing.bezier(x1, y1, x2, y2) };
}

/** `Curves.elasticOut` (ElasticOutCurve con período 0.4). */
function elasticOut(t: number): number {
  const period = 0.4;
  const s = period / 4;
  return Math.pow(2, -10 * t) * Math.sin(((t - s) * (Math.PI * 2)) / period) + 1;
}

export const Curves = {
  easeIn: cubic(0.42, 0.0, 1.0, 1.0),
  easeOut: cubic(0.0, 0.0, 0.58, 1.0),
  easeInOut: cubic(0.42, 0.0, 0.58, 1.0),
  easeInCubic: cubic(0.55, 0.055, 0.675, 0.19),
  easeOutCubic: cubic(0.215, 0.61, 0.355, 1.0),
  easeOutBack: cubic(0.175, 0.885, 0.32, 1.275),
  /** Curva de las transiciones de Material (p.ej. la etiqueta flotante del campo de texto). */
  fastOutSlowIn: cubic(0.4, 0.0, 0.2, 1.0),
  elasticOut,
} as const;

/** `Interval(inicio, fin, curve:)` de Flutter. */
export function interval(start: number, end: number, curve: (t: number) => number = (t) => t) {
  return (t: number) => {
    if (t <= start) return curve(0);
    if (t >= end) return curve(1);
    return curve((t - start) / (end - start));
  };
}

/** Duraciones en milisegundos (§3.9). */
export const Durations = {
  /** Pulso del skeleton (repeat reverse, opacidad .45 → 1, easeInOut). */
  skeleton: 1100,
  /** `CategoryChip` (color/borde, easeOut). */
  categoryChip: 180,
  /** Chips de fecha de `BookingBar` (easeOut). */
  dateChip: 160,
  /** Bandeja de comparar: entra easeOutCubic, sale easeInCubic (Size desde arriba + Fade). */
  compareTray: 220,
  /** Etiqueta de estrellas de la reseña (AnimatedSwitcher, fade). */
  starsLabel: 150,
  /** Galería de la ficha: escala 1.06 → 1, easeOutCubic. */
  gallery: 900,
  /** Check de confirmación: escala 0 → 1, elasticOut. */
  confirmationCheck: 380,
  /** `Appear`: escalonado 0.14 por paso, ventana 0.42, easeOutCubic, opacidad + translateY 14→0. */
  appear: 640,
  /** Etiqueta flotante del InputDecorator (`_kTransitionDuration`). */
  textField: 167,
} as const;

/** Estado visual de una página en un instante de la transición. */
export interface TransitionFrame {
  opacity: number;
  /** Desplazamiento horizontal como fracción del ancho (Offset de SlideTransition). */
  translateXFraction: number;
  scale: number;
}

export interface PageTransition {
  duration: number;
  reverseDuration: number;
  /** Página que entra, según el progreso de su animación (0 → 1). */
  enter: (progress: number) => TransitionFrame;
  /** Página cubierta, según el progreso de la animación secundaria (0 → 1). */
  exit: (progress: number) => TransitionFrame;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Port de `DiversoPageTransitions`. Las funciones son puras: sirven para un
 * `cardStyleInterpolator`, para Reanimated (`interpolate`) o para animaciones propias.
 * (La vuelta usa las curvas inversas — `reverseCurve` — al recorrer el progreso de 1 a 0.)
 */
export const PageTransitions: Record<'sharedAxisX' | 'fadeThrough' | 'zoomIn', PageTransition> = {
  /** Navegación adelante/atrás (catálogo → plan → checkout). */
  sharedAxisX: {
    duration: 380,
    reverseDuration: 300,
    enter: (p) => {
      const t = Curves.easeOutCubic.fn(p);
      return { opacity: t, translateXFraction: lerp(0.08, 0, t), scale: 1 };
    },
    exit: (p) => {
      const t = Curves.easeOutCubic.fn(p);
      return { opacity: 1 - t, translateXFraction: lerp(0, -0.05, t), scale: 1 };
    },
  },
  /** Pestañas del shell y cambios de estado. */
  fadeThrough: {
    duration: 320,
    reverseDuration: 320,
    enter: (p) => {
      const t = interval(0.35, 1.0, Curves.easeOut.fn)(p);
      return { opacity: t, translateXFraction: 0, scale: lerp(0.94, 1, t) };
    },
    exit: (p) => {
      const t = interval(0.0, 0.4, Curves.easeIn.fn)(p);
      return { opacity: 1 - t, translateXFraction: 0, scale: 1 };
    },
  },
  /** Celebración (reserva confirmada, `/reserva/:bookingId`). */
  zoomIn: {
    duration: 440,
    reverseDuration: 440,
    enter: (p) => ({
      opacity: Curves.easeOutCubic.fn(p),
      translateXFraction: 0,
      scale: lerp(0.9, 1, Curves.easeOutBack.fn(p)),
    }),
    exit: (p) => ({
      opacity: 1 - Curves.easeInCubic.fn(p),
      translateXFraction: 0,
      scale: 1,
    }),
  },
};

/**
 * Opciones para `<Stack.Screen options={...}>` de Expo Router (native-stack). El stack nativo no
 * admite curvas ni escalas propias: es la aproximación más cercana (`animationDuration` solo
 * aplica en iOS). Para el movimiento exacto, usar `PageTransitions` con Reanimated.
 */
export const screenOptions = {
  sharedAxisX: { animation: 'slide_from_right', animationDuration: 380 },
  fadeThrough: { animation: 'fade', animationDuration: 320 },
  zoomIn: { animation: 'fade', animationDuration: 440 },
} as const;

// ---------------------------------------------------------------------------------------------
// Movimiento Niebla (S2 del plan del rediseño). Lo de arriba es la capa de la app anterior (T20).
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
  /** «Listo»: el abanico se apaga mientras sube (`opacity 500ms`, sin curva: `ease`). */
  fanFade: { duration: 500, easing: 'ease' },
  /** «Listo»: el formulario del login baja… */
  loginFormOut: { duration: 420, easing: 'emphasized' },
  /** …y se apaga (`opacity 320ms`, `ease`). */
  loginFormFade: { duration: 320, easing: 'ease' },
  /** Tarjeta → ficha (D-a). */
  containerTransform: { duration: 480, easing: 'emphasized' },
  /** Velo de las hojas. */
  scrim: { duration: 240, easing: 'emphasized' },
  /** La lista de abajo se apaga cuando se abre la ficha. */
  dim: { duration: 420, easing: 'emphasized' },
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
  /** Una estrella de la reseña se enciende o se apaga (`color 160ms`). */
  starColor: { duration: 160, easing: 'ease' },
  /** La etiqueta de la calificación («¡Excelente!») entra de abajo (`frLabA 220ms ease-out`). */
  ratingLabel: { duration: 220, easing: 'easeOut' },
  /** El estado de la reserva cambia de color al cancelarla (`.frd-pill`: `background-color 300ms, color 300ms`). */
  statusColor: { duration: 300, easing: 'ease' },
} as const satisfies Record<string, TimingToken>;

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
