import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { TypeScale, useTheme } from '@/ui/theme';

import { HERO_HEIGHT, SHEET_OVERLAP } from './PlanGallery';

/** Botones de vidrio de la ficha: 48 a 16 de los bordes; arriba, 5 bajo la barra de estado (52 sobre los 47 del mockup). */
export const GLASS_SIZE = 48;
export const GLASS_INSET = 16;
const GLASS_BELOW_STATUS_BAR = 5;
/** Tramo de scroll en que la barra pasa de transparente a opaca (corto: se siente como un corte limpio). */
export const TOP_BAR_FADE = 32;
/** Del borde a los botones (16) + botón (48) + aire (12): el título va entre los dos. */
const TITLE_SIDE = GLASS_INSET + GLASS_SIZE + 12;

export interface PlanTopBarMetrics {
  /** Arriba de los botones de vidrio. */
  glassTop: number;
  /** Zona segura + la fila de los botones con el mismo margen arriba y abajo. */
  height: number;
  /**
   * Scroll en que la hoja (en y = 312 − scroll) llega a la fila de los botones: la barra está a la
   * mitad del fundido y los íconos de la barra de estado pasan de claros a los del tema.
   */
  threshold: number;
}

/**
 * Medidas de la barra con la zona segura [topInset]. [heroHeight] es el alto de la foto que la hoja
 * monta 28: la de la ficha (340) o la del detalle de la reserva (240), que reusa esta barra.
 */
export function planTopBarMetrics(topInset: number, heroHeight: number = HERO_HEIGHT): PlanTopBarMetrics {
  const glassTop = Math.max(GLASS_INSET, topInset + GLASS_BELOW_STATUS_BAR);
  const height = glassTop + GLASS_SIZE + (glassTop - topInset);
  // Termina de aparecer justo cuando la hoja toca el borde de abajo de la barra.
  const threshold = heroHeight - SHEET_OVERLAP - height - TOP_BAR_FADE / 2;
  return { glassTop, height, threshold };
}

/** Opacidad de la barra con el scroll en [scrollY] (worklet). Con reduce motion, de una en el umbral. */
export function topBarOpacity(scrollY: number, threshold: number, reduceMotion: boolean): number {
  'worklet';
  if (reduceMotion) return scrollY >= threshold ? 1 : 0;
  const t = (scrollY - (threshold - TOP_BAR_FADE / 2)) / TOP_BAR_FADE;
  return Math.min(1, Math.max(0, t));
}

export interface PlanTopBarProps {
  title: string;
  /** El scroll de la ficha (lo escribe el manejador de Reanimated, en el hilo de UI). */
  scrollY: SharedValue<number>;
  metrics: PlanTopBarMetrics;
  reduceMotion: boolean;
  /** Ya es opaca: recibe los toques (no deja tocar lo que tapa). */
  solid: boolean;
  /** Por defecto `plan-top-bar` (el detalle de la reserva la reusa con el suyo); el título lleva `{testID}-title`. */
  testID?: string;
}

/**
 * Barra que aparece al scrollear la ficha: capa fija arriba, DETRÁS de los botones de vidrio, con el
 * fondo de la página y un borde hairline. Transparente mientras la foto está debajo; cuando la hoja
 * llega a los botones se funde en [TOP_BAR_FADE] px (Reanimated, sin re-pintar React), así ni los
 * botones flotan sobre los chips ni el contenido pasa bajo la barra de estado. Lleva el título en
 * una línea entre los dos botones; es decorativa para el lector (el título ya está en la hoja).
 */
export function PlanTopBar({ title, scrollY, metrics, reduceMotion, solid, testID = 'plan-top-bar' }: PlanTopBarProps) {
  const p = useTheme().palette;
  const { threshold, height, glassTop } = metrics;
  const fade = useAnimatedStyle(() => ({ opacity: topBarOpacity(scrollY.get(), threshold, reduceMotion) }));
  return (
    <Animated.View
      testID={testID}
      pointerEvents={solid ? 'auto' : 'none'}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.bar, { height, backgroundColor: p.background, borderBottomColor: p.border }, fade]}
    >
      <View testID={`${testID}-title`} style={[styles.titleRow, { top: glassTop, height: GLASS_SIZE }]}>
        <Text numberOfLines={1} style={[TypeScale.sectionTitle, styles.title, { color: p.ink }]}>
          {title}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  // Centrado en la fila de los botones (un `lineHeight` de 48 no centra igual en iOS).
  titleRow: { position: 'absolute', left: TITLE_SIDE, right: TITLE_SIDE, justifyContent: 'center' },
  title: { textAlign: 'center' },
});
