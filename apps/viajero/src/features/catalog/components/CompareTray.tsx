import type { Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Plan } from '@/core';
import { Button, Icon, Text } from '@/ui/components';
import { ON_PHOTO, PlanPhoto } from '@/ui/components/plan';
import { manropeFamily, Radii, timingConfig, TypeScale, useReduceMotion, useTheme, type TimingToken, type TypeStyle } from '@/ui/theme';

import { openComparator } from '../plans-to-compare';

/** Desde cuántos planes se puede comparar. */
export const MIN_COMPARE = 2;

/** Por encima de la barra de pestañas y a los lados (el inset de los flotantes). */
export const COMPARE_TRAY_GAP = 12;
const SIDE = 16;
const THUMBNAIL_HEIGHT = 52;
/** Entra y sale como lo que se reacomoda: 220 ms con la enfática, subiendo 16 px. */
const TRAY_TIMING: TimingToken = { duration: 220, easing: 'emphasized' };
const TRAY_DISTANCE = 16;

const countType: TypeStyle = { fontSize: 15, fontFamily: manropeFamily('800'), letterSpacing: 0 };

interface CompareTrayProps {
  selection: readonly Plan[];
  max: number;
  onRemove: (plan: Plan) => void;
  onClear: () => void;
  onCompare: () => void;
}

export interface AnimatedCompareTrayProps extends CompareTrayProps {
  /**
   * Distancia al borde inferior: en Explorar, lo que ocupa la barra flotante (`useTabBarClearance(0)`)
   * + 12; en una lista sin pestañas, la separación de los flotantes (16 o la zona segura).
   */
  bottom: number;
  /** El alto de la bandeja (0 al irse): la lista lo suma a su holgura para que el final no quede tapado. */
  onHeightChange?: (height: number) => void;
}

/**
 * Lo que una pantalla con bandeja necesita además de la selección (Explorar sobre la barra de
 * pestañas, las listas de planes sobre el borde): cuánto sumar a la holgura de su lista mientras la
 * bandeja se ve (su alto medido + 12; 0 sin selección o sin medir) y «Comparar (n)», que abre el
 * comparador con [selection]. Recibe el router de la pantalla (un `useRouter` más por render
 * contaría como trabajo extra por tecla en Explorar).
 */
export function useCompareTray(selection: readonly Plan[], router: { push: (href: Href) => void }) {
  const [height, setHeight] = useState(0);
  const onCompare = useCallback(() => openComparator(router, selection), [router, selection]);
  return {
    room: selection.length > 0 && height > 0 ? height + COMPARE_TRAY_GAP : 0,
    onHeightChange: setHeight,
    onCompare,
  };
}

/**
 * Bandeja de comparación flotante (T7 sobre la barra de pestañas de Explorar; T11 también sobre el
 * borde de las listas de planes): entra subiendo y fundiéndose
 * (220 ms, enfática) cuando hay selección y sale igual al vaciarla; con reduce motion aparece y se va
 * de una. Mientras sale sigue pintando la última selección. Informa su alto para que la lista no
 * quede tapada.
 */
export function AnimatedCompareTray({ bottom, onHeightChange, ...props }: AnimatedCompareTrayProps) {
  const reduceMotion = useReduceMotion();
  const hasSelection = props.selection.length > 0;
  // Mientras sale se sigue pintando la última selección.
  const lastProps = useRef(props);
  if (hasSelection) lastProps.current = props;
  // Montada mientras haya selección o dure la salida (estado derivado, en el mismo render).
  const [mounted, setMounted] = useState(hasSelection);
  if (hasSelection && !mounted) setMounted(true);

  const progress = useSharedValue(hasSelection ? 1 : 0);
  const latest = useRef({ hasSelection, onHeightChange });
  useEffect(() => {
    latest.current = { hasSelection, onHeightChange };
  });

  const finishExit = () => {
    if (latest.current.hasSelection) return;
    setMounted(false);
    latest.current.onHeightChange?.(0);
  };

  const shown = useRef(hasSelection);
  useEffect(() => {
    if (shown.current === hasSelection) return;
    shown.current = hasSelection;
    if (reduceMotion) {
      progress.set(hasSelection ? 1 : 0);
      if (!hasSelection) finishExit();
      return;
    }
    progress.set(
      withTiming(hasSelection ? 1 : 0, timingConfig(TRAY_TIMING, false), (finished) => {
        'worklet';
        if (finished && !hasSelection) scheduleOnRN(finishExit);
      }),
    );
  });

  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * TRAY_DISTANCE }],
  }));

  if (!mounted) return null;
  return (
    <Animated.View
      testID="compare-tray-float"
      pointerEvents={hasSelection ? 'box-none' : 'none'}
      onLayout={(e: LayoutChangeEvent) => onHeightChange?.(e.nativeEvent.layout.height)}
      style={[styles.float, { bottom }, style]}
    >
      <CompareTray {...lastProps.current} />
    </Animated.View>
  );
}

