import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { pillRadius, timingConfig, Timings, touchSlop, TypeScale, useReduceMotion, useTheme } from '@/ui/theme';

import { mixColor } from './mix-color';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  /** Por defecto, la etiqueta. */
  accessibilityLabel?: string;
}

/**
 * - `tabs`: cambia lo que se ve abajo («Próximas / Historial» de Mis reservas): `tablist` + `tab`.
 * - `radio`: elige una opción (orden de Agencias, Apariencia de Perfil): `radiogroup` + `radio`.
 */
export type SegmentedKind = 'tabs' | 'radio';

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  kind?: SegmentedKind;
  /** Nombre del grupo («Ordenar agencias», «Apariencia»). */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  /** De la pista; el thumb lleva `{testID}-thumb`. */
  testID?: string;
}

/** Medidas del mockup: pista 48 (radio 24) con 4 de aire; thumb y segmentos de 40 (radio 20). */
const TRACK_HEIGHT = 48;
const INSET = 4;
const SEGMENT_HEIGHT = TRACK_HEIGHT - INSET * 2;

/**
 * Segmentado Niebla (`FinalReservas`, `FinalAgencias`, `FinalPerfil`): pista `tonal` y un thumb
 * `surface` con la sombra `thumb` que se desliza 420 ms con el resorte del mockup
 * (`cubic-bezier(.3,1.25,.5,1)`) hasta la opción elegida; el texto pasa de 14/700 `muted` a 14/800
 * `ink` y su color se funde en 200 ms. El thumb se ubica sin animar al medir la pista (y si cambia
 * el ancho); con reduce motion salta. Tocar la opción ya elegida no avisa.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  kind = 'tabs',
  accessibilityLabel,
  style,
  testID,
}: SegmentedControlProps<T>) {
  const theme = useTheme();
  const p = theme.palette;
  const reduceMotion = useReduceMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const segmentWidth = trackWidth > 0 ? (trackWidth - INSET * 2) / options.length : 0;
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  const x = useSharedValue(0);
  /** Ancho de segmento con el que se ubicó el thumb: si cambia, se reubica sin animar. */
  const placedWidth = useRef(0);
  useEffect(() => {
    if (segmentWidth === 0) return;
    const target = index * segmentWidth;
    if (placedWidth.current !== segmentWidth) {
      placedWidth.current = segmentWidth;
      x.set(target);
    } else {
      x.set(withTiming(target, timingConfig(Timings.segmented, reduceMotion)));
    }
  }, [index, segmentWidth, reduceMotion, x]);

  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  const onLayout = (event: LayoutChangeEvent) => setTrackWidth(event.nativeEvent.layout.width);

  return (
    <View
      testID={testID}
      accessibilityRole={kind === 'tabs' ? 'tablist' : 'radiogroup'}
      accessibilityLabel={accessibilityLabel}
      onLayout={onLayout}
      style={[styles.track, { backgroundColor: p.tonal }, style]}
    >
      <Animated.View
        testID={testID ? `${testID}-thumb` : undefined}
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={[
          styles.thumb,
          { width: segmentWidth, opacity: segmentWidth > 0 ? 1 : 0, backgroundColor: p.surface },
          theme.shadows.thumb,
          thumbStyle,
        ]}
      />
      {options.map((option) => (
        <Segment
          key={option.value}
          option={option}
          kind={kind}
          selected={option.value === value}
          reduceMotion={reduceMotion}
          onPress={() => {
            if (option.value !== value) onChange(option.value);
          }}
        />
      ))}
    </View>
  );
}

function Segment<T extends string>({
  option,
  kind,
  selected,
  reduceMotion,
  onPress,
}: {
  option: SegmentOption<T>;
  kind: SegmentedKind;
  selected: boolean;
  reduceMotion: boolean;
  onPress: () => void;
}) {
  const { ink, muted } = useTheme().palette;
  const selection = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    selection.set(withTiming(selected ? 1 : 0, timingConfig(Timings.color, reduceMotion)));
  }, [selected, reduceMotion, selection]);
  const labelStyle = useAnimatedStyle(() => ({ color: mixColor(selection.get(), muted, ink) }));
  const slop = touchSlop(SEGMENT_HEIGHT);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={kind === 'tabs' ? 'tab' : 'radio'}
      accessibilityLabel={option.accessibilityLabel ?? option.label}
      accessibilityState={kind === 'tabs' ? { selected } : { checked: selected }}
      hitSlop={slop > 0 ? { top: slop, bottom: slop } : undefined}
      style={styles.segment}
    >
      <Animated.Text numberOfLines={1} style={[selected ? TypeScale.tabLabel : TypeScale.chip, labelStyle]}>
        {option.label}
      </Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    height: TRACK_HEIGHT,
    borderRadius: pillRadius(TRACK_HEIGHT),
    padding: INSET,
  },
  thumb: {
    position: 'absolute',
    top: INSET,
    left: INSET,
    height: SEGMENT_HEIGHT,
    borderRadius: pillRadius(SEGMENT_HEIGHT),
  },
  segment: {
    flex: 1,
    height: SEGMENT_HEIGHT,
    borderRadius: pillRadius(SEGMENT_HEIGHT),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
});
