import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type EntryAnimationsValues,
  type LayoutAnimation,
} from 'react-native-reanimated';

import {
  AppRadii,
  AppText,
  easingFor,
  manropeFamily,
  timingConfig,
  Timings,
  useReduceMotion,
  useTheme,
  withAlpha,
  type TypeStyle,
} from '@/ui/theme';

import { Icon } from '../Icon';
import { Text } from '../Text';

/** Resumen «★ 4.8»: una estrella dorada (size+2) y, opcional, el valor con 1 decimal (size-1, w700). */
export function RatingStars({
  rating,
  size = 15,
  showNumber = false,
}: {
  rating: number;
  size?: number;
  showNumber?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Icon name="star_rounded" size={size + 2} color={theme.diverso.gold} />
      {showNumber ? (
        <Text style={{ fontSize: size - 1, fontWeight: '700', color: theme.colorScheme.onSurface }}>
          {rating.toFixed(1)}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Calificación de una reseña: cinco estrellas, llenas hasta [rating] (1 a 5). Para lectores
 * de pantalla es UN elemento: «N de 5 estrellas».
 */
export function ReviewStars({ rating, size = 15 }: { rating: number; size?: number }) {
  const theme = useTheme();
  return (
    <View accessible accessibilityLabel={`${rating} de 5 estrellas`} style={styles.row}>
      {[1, 2, 3, 4, 5].map((i) =>
        i <= rating ? (
          <Icon key={i} name="star_rounded" size={size} color={theme.diverso.gold} />
        ) : (
          <Icon key={i} name="star_outline_rounded" size={size} color={theme.colorScheme.outlineVariant} />
        ),
      )}
    </View>
  );
}

/** Píldora «Nueva» de lo que aún no tiene reseñas (planes y agencias). */
export function NewBadge({ text = 'Nueva' }: { text?: string }) {
  const cs = useTheme().colorScheme;
  return (
    <View
      testID="new-badge"
      style={[styles.pill, { backgroundColor: withAlpha(cs.primary, 0.1), paddingHorizontal: 8, paddingVertical: 2 }]}
    >
      <Text style={{ fontSize: AppText.label, fontWeight: '700', color: cs.primary }}>{text}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------------------------
// Calificar (`FinalResena`).
// ---------------------------------------------------------------------------------------------

/** Nombre de cada calificación, de 1 a 5 estrellas. */
export const RATING_NAMES = ['Muy mala', 'Mala', 'Regular', 'Buena', '¡Excelente!'] as const;
export const MAX_RATING = RATING_NAMES.length;

/** «Buena» para 4; fuera de 1–5 se acota. */
export function ratingName(stars: number): string {
  const n = Math.min(MAX_RATING, Math.max(1, Math.round(stars)));
  return RATING_NAMES[n - 1];
}

/** Botón de 56 (radio 28) con la estrella de 42 del mockup. */
const STAR_BUTTON = 56;
const STAR_SIZE = 42;
/** Encendida crece a 1,08 (`.fr-star.is-on`); presionada baja a .88 (`:active`). */
const LIT_SCALE = 1.08;
const PRESSED_SCALE = 0.88;

export interface RatingPickerProps {
  /** Estrellas elegidas (1 a 5). */
  value: number;
  onChange: (stars: number) => void;
  disabled?: boolean;
  /** Nombre del grupo. */
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * Las cinco estrellas para calificar (`FinalResena`): un `radiogroup` «Calificación» con un `radio`
 * por estrella («4 de 5: Buena», `checked` solo la elegida). Hasta la elegida van encendidas en la
 * marca y apagadas en `starOff` las demás; al cambiar, el color se funde en 160 ms y la escala va con
 * el resorte del pop (260 ms `(.3,1.6,.5,1)`): encendida 1,08, presionada .88. Con reduce motion no
 * escala. El grupo no es `accessible` (en iOS agruparía a las estrellas, como el segmentado).
 */
export function RatingPicker({ value, onChange, disabled = false, accessibilityLabel = 'Calificación', testID = 'rating-picker' }: RatingPickerProps) {
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={styles.picker}>
      {RATING_NAMES.map((name, i) => {
        const stars = i + 1;
        return (
          <RatingStar
            key={stars}
            stars={stars}
            label={`${stars} de ${MAX_RATING}: ${name}`}
            lit={stars <= value}
            checked={stars === value}
            disabled={disabled}
            onPress={() => onChange(stars)}
          />
        );
      })}
    </View>
  );
}

function RatingStar({
  stars,
  label,
  lit,
  checked,
  disabled,
  onPress,
}: {
  stars: number;
  label: string;
  lit: boolean;
  checked: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const p = useTheme().palette;
  const reduceMotion = useReduceMotion();
  const [pressed, setPressed] = useState(false);
  const target = reduceMotion ? 1 : pressed ? PRESSED_SCALE : lit ? LIT_SCALE : 1;
  const scale = useSharedValue(target);
  const light = useSharedValue(lit ? 1 : 0);

  useEffect(() => {
    scale.set(withTiming(target, timingConfig(Timings.starPop, reduceMotion)));
  }, [target, reduceMotion, scale]);
  useEffect(() => {
    light.set(withTiming(lit ? 1 : 0, timingConfig(Timings.starColor, reduceMotion)));
  }, [lit, reduceMotion, light]);

  const glyphStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const litStyle = useAnimatedStyle(() => ({ opacity: light.get() }));

  return (
    <Pressable
      testID={`rating-star-${stars}`}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      style={styles.star}
    >
      <Animated.View testID={`rating-star-${stars}-glyph`} style={[styles.glyph, glyphStyle]}>
        <Icon name="star" size={STAR_SIZE} color={p.starOff} />
        {/* La encendida va encima y se funde: el color de un glifo no se anima. */}
        <Animated.View testID={`rating-star-${stars}-lit`} style={[StyleSheet.absoluteFill, styles.glyph, litStyle]}>
          <Icon name="star" size={STAR_SIZE} color={p.brand} />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const labelType: TypeStyle = { fontSize: 17, fontFamily: manropeFamily('800'), letterSpacing: 0 };
/** La etiqueta nueva arranca 6 px abajo (`translateY(6px)` de `frLabA`). */
const LABEL_DISTANCE = 6;
// Fuera del worklet: `easingFor` es JS normal (la curva que devuelve sí corre en el hilo de UI).
const labelConfig = { duration: Timings.ratingLabel.duration, easing: easingFor(Timings.ratingLabel.easing), reduceMotion: ReduceMotion.Never };

/** Entrada de la etiqueta (worklet de Reanimated): de transparente y 6 px abajo a su lugar. */
export function ratingLabelEntering(_values: EntryAnimationsValues): LayoutAnimation {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: LABEL_DISTANCE }] },
    animations: { opacity: withTiming(1, labelConfig), transform: [{ translateY: withTiming(0, labelConfig) }] },
  };
}

/**
 * El nombre de la calificación elegida («¡Excelente!», 17/800 de la marca). Cada etiqueta nueva entra
 * de abajo con un fundido (220 ms `ease-out`); con reduce motion cambia de una.
 */
export function RatingLabel({ rating, testID = 'rating-label' }: { rating: number; testID?: string }) {
  const p = useTheme().palette;
  const reduceMotion = useReduceMotion();
  return (
    // Con su `key` cada etiqueta se monta de nuevo y vuelve a entrar.
    <Animated.View key={rating} testID={testID} entering={reduceMotion ? undefined : ratingLabelEntering}>
      <Text height={null} style={[labelType, { color: p.brand }]}>
        {ratingName(rating)}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
  pill: { borderRadius: AppRadii.pill, alignSelf: 'flex-start' },
  picker: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  star: { width: STAR_BUTTON, height: STAR_BUTTON, borderRadius: STAR_BUTTON / 2, alignItems: 'center', justifyContent: 'center' },
  glyph: { alignItems: 'center', justifyContent: 'center' },
});
