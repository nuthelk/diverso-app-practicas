import { useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

import { useTheme } from '@/ui/theme';

/** Alto táctil (44, el mínimo), pista de 6 y pulgar de 24 (el `accent-color` del `range` del mockup). */
const HEIGHT = 44;
const THUMB = 24;
const TRACK = 6;
const THUMB_RING = 3;

/**
 * Deslizador de precio con divisiones (React Native no trae uno y no se suma una dependencia): pista
 * `tonal` con la parte elegida en la marca y pulgar de la marca con anillo `surface`. Se toca, se
 * arrastra o se ajusta con lectores de pantalla (rol `adjustable`: subir/bajar una división). El
 * valor y los extremos los escribe quien lo usa (`FinalFiltros`: arriba a la derecha y debajo).
 */
export function PriceSlider({
  value,
  min,
  max,
  divisions,
  label,
  onChange,
  accessibilityLabel,
}: {
  value: number;
  min: number;
  max: number;
  divisions: number;
  /** Texto del valor para el lector de pantalla («$ 300.000», «Sin límite»). */
  label: (value: number) => string;
  onChange: (value: number) => void;
  accessibilityLabel: string;
}) {
  const theme = useTheme();
  const p = theme.palette;
  const [width, setWidth] = useState(0);
  const step = (max - min) / divisions;
  const fraction = Math.min(Math.max((value - min) / (max - min), 0), 1);
  const usableWidth = Math.max(width - THUMB, 0);
  const x = THUMB / 2 + fraction * usableWidth;
  const latestValue = useRef(value);
  latestValue.current = value;

  const adjustTo = (v: number) => {
    const rounded = Math.min(Math.max(min + Math.round((v - min) / step) * step, min), max);
    if (rounded !== latestValue.current) onChange(rounded);
  };
  const fromTouch = (e: GestureResponderEvent) => {
    if (usableWidth <= 0) return;
    const f = Math.min(Math.max((e.nativeEvent.locationX - THUMB / 2) / usableWidth, 0), 1);
    adjustTo(min + f * (max - min));
  };

  return (
    <View
      testID="price-slider"
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min, max, now: value, text: label(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment') adjustTo(latestValue.current + step);
        if (e.nativeEvent.actionName === 'decrement') adjustTo(latestValue.current - step);
      }}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={fromTouch}
      onResponderMove={fromTouch}
      style={styles.box}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View testID="price-slider-track" style={[styles.track, { left: THUMB / 2, right: THUMB / 2, backgroundColor: p.tonal }]} />
        <View
          testID="price-slider-fill"
          style={[styles.track, { left: THUMB / 2, width: Math.max(x - THUMB / 2, 0), backgroundColor: p.brand }]}
        />
        <View
          testID="price-slider-thumb"
          // Solo la sombra: en oscuro el token trae además un borde, que pisaría el anillo.
          style={[styles.thumb, { left: x - THUMB / 2, backgroundColor: p.brand, borderColor: p.surface, boxShadow: theme.shadows.thumb.boxShadow }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { height: HEIGHT, justifyContent: 'center' },
  track: { position: 'absolute', top: (HEIGHT - TRACK) / 2, height: TRACK, borderRadius: TRACK / 2 },
  thumb: {
    position: 'absolute',
    top: (HEIGHT - THUMB) / 2,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: THUMB_RING,
  },
});
