import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { timingConfig, Timings, useReduceMotion, type TimingToken } from '@/ui/theme';

import { HERO_HEIGHT, SHEET_OVERLAP } from './components/PlanGallery';
import {
  containerTransformFrame,
  measureNow,
  planTransitionSupport,
  takeOrigin,
  visibleRect,
  type HeroBox,
  type MeasurableNode,
  type PlanPhotoRef,
  type Rect,
  type Size,
} from './plan-transition';

/**
 * Cómo entra y sale la ficha: crece desde la tarjeta (`transform`), fundido + subida de 24 px (la
 * entrada por defecto, `rise`) o solo fundido de 150 ms (reduce motion, `fade`).
 */
export type PlanMotion = 'transform' | 'rise' | 'fade';

/** Opacidad del velo sobre la lista al abrir (`.fx-list.is-dim{opacity:.35}` = 1 − .65). */
export const VEIL_OPACITY = 0.65;
/** Lo que sube la ficha en la entrada por defecto y lo que suben la hoja y la barra (`translateY(24px)`). */
export const RISE_DISTANCE = 24;

/** Entrada por defecto (y la de la hoja y la barra, `transform 420ms var(--e)`). */
const RISE_IN: TimingToken = { duration: 420, easing: 'emphasized' };
/** Salida sin transform y la de la hoja y la barra al volver (`transform 240ms var(--e)`). */
const RISE_OUT: TimingToken = { duration: 240, easing: 'emphasized' };
/** Los botones de vidrio (`opacity 240ms 300ms` al entrar, `120ms` al salir; sin curva = `ease`). */
const GLASS_IN: TimingToken = { duration: 240, easing: 'ease' };
const GLASS_OUT: TimingToken = { duration: 120, easing: 'ease' };
/** Demoras de lo que entra después de la foto (`FinalExplorar`, `.fx-detail.is-open .fp-*`). */
const SHEET_DELAY = 200;
const BAR_DELAY = 280;
const GLASS_DELAY = 300;

/** Cómo vuelve la ficha a la lista. */
export type PlanReturn = { kind: 'transform'; card: Rect; hero: HeroBox } | { kind: 'rise' };

/**
 * La vuelta (decisión 3 de T10): con la foto de la ficha en [hero] (medida al volver; top negativo si
 * se scrolleó) y la tarjeta en [card] (re-medida; null si se desmontó), en una ventana de [window].
 * Si la foto todavía se ve aunque sea en parte (la hoja, que la monta [SHEET_OVERLAP], no llegó a la
 * barra de arriba, que tapa hasta [coveredTop]) y la tarjeta sigue en la ventana, la foto vuelve a la
 * tarjeta desde su rectángulo real; si no, fundido.
 */
export function planReturn({ hero, card, coveredTop, window }: { hero: Rect | null; card: Rect | null; coveredTop: number; window: Size }): PlanReturn {
  if (hero === null || hero.y + hero.height - SHEET_OVERLAP <= coveredTop) return { kind: 'rise' };
  if (card === null || visibleRect(card, window) === null) return { kind: 'rise' };
  return { kind: 'transform', card, hero: { top: hero.y, height: hero.height } };
}

/** La copia de la foto mientras vuelve con la ficha scrolleada: en [top] (negativo), la foto [page] de la galería. */
export interface HeroStandIn {
  top: number;
  page: number;
}

interface TransformSpec {
  card: Rect;
  hero: HeroBox;
}

export interface ContainerTransformOptions {
  planId: string;
  /** `plan-hero` (nodo medible): dónde está la foto de la ficha al volver. */
  heroRef: PlanPhotoRef;
  /** El scroll de la ficha (si la foto no se puede medir, su top es −scroll). */
  scrollY: SharedValue<number>;
  /** El desplazamiento de la galería: qué foto se estaba viendo al volver. */
  galleryX: SharedValue<number>;
  /** Hasta dónde tapa la barra de arriba de la ficha cuando aparece. */
  coveredTop: number;
  /** El «atrás» de la ficha (navegar); `back()` lo llama cuando termina la vuelta. */
  onBack: () => void;
  /** Si hay a dónde volver en la pila (abierta en frío no hay: el back de Android saldría de la app). */
  canGoBack: () => boolean;
}

