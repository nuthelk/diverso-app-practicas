import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BackHandler, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { PlanOpen, timingConfig, Timings, useReduceMotion } from '@/ui/theme';

import { afterNextFrame } from '../navigation/after-next-frame';
import { HERO_HEIGHT, SHEET_OVERLAP } from '../components/PlanGallery';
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
} from '../navigation/plan-transition';

/**
 * Cómo entra y sale la ficha: crece desde la tarjeta (`transform`), fundido + subida de 24 px (la
 * entrada por defecto, `rise`) o solo fundido de 150 ms (reduce motion, `fade`).
 */
export type PlanMotion = 'transform' | 'rise' | 'fade';

/**
 * Qué parte de la ficha está montada al abrirla desde una tarjeta (A/B del orquestador, L28): `photo`
 * (el primer render: solo la foto de arriba, mientras espera su `onDisplay`), `firstScreen` (un cuadro
 * después de que la foto empieza a crecer: lo del primer viewport) y `full` (con la apertura quieta, o
 * al primer arrastre: lo de abajo, las otras fotos y «Elige la fecha»). Sin tarjeta, `full` de una.
 */
export type PlanStage = 'photo' | 'firstScreen' | 'full';

/** Cuándo queda quieta la apertura, desde que la foto empieza a crecer (430 ms: la barra). */
const OPEN_SETTLES = Math.max(
  Timings.containerTransform.duration,
  PlanOpen.sheetDelay + Timings.planRise.duration,
  PlanOpen.barDelay + Timings.planRise.duration,
  PlanOpen.glassDelay + Timings.planGlassIn.duration,
);

/** Opacidad del velo sobre la lista al abrir (`.fx-list.is-dim{opacity:.35}` = 1 − .65). */
export const VEIL_OPACITY = 0.65;
/** Lo que sube la ficha en la entrada por defecto y lo que suben la hoja y la barra (`translateY(24px)`). */
export const RISE_DISTANCE = 24;

// Tiempos y demoras: tokens de `@/ui/theme` (`Timings.containerTransform`, `dim`, `planRise`,
// `planRiseOut`, `planGlassIn`, `planGlassOut` y `PlanOpen`), acortados en L28.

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
  /**
   * La foto de arriba de la ficha al montarse (la primera del plan; null sin plan o sin fotos). Con
   * ella, la ficha espera a que expo-image la dibuje (`onHeroDisplay`) antes de crecer desde la tarjeta.
   */
  heroPhoto?: string | null;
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
 * Devuelve los estilos animados para la vista (que arma el recorte y sus capas) y la copia de la foto
 * para la vuelta desde la ficha scrolleada. La foto que crece es la galería de la ficha: desde una
 * tarjeta la ficha ya tiene el plan en el primer cuadro (`model/plan-preview.ts`, L28).
 */
