import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  cancelAnimation,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { DiversoLogo } from '@/ui/components';
import { Appear } from '@/ui/components/motion';
import { Radii, timingConfig, Timings, useReduceMotion, useTheme, type TimingToken } from '@/ui/theme';

import { LOGIN_FAN_PHOTOS } from '../model/login-photos';
import { LoginPhase } from '../view-models/useLoginViewModel';

/** Cada foto: 150 × 200 de radio 22 (`.fl-photo`). */
const PHOTO_WIDTH = 150;
const PHOTO_HEIGHT = 200;
/** Las del costado quedan 18 más abajo y corridas 68 de la del centro (left 52/120/188, top 146/128). */
const SIDE_DROP = 18;
const SIDE_OFFSET = 68;
const STAGE_WIDTH = PHOTO_WIDTH + 2 * SIDE_OFFSET;
const STAGE_HEIGHT = PHOTO_HEIGHT + SIDE_DROP;
/** El colibrí de 46 arriba (top 56) y las fotos 26 más abajo (top 128). */
const LOGO_SIZE = 46;
const LOGO_GAP = 26;

/** Alto del bloque (colibrí + fotos): 290. */
export const LOGIN_FAN_HEIGHT = LOGO_SIZE + LOGO_GAP + STAGE_HEIGHT;

/** Ángulos del abanico (−9° / 9°) y de «cargando» (±12°, corridas 6 px hacia afuera). */
const FAN_ANGLE = 9;
const SPREAD_ANGLE = 12;
const SPREAD_SHIFT = 6;
/** «Listo»: el abanico sube 60 y crece a 1,25 (`.is-done .fl-fan`). */
const LIFT_DISTANCE = 60;
const LIFT_SCALE = 1.25;
/** Demoras del mockup: los costados entran a los 150 y 230 ms; al entrar, sube a los 260. */
const LEFT_DELAY = 150;
const RIGHT_DELAY = 230;
const LIFT_DELAY = 260;
/** La foto del centro entra subiendo 24 y creciendo desde .94 (`flFanC`). */
const CENTER_RISE = 24;
const CENTER_FROM_SCALE = 0.94;

/**
 * Cuándo empieza a subir el abanico en «listo» (ms): ahí avisa para soltar la pausa del guard. La
 * pantalla siguiente tarda en montarse y entra con su fundido: soltando aquí, entra mientras el
 * abanico sigue a la vista (al terminar la subida, a los 960, ya quedaba un hueco de fondo solo).
 */
export const FAN_LIFT_START = LIFT_DELAY;

/**
 * Tope de la espera de las fotos (ms): si alguna no avisa `onLoadEnd` (ni al cargar ni al fallar),
 * el abanico se muestra igual. En frío, en el dev build, tardaban ~0,2 s en estar listas.
 */
export const FAN_PHOTOS_WAIT_LIMIT_MS = 500;

type PhotoSlot = 'left' | 'center' | 'right';
const PHOTO_COUNT = 3;

/**
 * Si las fotos ya se pueden pintar: las 3 avisaron `onLoadEnd` (cargó o falló) o pasó el tope.
 * Devuelve también el aviso de cada una (va en su `onLoadEnd`; repetir el mismo lado no cuenta).
 */
function usePhotosReady(): [boolean, (slot: PhotoSlot) => void] {
  const [ready, setReady] = useState(false);
  const settled = useRef(new Set<PhotoSlot>());
  useEffect(() => {
    if (ready) return;
    const limit = setTimeout(() => setReady(true), FAN_PHOTOS_WAIT_LIMIT_MS);
    return () => clearTimeout(limit);
  }, [ready]);
  const onPhotoSettled = (slot: PhotoSlot) => {
    settled.current.add(slot);
    if (settled.current.size === PHOTO_COUNT) setReady(true);
  };
  return [ready, onPhotoSettled];
}

export type FanSide = 'left' | 'right';
/** Reunidas detrás de la del centro (antes de entrar y al entrar), en abanico, o separadas («cargando»). */
export type FanPoseName = 'gathered' | 'fanned' | 'spread';

export interface FanPose {
  translateX: number;
  translateY: number;
  /** Grados. */
  rotate: number;
}

/**
 * La pose de una foto del costado. `rotate(-12deg) translateX(-6px)` del CSS corre la foto sobre su
 * eje ya girado: en RN (`translate` y después `rotate`, como en CSS) es (d·cos θ, d·sin θ).
 */
export function fanPose(side: FanSide, pose: FanPoseName): FanPose {
  const sign = side === 'left' ? -1 : 1;
  switch (pose) {
    case 'gathered':
      return { translateX: -sign * SIDE_OFFSET, translateY: -SIDE_DROP, rotate: 0 };
    case 'fanned':
      return { translateX: 0, translateY: 0, rotate: sign * FAN_ANGLE };
    case 'spread': {
      const angle = sign * SPREAD_ANGLE;
      const radians = (angle * Math.PI) / 180;
      const shift = sign * SPREAD_SHIFT;
      return { translateX: shift * Math.cos(radians), translateY: shift * Math.sin(radians), rotate: angle };
    }
  }
}

