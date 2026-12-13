import { useEffect, useRef } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';

import type { Plan, PlanDate } from '@/core';
import { BottomActionBar, Button, Icon, Text } from '@/ui/components';
import { mixColor, PressableScale } from '@/ui/components/motion';
import { cardPrice } from '@/ui/components/plan';
import { linkStyle, manropeFamily, timingConfig, Timings, TypeScale, useReduceMotion, useTheme, type TypeStyle } from '@/ui/theme';

import { dateOption } from '../model/date-options';
import { dateBoxDayType } from './DateSheet';

/** El destello se queda este rato antes de volver (`setTimeout(…, 700)` del mockup menos los 600 de ida). */
export const DATE_FLASH_HOLD = 100;

const extraBold = (fontSize: number, lineHeight?: number): TypeStyle => ({
  fontSize,
  fontFamily: manropeFamily('800'),
  ...(lineHeight === undefined ? null : { lineHeight }),
  letterSpacing: 0,
});
const labelType: TypeStyle = { fontSize: 12, fontFamily: manropeFamily('700'), letterSpacing: 0 };
const priceType = extraBold(24, 28);

export interface BookingBarProps {
  plan: Plan;
  /** Null cuando no hay ninguna salida reservable. */
  selectedDate: PlanDate | null;
  /** «Cambiar»: abre «Elige la fecha». */
  onChangeDate: () => void;
  onBook: (planDate: PlanDate) => void;
  onSeeOtherPlans: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
}

/**
 * Barra de la ficha (`FinalPlan`): el botón «Fecha elegida» (caja mes/día, fecha larga, cupos en la
 * tinta secundaria o en ámbar si quedan pocos, «Cambiar») y abajo el precio «por persona, precio final» con
 * «Reservar y pagar» (siempre se cobra el total). No guarda estado (la fecha la maneja el view model).
 * Va DEBAJO del scroll, no encima (el final del contenido no queda tapado) y respeta la barra de
 * gestos. Sin salidas reservables avisa y ofrece «Ver otros planes».
 */
export function BookingBar({ plan, selectedDate, onChangeDate, onBook, onSeeOtherPlans, onLayout }: BookingBarProps) {
  const p = useTheme().palette;

  if (selectedDate === null) {
    return (
      <BottomActionBar testID="booking-bar" style={styles.noDates} onLayout={onLayout}>
        <Icon name="calendar" size={20} color={p.muted} />
        <Text height={null} style={[TypeScale.label, styles.flex, { color: p.ink }]}>
          Sin fechas disponibles por ahora
        </Text>
        {/* Se encoge: en celulares angostos o con letra grande parte su texto en vez de desbordar. */}
        <Button variant="text" label="Ver otros planes" onPress={onSeeOtherPlans} style={styles.shrinkable} />
      </BottomActionBar>
    );
  }

  return (
    <BottomActionBar testID="booking-bar" style={styles.column} onLayout={onLayout}>
      <ChosenDateButton date={selectedDate} onPress={onChangeDate} />
      <View style={styles.priceRow}>
        <View style={styles.price}>
          <Text height={null} numberOfLines={1} style={[priceType, { color: p.ink }]}>
            {cardPrice(plan.priceCop)}
          </Text>
          <Text height={null} style={[TypeScale.caption, { color: p.muted }]}>
            por persona, precio final
          </Text>
        </View>
        <Button label="Reservar y pagar" onPress={() => onBook(selectedDate)} style={styles.book} />
      </View>
    </BottomActionBar>
  );
}

/**
 * «Fecha elegida»: abre la hoja. Cuando la fecha cambia, el fondo pasa a `tonal` en 600 ms `ease-out`,
 * se queda 100 ms y vuelve igual (el `flash` del mockup). Con reduce motion no destella: el texto
 * nuevo ya dice que cambió.
 */
function ChosenDateButton({ date, onPress }: { date: PlanDate; onPress: () => void }) {
  const p = useTheme().palette;
  const reduceMotion = useReduceMotion();
  const option = dateOption(date);
  const flash = useSharedValue(0);
  const shownId = useRef(date.id);

  useEffect(() => {
    if (shownId.current === date.id) return;
    shownId.current = date.id;
    if (reduceMotion) return;
    const timing = timingConfig(Timings.dateFlash, false);
    flash.set(withSequence(withTiming(1, timing), withDelay(DATE_FLASH_HOLD, withTiming(0, timing))));
  }, [date.id, reduceMotion, flash]);

  const { surface, tonal } = p;
  const flashStyle = useAnimatedStyle(() => ({ backgroundColor: mixColor(flash.get(), surface, tonal) }));

  return (
    <PressableScale
      testID="chosen-date"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Fecha elegida: ${option.longLabel}, ${option.spotsLabel}`}
      accessibilityHint="Abre «Elige la fecha»"
      style={[styles.dateButton, { borderColor: p.borderStrong }, flashStyle]}
    >
      <View style={[styles.box, { backgroundColor: p.inverse }]}>
        <Text height={null} style={[TypeScale.dateBoxSmall, { color: p.onInverse }]}>
          {option.month}
        </Text>
        <Text height={null} style={[dateBoxDayType, { color: p.onInverse }]}>
          {option.day}
        </Text>
      </View>
      <View style={styles.dateTexts}>
        <Text height={null} style={[labelType, { color: p.muted }]}>
          Fecha elegida
        </Text>
        {/* Hasta 2 líneas: a 360 de ancho «Domingo 29 de noviembre» no cabe en una. */}
        <Text height={null} numberOfLines={2} style={[extraBold(15), { color: p.ink }]}>
          {option.longLabel}
        </Text>
        <Text height={null} style={[extraBold(12), { color: option.tone === 'fewSpots' ? p.onWarning : p.inkSecondary }]}>
          {option.spotsLabel}
        </Text>
      </View>
      <Text height={null} style={[extraBold(14), linkStyle(p)]}>
        Cambiar
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrinkable: { flexShrink: 1 },
  column: { gap: 12 },
  noDates: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  // Si el precio y el botón no caben juntos (celular angosto, letra grande), el botón baja a su propia
  // línea y la llena, en vez de cortar el precio. Juntos, el precio se queda con casi todo lo que sobra
  // (999 a 1) y el botón conserva su ancho, a la derecha.
  priceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  price: { flexGrow: 999, flexShrink: 1 },
  book: { flexGrow: 1, flexShrink: 1, paddingHorizontal: 32 },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 10,
    paddingBottom: 10,
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: 18,
    borderWidth: 1.5,
  },
  box: { width: 44, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dateTexts: { flex: 1, minWidth: 0, gap: 2 },
});