/**
 * *Container transform* de la ficha (D-a): toma el origen que dejó `openPlan` (una sola vez) y
 * anima la ficha entera dentro de un recorte, de la foto de la tarjeta a la ventana, con un velo que
 * apaga la lista de abajo (la ficha es un `transparentModal`) y la hoja, la barra y los botones
 * entrando después. Sin origen, la entrada por defecto; con reduce motion, fundido de 150 ms.
 *
 * La vuelta es SOLO del «atrás» del usuario sobre la ficha enfocada: el botón (la vista llama a
 * `back()`) y el back de Android (un `BackHandler` que la ficha escucha mientras tiene el foco). Corre
 * la animación inversa (`planReturn`) y recién entonces llama a [onBack], que navega. Nada más se
 * intercepta: `dismissAll`, `replace`, `reset` o un back con checkout encima pasan en el acto (antes,
 * con `usePreventRemove`, la vuelta frenaba el `dismissAll` de `goTo` y lo despachaba DESPUÉS del
 * `replace`: el pago terminaba en Explorar). Solo donde `planTransitionSupport` lo dice: en web e iOS
 * (plan B) atrás navega en el acto. Sin vuelta animada, el back de Android con historial es del
 * navegador; sin historial (enlace directo en frío) hace lo de «Volver» ([onBack], a Explorar) en vez
 * de dejar que Android cierre la app: «atrás» lleva al padre lógico.
 *
 * Devuelve los estilos animados para la vista (que arma el recorte y sus capas), la foto de la
 * tarjeta para pintarla mientras carga y la copia de la foto para la vuelta desde la ficha scrolleada.
 */
