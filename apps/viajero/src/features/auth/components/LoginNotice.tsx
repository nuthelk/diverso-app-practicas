import { useEffect, useState } from 'react';
import { StyleSheet, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon, Text } from '@/ui/components';
import { manropeFamily, Radii, timingConfig, Timings, useReduceMotion, useTheme, type TypeStyle } from '@/ui/theme';

/**
 * Cuánto se queda el aviso: la tarjeta tarda ~1,1 s en entrar (380 ms de demora + 760 ms), así que
 * quedan casi 5 s a la vista para leer una frase corta.
 */
export const LOGIN_NOTICE_VISIBLE_MS = 6000;

/** El `gap` de la tarjeta del login: el aviso se lo come al recogerse para no dejar un hueco que salte. */
const CARD_GAP = 10;

/** 14/600/20, como el aviso de error de la tarjeta. */
const noticeType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('600'), lineHeight: 20, letterSpacing: 0 };

/**
 * Aviso de llegada al login (T8: «Eliminamos tu cuenta y tus datos personales.»), en una caja `tonal`
 * con el check, arriba de la tarjeta. Es temporal: a los [LOGIN_NOTICE_VISIBLE_MS] se recoge (alto y
 * opacidad a 0, con el `gap` de la tarjeta) para que los campos suban de a poco, y después se
 * desmonta. Con reduce motion se va de una. Quien usa lector de pantalla no depende de verlo: la
 * pantalla lo anuncia al montar.
 */
export function LoginNotice({ text }: { text: string }) {
  const p = useTheme().palette;
  const reduceMotion = useReduceMotion();
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);
  /** El alto natural de la caja, medido antes de empezar a recogerla. */
  const naturalHeight = useSharedValue(0);
  const progress = useSharedValue(1);

  useEffect(() => {
    const timer = setTimeout(() => setLeaving(true), LOGIN_NOTICE_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!leaving) return;
    progress.set(
      withTiming(0, timingConfig(Timings.noticeCollapse, reduceMotion), (finished) => {
        'worklet';
        if (finished) scheduleOnRN(setGone, true);
      }),
    );
  }, [leaving, reduceMotion, progress]);

  const onLayout = (event: LayoutChangeEvent) => {
    if (!leaving) naturalHeight.set(event.nativeEvent.layout.height);
  };

  const style = useAnimatedStyle(() => {
    const t = progress.get();
    if (t >= 1) return { opacity: 1 };
    return { opacity: t, height: naturalHeight.get() * t, marginBottom: -CARD_GAP * (1 - t) };
  });

  if (gone) return null;
  return (
    <Animated.View
      testID="login-notice"
      accessible
      accessibilityRole="alert"
      accessibilityLabel={text}
      onLayout={onLayout}
      style={[styles.notice, { backgroundColor: p.tonal }, style]}
    >
      <Icon name="check" size={20} color={p.onMint} />
      <Text height={null} style={[noticeType, styles.text, { color: p.onMint }]}>
        {text}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: Radii.field,
    overflow: 'hidden',
  },
  text: { flex: 1 },
});