export function poseForPhase(phase: LoginPhase): FanPoseName {
  switch (phase) {
    case LoginPhase.form:
      return 'fanned';
    case LoginPhase.loading:
      return 'spread';
    case LoginPhase.done:
      return 'gathered';
  }
}

interface SideValues {
  x: SharedValue<number>;
  y: SharedValue<number>;
  rotate: SharedValue<number>;
}

const play = (to: number, token: TimingToken, delay = 0) =>
  delay > 0 ? withDelay(delay, withTiming(to, timingConfig(token, false)), ReduceMotion.Never) : withTiming(to, timingConfig(token, false));

function moveSide(values: SideValues, pose: FanPose, token: TimingToken, delay = 0) {
  values.x.set(play(pose.translateX, token, delay));
  values.y.set(play(pose.translateY, token, delay));
  values.rotate.set(play(pose.rotate, token, delay));
}

function placeSide(values: SideValues, pose: FanPose) {
  for (const value of [values.x, values.y, values.rotate]) cancelAnimation(value);
  values.x.set(pose.translateX);
  values.y.set(pose.translateY);
  values.rotate.set(pose.rotate);
}

/** Los valores de una foto del costado, en un objeto estable (va en las dependencias del efecto). */
function useSideValues(initial: FanPose): SideValues {
  const x = useSharedValue(initial.translateX);
  const y = useSharedValue(initial.translateY);
  const rotate = useSharedValue(initial.rotate);
  return useMemo(() => ({ x, y, rotate }), [x, y, rotate]);
}

function useSideStyle({ x, y, rotate }: SideValues) {
  return useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { rotate: `${rotate.get()}deg` }],
  }));
}

/**
 * El abanico de fotos del login (`FinalLogin`, «F · Profundidad»): el colibrí y 3 fotos de Antioquia
 * (las de `LOGIN_FAN_PHOTOS`) que siguen la fase del acceso.
 * - Al montarse entran en abanico: los costados salen de detrás de la del centro hacia −9° / 9° con
 *   el resorte `fan` (900 ms, a los 150 y 230 ms) y la del centro sube y crece (700 ms enfática).
 * - «Cargando»: se separan a ±12° (420 ms con el resorte); un error las vuelve al abanico.
 * - «Listo»: se reúnen detrás de la del centro y el bloque entero sube 60 y crece a 1,25. Cuando
 *   EMPIEZA a subir ([FAN_LIFT_START]) llama a [onLiftStart]: ahí se suelta la pausa del guard.
 *   No se apaga solo (el mockup lo funde de 420 a 920 ms): la pantalla siguiente tarda en aparecer
 *   y, si el abanico ya no estuviera, quedaría un hueco de fondo solo. Lo tapa el fundido de la
 *   pantalla que entra, y el login sigue montado hasta que la navegación lo quita (`StickyScreenLayout`).
 *
 * Las fotos se muestran (y la entrada arranca) recién cuando las 3 están listas para pintarse
 * (`onLoadEnd` de cada `Image`: cargó o falló), con el tope [FAN_PHOTOS_WAIT_LIMIT_MS] por si alguna
 * no avisa (T21): en frío todavía no estaban decodificadas y se veían tarjetas blancas vacías. Si la
 * fase ya cambió mientras esperaban, entran directo a la pose de esa fase (y en «listo» suben y avisan).
 *
 * Reduce motion: sin resortes ni giros, el abanico aparece quieto en −9° / 0° / 9° y no cambia (el
 * view model suelta la pausa al instante, así que no hay nada que avisar); también espera las fotos y
 * aparece de golpe, sin fundido. Decorativo: el lector de pantalla no lo ve.
 *
 * [liftOriginY]: a qué altura del bloque está el centro de la pantalla. El `scale(1.25)` del mockup
 * es desde ahí (el abanico ocupa toda la pantalla: `.fl-fan { inset: 0 }`), no desde el bloque.
 */
