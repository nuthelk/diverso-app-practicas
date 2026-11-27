import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Radii, timingConfig, Timings, TypeScale, useReduceMotion, useTheme } from '@/ui/theme';

/** Arrastrar más que esto (o un cuarto de la hoja, si es más chica) cierra al soltar. */
export const SHEET_DISMISS_DISTANCE = 120;
/** Un tirón hacia abajo más rápido que esto (px/s) cierra aunque el arrastre sea corto. */
export const SHEET_DISMISS_VELOCITY = 1000;

/** ¿Se cierra la hoja al soltar el arrastre? (worklet: corre en el hilo de UI). */
export function shouldDismissSheet({
  translationY,
  velocityY,
  height,
}: {
  translationY: number;
  velocityY: number;
  height: number;
}): boolean {
  'worklet';
  if (translationY <= 0) return false;
  return translationY > Math.min(height / 4, SHEET_DISMISS_DISTANCE) || velocityY > SHEET_DISMISS_VELOCITY;
}

/**
 * Resorte al soltar el arrastre (D-g: `withSpring` solo al soltar un gesto, con su velocidad). El
 * mockup no tiene arrastre: amortiguado casi crítico (ζ ≈ 0,8), vuelve sin rebotar de más.
 */
const RELEASE_SPRING = { damping: 28, stiffness: 300, mass: 1 } as const;

/** Aire de arriba hasta el asa, asa 40 × 5 y lo que la separa del título (`gap: 14px`). */
const PADDING_TOP = 12;
const HORIZONTAL_PADDING = 20;
const GAP = 14;
/** Abajo: 28 del mockup = 16 + 12 de aire, que el inset reemplaza cuando es mayor (como `BottomActionBar`). */
const PADDING_BOTTOM = 16;
const BOTTOM_AIR = 12;
/** Arriba siempre queda velo a la vista: la hoja no pasa de la ventana menos el inset y esto. */
const TOP_CLEARANCE = 24;
/** La curva de las hojas se pasa del final y la hoja se despega del borde: la falda tapa el hueco. */
const SKIRT = 80;

export type SheetMotion = 'sheet' | 'dateSheet';

export interface BottomSheetProps {
  visible: boolean;
  /** La persona pidió cerrar (velo, back de Android, arrastre): el dueño pone `visible` en false. */
  onClose: () => void;
  /** Cuando la hoja terminó de salir y se desmontó (p. ej. para abrir otra después). */
  onClosed?: () => void;
  /** Título 22/800: nombra al diálogo y recibe el foco del lector de pantalla al abrir. */
  title: string;
  /** Debajo del título, 13/600 `muted` («Salidas disponibles de este plan, con sus cupos»). */
  subtitle?: string;
  /** A la derecha del título (el «Cerrar» de Filtros). */
  headerAction?: ReactNode;
  children: ReactNode;
  /** Pie fijo fuera del scroll («Limpiar / Aplicar filtros», una `BottomActionBar`): trae su inset. */
  footer?: ReactNode;
  /**
   * Nombre del velo, que es un botón («Mantener la reserva», «Cerrar sin guardar»). Lo usan el puntero
   * y TalkBack; VoiceOver no lo ve (la hoja es modal) y cierra con el gesto de escape.
   */
  dismissLabel?: string;
  /** Entrada: `sheet` 520 ms `(.3,1.2,.5,1)` o `dateSheet` 460 ms `(.3,1.12,.5,1)` («Elige la fecha»). */
  motion?: SheetMotion;
  /** Por defecto, la ventana menos el inset superior y 24. */
  maxHeight?: number;
  /** De la hoja; el velo lleva `{testID}-scrim`, el asa `-handle`, el contenido `-content`, el arrastre `-drag`. */
  testID?: string;
}