export function useContainerTransform({
  planId,
  heroRef,
  scrollY,
  galleryX,
  coveredTop,
  onBack,
  canGoBack,
  heroPhoto = null,
}: ContainerTransformOptions) {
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

  // Parpadeo al tocar la tarjeta (L28): la foto de la ficha es una vista de expo-image recién montada
  // que se decodifica de disco, y en su primer cuadro no tiene nada. Si el recorte se viera en ese
  // cuadro, taparía la foto de la tarjeta con el fondo de la ficha. Con una foto que crecer, el recorte
  // queda invisible (la tarjeta se sigue viendo debajo del `transparentModal`) hasta que expo-image
  // avisa que la dibujó (`onHeroDisplay`), o a lo sumo `PlanOpen.photoWait`; recién ahí crece.
  //
  // Ese tope corre en el hilo de UI: al montar se agenda la foto, el velo y el recorte con `withDelay`
  // (la A/B del orquestador midió ~270 ms de espera con un `setTimeout` de JS de 120: el hilo de JS
  // estaba ocupado con el render de la ficha entera y el temporizador vencía tarde). Si el `onDisplay`
  // llega antes, se arranca en el acto (no había empezado nada); si llega después, ya creció sola.
  const [waitsForHero] = useState(() => origin !== null && heroPhoto !== null);
  const heroShown = useRef(!waitsForHero);
  const revealed = useSharedValue(waitsForHero ? 0 : 1);
  /** La entrada que ya arrancó (cambia si reduce motion llega tarde; la misma no se reinicia). */
  const started = useRef<PlanMotion | null>(null);
  /** Cuándo empieza (o empezó) a crecer la foto, en el reloj de JS: el tope agendado o el `onDisplay`. */
  const growsAt = useRef<number | null>(null);
  // Por etapas (`PlanStage`): el primer render es solo la foto (así monta tan rápido como el esqueleto
  // de antes), el primer viewport llega un cuadro después de que la foto empieza a crecer y lo de abajo
  // con la apertura quieta: ningún render grande cae antes ni durante la apertura (A/B, L28).
  const [stage, setStage] = useState<PlanStage>(() => (origin === null ? 'full' : 'photo'));
  const followersStarted = useRef(false);
  const cancelStage = useRef<(() => void) | null>(null);

  useEffect(() => {
    win.set({ width: size.width, height: size.height });
  }, [size.width, size.height, win]);

  /** Pasa a [next] en el cuadro siguiente a [delay] ms (si no se pasó ya a esa etapa o a una después). */
  const scheduleStage = (next: Exclude<PlanStage, 'photo'>, delay: number) => {
    cancelStage.current?.();
    let cancelFrame: (() => void) | null = null;
    const timer = setTimeout(() => {
      cancelFrame = afterNextFrame(() => setStage((current) => (current === 'full' ? current : next)));
    }, delay);
    cancelStage.current = () => {
      clearTimeout(timer);
      cancelFrame?.();
    };
  };

  /** Lo de abajo YA (el primer arrastre, o quien lo necesite antes de que la apertura termine). */
  const showFull = useCallback(() => {
    cancelStage.current?.();
    setStage('full');
  }, []);

  /** La foto, el velo y el recorte del transform, en [delay] ms y en el hilo de UI (0 = ya). */
  const growTransform = (delay: number) => {
    growsAt.current = Date.now() + delay;
    motion.set('transform');
    const photo = timingConfig(Timings.containerTransform, false);
    const dim = timingConfig(Timings.dim, false);
    if (delay === 0) {
      revealed.set(1);
      progress.set(withTiming(1, photo));
      veil.set(withTiming(1, dim));
    } else {
      revealed.set(withDelay(delay, withTiming(1, { duration: 0, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never));
      progress.set(withDelay(delay, withTiming(1, photo), ReduceMotion.Never));
      veil.set(withDelay(delay, withTiming(1, dim), ReduceMotion.Never));
    }
    scheduleStage('firstScreen', delay);
  };

  /** Fundido (reduce motion) o subida (sin tarjeta): la ficha entera de una, sin esperar a nada. */
  const runPlain = (current: Exclude<PlanMotion, 'transform'>) => {
    cancelStage.current?.();
    revealed.set(1);
    motion.set(current);
    progress.set(withTiming(1, timingConfig(current === 'fade' ? Timings.reducedFade : Timings.planRise, false)));
    veil.set(withTiming(1, timingConfig(current === 'fade' ? Timings.reducedFade : Timings.dim, false)));
    sheet.set(1);
    bar.set(1);
    glass.set(1);
    setStage('full');
  };

  // `onHeroDisplay` llega desde expo-image: si la foto todavía esperaba, crece ya. Se actualiza en un
  // efecto de layout: el `onDisplay` puede llegar antes que los efectos pasivos del montaje.
  const onHeroShown = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    onHeroShown.current = () => {
      if (leaving.current || started.current !== 'transform') return;
      if (growsAt.current !== null && Date.now() < growsAt.current) growTransform(0);
    };
  });

  /** La foto de la ficha ya se dibujó: si la ficha la estaba esperando, se ve y crece en el acto. */
  const showHero = useCallback(() => {
    if (heroShown.current) return;
    heroShown.current = true;
    onHeroShown.current();
  }, []);

  // En el commit del montaje (efecto de layout): así el tope queda agendado en el hilo de UI aunque el
  // hilo de JS se ocupe después. Si reduce motion llega un render tarde, pasa a fundido.
  useLayoutEffect(() => {
    if (leaving.current || started.current === entry) return;
    started.current = entry;
    if (entry === 'transform') growTransform(heroShown.current ? 0 : PlanOpen.photoWait);
    else runPlain(entry);
    // Solo lee refs, shared values y setters: la entrada arranca cuando cambia `entry`.
  }, [entry]);

  // Hoja, barra y vidrio, a sus demoras desde que la foto empezó a crecer, en el MISMO commit que monta
  // el primer viewport (efecto de layout): ni antes (aparecerían vacías) ni esperando a lo de abajo. Lo
  // de abajo, con la apertura quieta (`OPEN_SETTLES`), para que su render no caiga durante los fundidos.
  useLayoutEffect(() => {
    if (stage === 'photo' || followersStarted.current || leaving.current || started.current !== 'transform') return;
    followersStarted.current = true;
    const from = growsAt.current ?? Date.now();
    const after = (delay: number) => Math.max(0, from + delay - Date.now());
    sheet.set(withDelay(after(PlanOpen.sheetDelay), withTiming(1, timingConfig(Timings.planRise, false)), ReduceMotion.Never));
    bar.set(withDelay(after(PlanOpen.barDelay), withTiming(1, timingConfig(Timings.planRise, false)), ReduceMotion.Never));
    glass.set(withDelay(after(PlanOpen.glassDelay), withTiming(1, timingConfig(Timings.planGlassIn, false)), ReduceMotion.Never));
    if (stage === 'firstScreen') scheduleStage('full', after(OPEN_SETTLES));
  }, [stage, sheet, bar, glass]);

  useEffect(() => () => cancelStage.current?.(), []);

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
    // Todavía esperaba su foto: se cancela el arranque agendado en el hilo de UI (no aparece nada), y
    // el resto de la ficha ya no hace falta montarlo.
    if (growsAt.current !== null && Date.now() < growsAt.current) revealed.set(0);
    cancelStage.current?.();
    const exit = exitFor();
    if (exit.kind === 'transform') {
      if (exit.hero.top < 0) setStandIn({ top: exit.hero.top, page: Math.max(0, Math.round(galleryX.get() / Math.max(1, size.width))) });
      spec.set(exit);
      motion.set('transform');
      sheet.set(withTiming(0, timingConfig(Timings.planRiseOut, false)));
      bar.set(withTiming(0, timingConfig(Timings.planRiseOut, false)));
      glass.set(withTiming(0, timingConfig(Timings.planGlassOut, false)));
    } else {
      motion.set(exit.kind);
    }
    const main = exit.kind === 'transform' ? Timings.containerTransform : exit.kind === 'fade' ? Timings.reducedFade : Timings.planRiseOut;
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
    const opacity = revealed.get();
    if (motion.get() === 'transform' && s !== null) {
      const f = containerTransformFrame(s.card, w, s.hero, progress.get());
      return { opacity, left: f.x, top: f.y, width: f.width, height: f.height, borderRadius: f.borderRadius };
    }
    return { opacity, left: 0, top: 0, width: w.width, height: w.height, borderRadius: 0 };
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
    /** Para el `onDisplay` de la foto de arriba (la galería): la ficha la espera para crecer. */
    onHeroDisplay: showHero,
    /** Qué parte de la ficha montar (`PlanStage`). */
    stage,
    /** Montar lo de abajo ya: el primer arrastre de la ficha o de la galería. */
    showFull,
    standIn,
    veilStyle,
    clipStyle,
    contentStyle,
    sheetStyle,
    barStyle,
    glassStyle,
  };
}