export function LoginPhotoFan({
  phase,
  onLiftStart,
  liftOriginY = LOGIN_FAN_HEIGHT / 2,
}: {
  phase: LoginPhase;
  onLiftStart?: () => void;
  liftOriginY?: number;
}) {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const start: FanPoseName = reduceMotion ? 'fanned' : 'gathered';
  const left = useSideValues(fanPose('left', start));
  const right = useSideValues(fanPose('right', start));
  const centerIn = useSharedValue(reduceMotion ? 1 : 0);
  const lift = useSharedValue(0);
  /** Llega a 1 cuando arranca la subida (sin duración): su final es el aviso de [onLiftStart]. */
  const liftStarted = useSharedValue(0);
  const entered = useRef(false);
  const [photosReady, onPhotoSettled] = usePhotosReady();

  // El aviso va con el último `onLiftStart` (la vista puede pasar uno nuevo en cada render).
  const latestOnLiftStart = useRef(onLiftStart);
  useEffect(() => {
    latestOnLiftStart.current = onLiftStart;
  });
  const notifyLiftStart = () => latestOnLiftStart.current?.();

  useEffect(() => {
    if (reduceMotion) {
      // Quieto en el abanico (reduce motion puede llegar un render después de montar: salta ahí).
      placeSide(left, fanPose('left', 'fanned'));
      placeSide(right, fanPose('right', 'fanned'));
      for (const value of [centerIn, lift, liftStarted]) cancelAnimation(value);
      centerIn.set(1);
      lift.set(0);
      liftStarted.set(0);
      return;
    }
    // Las fotos entran cuando ya se pueden pintar: antes serían tarjetas vacías.
    if (!photosReady) return;
    const pose = poseForPhase(phase);
    if (!entered.current) {
      entered.current = true;
      moveSide(left, fanPose('left', pose), Timings.fanEnter, LEFT_DELAY);
      moveSide(right, fanPose('right', pose), Timings.fanEnter, RIGHT_DELAY);
      centerIn.set(play(1, Timings.fanCenter));
      // Se entró mientras esperaban las fotos: además de entrar, suben y avisan.
      if (phase !== LoginPhase.done) return;
    } else {
      moveSide(left, fanPose('left', pose), Timings.fanSpread);
      moveSide(right, fanPose('right', pose), Timings.fanSpread);
    }
    if (phase === LoginPhase.done) {
      lift.set(play(1, Timings.fanGather, LIFT_DELAY));
      liftStarted.set(
        withDelay(
          LIFT_DELAY,
          withTiming(1, { duration: 0, reduceMotion: ReduceMotion.Never }, (finished) => {
            'worklet';
            if (finished) scheduleOnRN(notifyLiftStart);
          }),
          ReduceMotion.Never,
        ),
      );
    } else {
      // Volver antes de subir cancela el aviso (el callback termina sin `finished`).
      liftStarted.set(0);
      lift.set(play(0, Timings.loginFormOut));
    }
  }, [phase, reduceMotion, photosReady, left, right, centerIn, lift, liftStarted]);

  const leftStyle = useSideStyle(left);
  const rightStyle = useSideStyle(right);
  const centerStyle = useAnimatedStyle(() => {
    const t = centerIn.get();
    return {
      opacity: t,
      transform: [{ translateY: CENTER_RISE * (1 - t) }, { scale: CENTER_FROM_SCALE + (1 - CENTER_FROM_SCALE) * t }],
    };
  });
  const fanStyle = useAnimatedStyle(() => {
    const t = lift.get();
    return { opacity: 1, transform: [{ translateY: -LIFT_DISTANCE * t }, { scale: 1 + (LIFT_SCALE - 1) * t }] };
  });

  // Solo la sombra: en oscuro el token trae además un borde, que achicaría la foto.
  const shadow = { boxShadow: theme.shadows.floating.boxShadow };
  const photoFrame = (side: PhotoSlot, source: ImageSourcePropType, style: object) => (
    <Animated.View testID={`login-fan-${side}`} style={[styles.photo, styles[side], shadow, style]}>
      <View style={styles.clip}>
        <Image
          testID={`login-fan-${side}-image`}
          source={source}
          resizeMode="cover"
          onLoadEnd={() => onPhotoSettled(side)}
          style={styles.image}
        />
      </View>
    </Animated.View>
  );

  return (
    <Animated.View
      testID="login-fan"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.fan, { transformOrigin: ['50%', liftOriginY, 0] }, fanStyle]}
    >
      <Appear entrance="login" style={styles.logo}>
        <DiversoLogo size={LOGO_SIZE} color={theme.palette.brand} />
      </Appear>
      {/* Montadas (así cargan) pero sin verse hasta que estén listas. */}
      <View testID="login-fan-photos" style={[styles.stage, !photosReady && styles.waiting]}>
        {/* Orden de pintado = `z-index` del mockup: izquierda (1), derecha (2), centro (3). */}
        {photoFrame('left', LOGIN_FAN_PHOTOS.left, leftStyle)}
        {photoFrame('right', LOGIN_FAN_PHOTOS.right, rightStyle)}
        {photoFrame('center', LOGIN_FAN_PHOTOS.center, centerStyle)}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fan: { height: LOGIN_FAN_HEIGHT, alignItems: 'center' },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE, marginBottom: LOGO_GAP },
  stage: { width: STAGE_WIDTH, height: STAGE_HEIGHT },
  waiting: { opacity: 0 },
  photo: { position: 'absolute', width: PHOTO_WIDTH, height: PHOTO_HEIGHT, borderRadius: Radii.railPhoto },
  left: { left: 0, top: SIDE_DROP },
  center: { left: SIDE_OFFSET, top: 0 },
  right: { left: 2 * SIDE_OFFSET, top: SIDE_DROP },
  // El recorte va adentro: `overflow: hidden` en el mismo nodo de la sombra la cortaría en Android.
  clip: { flex: 1, borderRadius: Radii.railPhoto, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
});
