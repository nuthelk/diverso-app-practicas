import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatShortDate, LONG_MONTH_NAMES, todayInBogota } from '@/core';
import { BottomActionBar, Button, IconButton, Text } from '@/ui/components';
import { BottomSheet } from '@/ui/components/motion';
import { manropeFamily, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

const WEEKDAYS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
/** Celda de 44 (el mínimo táctil) con el círculo de 40 del día. */
const CELL_HEIGHT = 44;
const DAY_CIRCLE = 40;

const dateOnly = (f: Date) => new Date(f.getFullYear(), f.getMonth(), f.getDate());
const firstOfMonth = (f: Date) => new Date(f.getFullYear(), f.getMonth(), 1);
const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const dayType = (weight: '600' | '800'): TypeStyle => ({ fontSize: 15, fontFamily: manropeFamily(weight), letterSpacing: 0 });

export interface DatePickerProps {
  visible: boolean;
  initialDate: Date;
  firstDate: Date;
  lastDate: Date;
  onPick: (date: Date) => void;
  onClose: () => void;
}

/**
 * Calendario de «Fecha del plan» en su propia hoja (sobre la de Filtros, con la curva de «Elige la
 * fecha»): un mes con sus flechas, los días entre [firstDate] y [lastDate] (inclusive) y el elegido
 * en la marca, hoy (el día de Bogotá, no el del teléfono) con borde. «Aceptar» devuelve el día (medianoche local); «Cancelar», el velo o
 * atrás, nada. Al abrir vuelve a [initialDate].
 */
export function DatePicker({ visible, initialDate, firstDate, lastDate, onPick, onClose }: DatePickerProps) {
  const p = useTheme().palette;
  const [picked, setPicked] = useState(() => dateOnly(initialDate));
  const [month, setMonth] = useState(() => firstOfMonth(initialDate));
  // Al abrir de nuevo arranca en [initialDate] (estado derivado: en el mismo render que lo abre).
  const [shownVisible, setShownVisible] = useState(visible);
  if (visible !== shownVisible) {
    setShownVisible(visible);
    if (visible) {
      setPicked(dateOnly(initialDate));
      setMonth(firstOfMonth(initialDate));
    }
  }

  const minDay = dateOnly(firstDate);
  const maxDay = dateOnly(lastDate);
  const today = todayInBogota();
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array.from({ length: month.getDay() }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1)),
  ];
  const canGoBack = new Date(month.getFullYear(), month.getMonth(), 0) >= minDay;
  const canGoForward = new Date(month.getFullYear(), month.getMonth() + 1, 1) <= maxDay;
  const moveMonth = (delta: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Seleccionar fecha"
      subtitle={formatShortDate(picked)}
      motion="dateSheet"
      dismissLabel="Cancelar"
      testID="date-picker"
      footer={
        <BottomActionBar style={styles.footer}>
          <Button variant="outline" size="medium" label="Cancelar" onPress={onClose} style={styles.cancel} />
          <Button size="medium" label="Aceptar" onPress={() => onPick(picked)} style={styles.accept} />
        </BottomActionBar>
      }
    >
      <View>
        <View style={styles.month}>
          <Text height={null} style={[TypeScale.subtitle, styles.monthName, { color: p.ink }]}>
            {`${LONG_MONTH_NAMES[month.getMonth()]} de ${month.getFullYear()}`}
          </Text>
          <IconButton icon="chevron-left" accessibilityLabel="Mes anterior" size={40} disabled={!canGoBack} onPress={() => moveMonth(-1)} />
          <IconButton icon="chevron-right" accessibilityLabel="Mes siguiente" size={40} disabled={!canGoForward} onPress={() => moveMonth(1)} />
        </View>
        <View style={styles.row} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {WEEKDAYS.map((d, i) => (
            <Text key={i} height={null} style={[TypeScale.caption, styles.weekday, { color: p.muted }]}>
              {d}
            </Text>
          ))}
        </View>
        <View style={styles.days}>
          {cells.map((day, i) => {
            if (!day) return <View key={`blank-${i}`} style={styles.cell} />;
            const enabled = day >= minDay && day <= maxDay;
            const isSelected = isSameDay(day, picked);
            const isToday = isSameDay(day, today);
            return (
              <Pressable
                key={day.getDate()}
                disabled={!enabled}
                onPress={() => setPicked(day)}
                accessibilityRole="button"
                accessibilityLabel={formatShortDate(day)}
                accessibilityState={{ disabled: !enabled, selected: isSelected }}
                style={styles.cell}
              >
                <View
                  style={[
                    styles.circle,
                    isSelected ? { backgroundColor: p.brand } : isToday ? { borderWidth: 1.5, borderColor: p.brand } : null,
                    enabled ? null : styles.disabled,
                  ]}
                >
                  <Text
                    height={null}
                    style={[dayType(isSelected ? '800' : '600'), { color: isSelected ? p.onBrand : isToday ? p.brand : p.ink }]}
                  >
                    {String(day.getDate())}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', gap: 10 },
  cancel: { flex: 1 },
  accept: { flex: 1.4 },
  month: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 6 },
  monthName: { flex: 1 },
  row: { flexDirection: 'row' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', paddingVertical: 8 },
  days: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: CELL_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  circle: { width: DAY_CIRCLE, height: DAY_CIRCLE, borderRadius: DAY_CIRCLE / 2, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.4 },
});