/**
 * Hoja inferior Niebla (D-c): `Modal` transparente de borde a borde (el back de Android llega por
 * `onRequestClose` y cierra la hoja, no la pantalla) con su propio `GestureHandlerRootView`; velo
 * `scrim` que se funde en 240 ms y hoja que sube desde `translateY(100%)` con la curva del mockup y
 * baja igual al cerrar. Se arrastra hacia abajo desde la cabecera (asa y título; el contenido
 * scrollea): al soltar pasado el umbral baja con un resorte que toma la velocidad del gesto, si no
 * vuelve a su lugar. Diálogo modal (`role="dialog"`, `aria-modal`, que en iOS es
 * `accessibilityViewIsModal`: VoiceOver no ve el velo, se cierra con su gesto de escape) con el foco
 * al título cuando terminó de subir. Con teclado sube con
 * `behavior="padding"`. Con reduce motion aparece y se va de una, sin traslación ni fundido.
 */
export function BottomSheet({
  visible,
  onClose,
  onClosed,
  title,
  subtitle,
  headerAction,
  children,
  footer,
  dismissLabel = 'Cerrar',
  motion = 'sheet',
  maxHeight,
  testID,
}: BottomSheetProps) {
  const theme = useTheme();
  const p = theme.palette;
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const reduceMotion = useReduceMotion();

  // Montada mientras está visible y mientras sale (estado derivado: se decide en el mismo render en
  // que `visible` pasa a false, así la hoja no desaparece un cuadro antes de animar).
  const [shownVisible, setShownVisible] = useState(visible);
  const [closing, setClosing] = useState(false);
  if (visible !== shownVisible) {
    setShownVisible(visible);
    setClosing(!visible);
  }
  const mounted = visible || closing;

  /** 0 = abajo, fuera de la pantalla; 1 = en su lugar (la curva lo pasa un poco de 1). */
  const progress = useSharedValue(0);
  const scrim = useSharedValue(0);
  /** Lo que el dedo la bajó (px). */
  const dragY = useSharedValue(0);
  const height = useSharedValue(window.height);
  /** El arrastre ya la está cerrando con su resorte: el cierre por `visible` no la vuelve a animar. */
  const dismissing = useSharedValue(false);

  const titleRef = useRef<ComponentRef<typeof RNText>>(null);
  const latest = useRef({ visible, onClose, onClosed });
  useEffect(() => {
    latest.current = { visible, onClose, onClosed };
  });

  const sheetTiming = timingConfig(Timings[motion], false);
  const scrimTiming = timingConfig(Timings.scrim, false);

  const focusTitle = () => {
    if (titleRef.current) AccessibilityInfo.sendAccessibilityEvent(titleRef.current, 'focus');
  };
  const requestClose = () => latest.current.onClose();
  const finishClose = () => {
    dismissing.set(false);
    dragY.set(0);
    if (latest.current.visible) {
      // El dueño no la cerró (o la volvió a abrir): vuelve a su lugar.
      progress.set(withTiming(1, sheetTiming));
      scrim.set(withTiming(1, scrimTiming));
      return;
    }
    setClosing(false);
    latest.current.onClosed?.();
  };

  const handled = useRef<boolean | null>(null);
  useEffect(() => {
    if (handled.current === visible) return;
    const first = handled.current === null;
    handled.current = visible;
    if (visible) {
      dismissing.set(false);
      dragY.set(0);
      if (reduceMotion) {
        scrim.set(1);
        progress.set(1);
        focusTitle();
        return;
      }
      scrim.set(withTiming(1, scrimTiming));
      progress.set(
        withTiming(1, sheetTiming, (finished) => {
          'worklet';
          if (finished) scheduleOnRN(focusTitle);
        }),
      );
    } else if (!first) {
      if (reduceMotion) {
        scrim.set(0);
        progress.set(0);
        finishClose();
        return;
      }
      if (dismissing.get()) return;
      scrim.set(withTiming(0, scrimTiming));
      progress.set(
        withTiming(0, sheetTiming, (finished) => {
          'worklet';
          if (finished) scheduleOnRN(finishClose);
        }),
      );
    }
  });

  const drag = usePanGesture({
    testID: testID ? `${testID}-drag` : undefined,
    activeOffsetY: 8,
    failOffsetX: [-24, 24],
    onUpdate: (event) => {
      dragY.set(Math.max(0, event.translationY));
    },
    onDeactivate: (event) => {
      const h = height.get();
      const close =
        !event.canceled && shouldDismissSheet({ translationY: event.translationY, velocityY: event.velocityY, height: h });
      if (!close) {
        dragY.set(reduceMotion ? 0 : withSpring(0, { ...RELEASE_SPRING, velocity: event.velocityY }));
        return;
      }
      if (reduceMotion) {
        // Sin resorte: la cierra el dueño al poner `visible` en false (de una).
        scheduleOnRN(requestClose);
        return;
      }
      // Sigue desde donde la soltaron: el arrastre pasa a ser parte del progreso.
      const offset = (1 - progress.get()) * h + dragY.get();
      dismissing.set(true);
      dragY.set(0);
      progress.set(1 - offset / h);
      scrim.set(withTiming(0, scrimTiming));
      progress.set(
        withSpring(0, { ...RELEASE_SPRING, velocity: -event.velocityY / h, overshootClamping: true }, (finished) => {
          'worklet';
          if (finished) scheduleOnRN(finishClose);
        }),
      );
      scheduleOnRN(requestClose);
    },
  });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.get()) * height.get() + dragY.get() }],
  }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrim.get() }));

  const onLayout = (event: LayoutChangeEvent) => height.set(event.nativeEvent.layout.height);
  const bottomPadding = footer ? PADDING_BOTTOM : PADDING_BOTTOM + Math.max(BOTTOM_AIR, insets.bottom);

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.root}>
        <KeyboardAvoidingView testID={testID ? `${testID}-keyboard` : undefined} behavior="padding" style={styles.root}>
          <Animated.View testID={testID ? `${testID}-scrim-fade` : undefined} style={[StyleSheet.absoluteFill, scrimStyle]}>
            <Pressable
              testID={testID ? `${testID}-scrim` : undefined}
              accessibilityRole="button"
              accessibilityLabel={dismissLabel}
              onPress={onClose}
              style={[StyleSheet.absoluteFill, { backgroundColor: p.scrim }]}
            />
          </Animated.View>
          <Animated.View
            testID={testID}
            role="dialog"
            aria-modal
            aria-label={Platform.OS === 'web' ? title : undefined}
            onAccessibilityEscape={onClose}
            onLayout={onLayout}
            style={[
              styles.sheet,
              { backgroundColor: p.surface, maxHeight: maxHeight ?? window.height - insets.top - TOP_CLEARANCE },
              sheetStyle,
            ]}
          >
            <GestureDetector gesture={drag}>
              <View style={styles.header}>
                <View
                  testID={testID ? `${testID}-handle` : undefined}
                  importantForAccessibility="no-hide-descendants"
                  accessibilityElementsHidden
                  style={[styles.handle, { backgroundColor: p.handle }]}
                />
                <View style={styles.titleRow}>
                  <View style={styles.titles}>
                    <RNText ref={titleRef} accessibilityRole="header" style={[TypeScale.sheetTitle, { color: p.ink }]}>
                      {title}
                    </RNText>
                    {subtitle ? <RNText style={[TypeScale.meta, { color: p.muted }]}>{subtitle}</RNText> : null}
                  </View>
                  {headerAction}
                </View>
              </View>
            </GestureDetector>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={styles.body}
              contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
              testID={testID ? `${testID}-content` : undefined}
            >
              {children}
            </ScrollView>
            {footer}
            <View pointerEvents="none" style={[styles.skirt, { backgroundColor: p.surface }]} />
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radii.sheet,
    borderTopRightRadius: Radii.sheet,
  },
  header: { paddingTop: PADDING_TOP, paddingHorizontal: HORIZONTAL_PADDING, gap: GAP },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titles: { flex: 1, gap: 2 },
  body: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: HORIZONTAL_PADDING, paddingTop: GAP, gap: GAP },
  skirt: { position: 'absolute', left: 0, right: 0, top: '100%', height: SKIRT },
});