export function useContainerTransform({ planId, heroRef, scrollY, galleryX, coveredTop, onBack, canGoBack }: ContainerTransformOptions) {
  const support = planTransitionSupport();
  const reduceMotion = useReduceMotion();
  const windowSize = useWindowDimensions();
  const [layout, setLayout] = useState<Size | null>(null);
  const size: Size = layout ?? { width: windowSize.width, height: windowSize.height };

  // Una sola vez al montarse (`takeOrigin` lo consume). En iOS no hay transform: se descarta. Con
  // origen, la ruta ya se decidió `transparentModal` (`planPresentsWithTransform` lo miró sin consumirlo).
  const [origin] = useState(() => {
    const taken = takeOrigin(planId);
    return support.transform ? taken : null;
  });
  // La vuelta animada es de la ficha abierta desde una tarjeta: sin origen es una card que se va con su
  // fundido nativo (y el back de Android lo atiende el navegador).
  const animatedReturn = support.animatedReturn && origin !== null;
  // Reduce motion puede llegar un instante después de montar (la consulta a `AccessibilityInfo`):
  // la entrada se recalcula y el efecto la retoma desde donde va.
  const entry: PlanMotion = reduceMotion ? 'fade' : origin !== null ? 'transform' : 'rise';
  const [standIn, setStandIn] = useState<HeroStandIn | null>(null);
  /** Ya está volviendo: otro «atrás» no navega dos veces. */
  const leaving = useRef(false);

  const progress = useSharedValue(0);
  const motion = useSharedValue<PlanMotion>(entry);
  const spec = useSharedValue<TransformSpec | null>(origin === null ? null : { card: origin.rect, hero: { top: 0, height: HERO_HEIGHT } });
  const win = useSharedValue<Size>(size);
  const veil = useSharedValue(0);
  // Lo que entra después de la foto; sin transform ya está (entra la ficha entera).
  const sheet = useSharedValue(entry === 'transform' ? 0 : 1);
  const bar = useSharedValue(entry === 'transform' ? 0 : 1);
  const glass = useSharedValue(entry === 'transform' ? 0 : 1);

  useEffect(() => {
    win.set({ width: size.width, height: size.height });
  }, [size.width, size.height, win]);

  useEffect(() => {
    if (leaving.current) return;
    motion.set(entry);
    const main = entry === 'transform' ? Timings.containerTransform : entry === 'fade' ? Timings.reducedFade : RISE_IN;
    progress.set(withTiming(1, timingConfig(main, false)));
    veil.set(withTiming(1, timingConfig(entry === 'fade' ? Timings.reducedFade : Timings.dim, false)));
    if (entry === 'transform') {
      sheet.set(withDelay(SHEET_DELAY, withTiming(1, timingConfig(RISE_IN, false))));
      bar.set(withDelay(BAR_DELAY, withTiming(1, timingConfig(RISE_IN, false))));
      glass.set(withDelay(GLASS_DELAY, withTiming(1, timingConfig(GLASS_IN, false))));
    } else {
      sheet.set(1);
      bar.set(1);
      glass.set(1);
    }
  }, [entry, motion, progress, veil, sheet, bar, glass]);

  /**
   * «Atrás» del usuario sobre la ficha: la vuelta y, al terminar, [onBack]. Una segunda vez mientras
   * vuelve no hace nada (sale una sola vez). Sin vuelta animada (sin tarjeta, web, iOS), navega en el acto.
   */
  const back = () => {
    if (leaving.current) return;
    if (!animatedReturn) {
      onBack();
      return;
    }
    leaving.current = true;
    const exit = exitFor();
    if (exit.kind === 'transform') {
      if (exit.hero.top < 0) setStandIn({ top: exit.hero.top, page: Math.max(0, Math.round(galleryX.get() / Math.max(1, size.width))) });
      spec.set(exit);
      motion.set('transform');
      sheet.set(withTiming(0, timingConfig(RISE_OUT, false)));
      bar.set(withTiming(0, timingConfig(RISE_OUT, false)));
      glass.set(withTiming(0, timingConfig(GLASS_OUT, false)));
    } else {
      motion.set(exit.kind);
    }
    const main = exit.kind === 'transform' ? Timings.containerTransform : exit.kind === 'fade' ? Timings.reducedFade : RISE_OUT;
    veil.set(withTiming(0, timingConfig(exit.kind === 'transform' ? Timings.dim : main, false)));
    progress.set(
      withTiming(0, timingConfig(main, false), () => {
        scheduleOnRN(onBack);
      }),
    );
  };

  /**
   * El back de Android sobre la ficha enfocada; true si la ficha lo atiende. Con vuelta animada, la
   * vuelta (también mientras vuelve, para no salir dos veces). Sin ella, con historial es del navegador
   * (la card se va con su fundido nativo); sin historial (enlace directo en frío, la ficha es la única de
   * su pila) Android cerraría la app: hace lo de «Volver» y lleva a Explorar.
   */
  const hardwareBack = (): boolean => {
    if (animatedReturn) {
      back();
      return true;
    }
    if (canGoBack()) return false;
    onBack();
    return true;
  };

  // Se escucha SOLO con la ficha enfocada (con checkout encima lo atiende el navegador) y se suscribe
  // después que el del navegador, así `BackHandler` la llama primero.
  const latestHardwareBack = useRef(hardwareBack);
  useEffect(() => {
    latestHardwareBack.current = hardwareBack;
  });
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => latestHardwareBack.current());
      return () => subscription.remove();
    }, []),
  );

  /** Cómo volver ahora (reduce motion manda; sin origen, el espejo de la entrada por defecto). */
  function exitFor(): PlanReturn | { kind: 'fade' } {
    if (reduceMotion) return { kind: 'fade' };
    if (origin === null || entry !== 'transform') return { kind: 'rise' };
    const hero = measureNow(heroRef.current as MeasurableNode | null) ?? { x: 0, y: -scrollY.get(), width: size.width, height: HERO_HEIGHT };
    const current = origin.photo?.current ?? null;
    // Sigue montada: se vuelve a medir (la lista pudo moverse); si no responde, el rectángulo guardado.
    const card = current === null ? null : (measureNow(current as MeasurableNode) ?? origin.rect);
    return planReturn({ hero, card, coveredTop, window: size });
  }

  const veilStyle = useAnimatedStyle(() => ({ opacity: VEIL_OPACITY * veil.get() }));

  const clipStyle = useAnimatedStyle(() => {
    const w = win.get();
    const s = spec.get();
    if (motion.get() === 'transform' && s !== null) {
      const f = containerTransformFrame(s.card, w, s.hero, progress.get());
      return { left: f.x, top: f.y, width: f.width, height: f.height, borderRadius: f.borderRadius };
    }
    return { left: 0, top: 0, width: w.width, height: w.height, borderRadius: 0 };
  });

  const contentStyle = useAnimatedStyle(() => {
    const m = motion.get();
    const s = spec.get();
    const p = progress.get();
    if (m === 'transform' && s !== null) {
      const f = containerTransformFrame(s.card, win.get(), s.hero, p);
      return { opacity: 1, transform: [{ translateX: f.translateX }, { translateY: f.translateY }, { scale: f.scale }] };
    }
    return { opacity: p, transform: [{ translateX: 0 }, { translateY: m === 'rise' ? RISE_DISTANCE * (1 - p) : 0 }, { scale: 1 }] };
  });

  const sheetStyle = useAnimatedStyle(() => ({ opacity: sheet.get(), transform: [{ translateY: RISE_DISTANCE * (1 - sheet.get()) }] }));
  const barStyle = useAnimatedStyle(() => ({ opacity: bar.get(), transform: [{ translateY: RISE_DISTANCE * (1 - bar.get()) }] }));
  const glassStyle = useAnimatedStyle(() => ({ opacity: glass.get() }));

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0 && (width !== size.width || height !== size.height)) setLayout({ width, height });
  };

  return {
    /** «Atrás» del usuario (botón «Volver», «Ver otros planes»): la vuelta y después `onBack`. */
    back,
    /** El tamaño de la ficha (la ventana): el contenido mide esto dentro del recorte. */
    size,
    onLayout,
    /** La foto de la tarjeta: la ficha la pinta mientras carga el plan. */
    originPhoto: origin?.photoUri ?? null,
    standIn,
    veilStyle,
    clipStyle,
    contentStyle,
    sheetStyle,
    barStyle,
    glassStyle,
  };
}
