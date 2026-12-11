import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PlanDate } from '@/core';
import { Button, Icon, StatusPill, Text } from '@/ui/components';
import { BottomSheet, PressableScale } from '@/ui/components/motion';
import { manropeFamily, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import type { DateMonthGroup, DateOption } from '../model/date-options';

/** `max-height: 640px` del mockup (y nunca más que la ventana menos la barra de estado y 24 de velo). */
const MAX_HEIGHT = 640;
const TOP_CLEARANCE = 24;
/** Aire bajo el botón: 12 + máx(12, zona segura) (los 24 del mockup sin zona segura). */
const FOOTER_AIR = 12;
/** Una agotada se ve, apagada, y no se puede elegir. */
const SOLD_OUT_OPACITY = 0.5;

/** 19/800/22: el número de la caja de fecha. */
export const dateBoxDayType: TypeStyle = { fontSize: 19, fontFamily: manropeFamily('800'), lineHeight: 22, letterSpacing: 0 };
const longType: TypeStyle = { fontSize: 15, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const monthType: TypeStyle = { fontSize: 13, fontFamily: manropeFamily('800'), letterSpacing: 0 };

export interface DateSheetProps {
  visible: boolean;
  groups: readonly DateMonthGroup[];
  /** La marcada (la elegida mientras no se marque otra). */
  pendingId: string | null;
  /** «Mantener esta fecha» o «Elegir domingo 29 de noviembre». */
  confirmLabel: string;
  onPick: (planDate: PlanDate) => void;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * «Elige la fecha» (`FinalPlan`): hoja con la curva `dateSheet` (460 ms `(.3,1.12,.5,1)`), las
 * salidas agrupadas por mes (cada mes es un `radiogroup`) y el botón fijo abajo. Cada salida es un
 * `radio`: caja de 44 × 48 con el día de la semana y el número, la fecha larga, la píldora de cupos
 * («22 cupos», «Últimos 8 cupos» en ámbar, «Agotado») y el círculo de la derecha; la marcada lleva
 * borde de 2 de la marca y el tinte `selectedTint`. Las agotadas se ven a .5 y están deshabilitadas.
 * No guarda estado: la pendiente y el confirmar los maneja el view model.
 */
export function DateSheet({ visible, groups, pendingId, confirmLabel, onPick, onConfirm, onClose }: DateSheetProps) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  return (
    <BottomSheet
      testID="date-sheet"
      visible={visible}
      onClose={onClose}
      title="Elige la fecha"
      subtitle="Salidas disponibles de este plan, con sus cupos"
      dismissLabel="Cerrar sin cambiar la fecha"
      motion="dateSheet"
      maxHeight={Math.min(MAX_HEIGHT, window.height - insets.top - TOP_CLEARANCE)}
      footer={
        <View style={[styles.footer, { paddingBottom: FOOTER_AIR + Math.max(FOOTER_AIR, insets.bottom) }]}>
          <Button testID="date-sheet-confirm" label={confirmLabel} onPress={onConfirm} />
        </View>
      }
    >
      {groups.map((group) => (
        <MonthGroup key={group.key} group={group} pendingId={pendingId} onPick={onPick} />
      ))}
    </BottomSheet>
  );
}

function MonthGroup({ group, pendingId, onPick }: { group: DateMonthGroup; pendingId: string | null; onPick: (planDate: PlanDate) => void }) {
  const p = useTheme().palette;
  return (
    // Sin `accessible`: en iOS agruparía a sus hijos y VoiceOver no llegaría a cada salida (L6).
    <View testID={`date-group-${group.key}`} accessibilityRole="radiogroup" accessibilityLabel={group.label} style={styles.group}>
      <Text height={null} importantForAccessibility="no" style={[monthType, styles.monthLabel, { color: p.muted }]}>
        {group.label}
      </Text>
      {group.options.map((option) => (
        <DateRow key={option.date.id} option={option} checked={option.date.id === pendingId} onPick={onPick} />
      ))}
    </View>
  );
}

function DateRow({ option, checked, onPick }: { option: DateOption; checked: boolean; onPick: (planDate: PlanDate) => void }) {
  const p = useTheme().palette;
  const disabled = !option.selectable;
  return (
    <PressableScale
      testID={`date-option-${option.date.id}`}
      onPress={() => onPick(option.date)}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityLabel={`${option.longLabel}, ${option.spotsLabel}`}
      accessibilityState={{ checked, disabled }}
      style={[
        styles.row,
        checked
          ? { borderWidth: 2, borderColor: p.brand, backgroundColor: p.selectedTint }
          : { borderWidth: 1.5, borderColor: p.border, backgroundColor: p.surface },
        disabled ? { opacity: SOLD_OUT_OPACITY } : null,
      ]}
    >
      <View testID="date-box" style={[styles.box, { backgroundColor: checked ? p.brand : p.background }]}>
        <Text height={null} style={[TypeScale.dateBoxSmall, { color: checked ? p.onBrand : p.ink }]}>
          {option.weekday}
        </Text>
        <Text height={null} style={[dateBoxDayType, { color: checked ? p.onBrand : p.ink }]}>
          {option.day}
        </Text>
      </View>
      <View style={styles.texts}>
        <Text height={null} numberOfLines={1} style={[longType, { color: p.ink }]}>
          {option.longLabel}
        </Text>
        <StatusPill tone={option.tone} size="small" label={option.spotsLabel} />
      </View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.radio, checked ? { backgroundColor: p.brand } : { borderWidth: 2, borderColor: p.outline, backgroundColor: p.surface }]}
      >
        {checked ? <Icon testID="date-radio-check" name="check" size={14} color={p.onBrand} /> : null}
      </View>
    </PressableScale>
  );
}

const RADIO = 24;

const styles = StyleSheet.create({
  footer: { paddingHorizontal: 20 },
  group: { gap: 8 },
  monthLabel: { paddingHorizontal: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 10,
    paddingBottom: 10,
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: 18,
  },
  box: { width: 44, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, minWidth: 0, gap: 3 },
  radio: { width: RADIO, height: RADIO, borderRadius: RADIO / 2, alignItems: 'center', justifyContent: 'center' },
});