/**
 * Bandeja de comparación (`bandeja_comparar.dart`, con la forma de las tarjetas flotantes Niebla):
 * contador, pista, «Limpiar», una miniatura por plan elegido (foto + título, con ✕), lugares libres y
 * «Comparar (n)», habilitado desde 2.
 */
export function CompareTray({ selection, max, onRemove, onClear, onCompare }: CompareTrayProps) {
  const theme = useTheme();
  const p = theme.palette;
  const n = selection.length;
  const canCompare = n >= MIN_COMPARE;
  const hint = !canCompare ? `Elige al menos ${MIN_COMPARE} planes` : n >= max ? `Máximo ${max} planes` : null;

  return (
    <View
      testID="compare-tray"
      style={[
        styles.tray,
        {
          backgroundColor: p.surface,
          borderColor: p.border,
          // Solo la sombra (en oscuro el token trae el borde, que ya va).
          boxShadow: theme.shadows.floating.boxShadow,
        },
      ]}
    >
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text height={null} accessibilityLiveRegion="polite" style={[countType, { color: p.ink }]}>
            {`${n} de ${max} planes`}
          </Text>
          {hint ? (
            <Text height={null} style={[TypeScale.caption, { color: p.muted }]}>
              {hint}
            </Text>
          ) : null}
        </View>
        <Button variant="text" size="small" label="Limpiar" onPress={onClear} />
      </View>
      <View style={styles.row}>
        <View style={[styles.flex, styles.slots]}>
          {Array.from({ length: max }, (_, i) => {
            const plan = selection[i];
            return (
              <View key={plan ? plan.id : `empty-slot-${i}`} style={styles.flex}>
                {plan ? <Thumbnail plan={plan} onRemove={() => onRemove(plan)} /> : <EmptySlot />}
              </View>
            );
          })}
        </View>
        <Button size="small" label={`Comparar (${n})`} disabled={!canCompare} onPress={onCompare} testID="compare-button" />
      </View>
    </View>
  );
}

/** Foto del plan con su ✕ y el título corto debajo. */
function Thumbnail({ plan, onRemove }: { plan: Plan; onRemove: () => void }) {
  const p = useTheme().palette;
  return (
    <View style={styles.thumbnailColumn}>
      <View testID="thumbnail-photo" style={[styles.thumbnail, { height: THUMBNAIL_HEIGHT }]}>
        <PlanPhoto uri={plan.mainPhoto} category={plan.category} size="card" recyclingKey={plan.id} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Quitar ${plan.title} de la comparación`}
          hitSlop={10}
          onPress={onRemove}
          style={({ pressed }) => [styles.remove, { backgroundColor: p.photoBadge, opacity: pressed ? 0.8 : 1 }]}
        >
          <Icon name="x" size={14} color={ON_PHOTO} />
        </Pressable>
      </View>
      <Text numberOfLines={1} height={null} style={[TypeScale.caption, { color: p.ink }]}>
        {plan.title}
      </Text>
    </View>
  );
}

/** Lugar libre (deja ver cuántos caben): del tamaño de una miniatura y decorativo. */
function EmptySlot() {
  const p = useTheme().palette;
  return (
    <View testID="empty-slot" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.thumbnailColumn}>
      <View
        testID="empty-slot-box"
        style={[styles.thumbnail, styles.center, { height: THUMBNAIL_HEIGHT, backgroundColor: p.background, borderWidth: 1, borderColor: p.borderStrong }]}
      >
        <Icon name="plus" size={18} color={p.muted} />
      </View>
      <View style={styles.titleSpace} />
    </View>
  );
}

const styles = StyleSheet.create({
  float: { position: 'absolute', left: SIDE, right: SIDE },
  tray: { borderRadius: Radii.bar, borderWidth: 1, paddingTop: 12, paddingHorizontal: 14, paddingBottom: 14, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  slots: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  center: { alignItems: 'center', justifyContent: 'center' },
  thumbnailColumn: { gap: 4 },
  thumbnail: { borderRadius: Radii.badge, overflow: 'hidden' },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Lo que ocupa el título de una miniatura (12/600, una línea).
  titleSpace: { height: 16 },
});
