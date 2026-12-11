import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import {
  birthDateYears,
  formatBirthDate,
  isSameDay,
  isValidBirthDate,
  localDate,
  LONG_MONTH_NAMES,
  parseBirthDate,
} from '@/core';
import { monthCells } from '@/core/utils/calendar';
import { Icon, IconButton, Text } from '@/ui/components';
import { BottomSheet } from '@/ui/components/motion';
import { manropeFamily, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

type Step = 'year' | 'month' | 'day';

/** Dónde está la persona: el paso y lo que ya eligió (el mes va de 1 a 12). */
interface Position {
  step: Step;
  year: number | null;
  month: number | null;
}

const WEEKDAYS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
/** Los años y los meses se eligen en una cuadrícula de 4 y de 3 columnas. */
const YEAR_COLUMNS = 4;
const MONTH_COLUMNS = 3;
const OPTION_HEIGHT = 48;
/** Se ven 5 filas de años; el resto se desplaza (son más de cien). */
const YEAR_VIEWPORT = OPTION_HEIGHT * 5;
/** Sin fecha en el campo, la lista de años arranca cerca de esta edad. */
const DEFAULT_AGE = 30;
/** Celda de 44 (el mínimo táctil) con el círculo de 40 del día, como el calendario de «Fecha del plan». */
const DAY_HEIGHT = 44;
const DAY_CIRCLE = 40;
const DISABLED_OPACITY = 0.4;

const optionType = (weight: '600' | '800'): TypeStyle => ({ fontSize: 15, fontFamily: manropeFamily(weight), letterSpacing: 0 });

const STEP_PROMPT: Record<Step, string> = { year: 'Elige el año', month: 'Elige el mes', day: 'Elige el día' };

/** Con una fecha válida en el campo, abre en el día de ese mes; si no, en el año. */
function startPosition(value: string, now: Date): Position {
  const parsed = parseBirthDate(value, now);
  if (!parsed.ok) return { step: 'year', year: null, month: null };
  return { step: 'day', year: parsed.date.getFullYear(), month: parsed.date.getMonth() + 1 };
}

export interface BirthDateSheetProps {
  visible: boolean;
  /** Lo que hay en el campo (`DD/MM/AAAA`): si ya es una fecha válida, la hoja abre en su mes con el día marcado. */
  value: string;
  /** Recibe la fecha elegida escrita como `DD/MM/AAAA`: la misma función con que se escribe en el campo. */
  onChangeText: (text: string) => void;
  onClose: () => void;
}

/**
 * Calendario de la fecha de nacimiento, en una hoja inferior (`BottomSheet`, con su curva y su
 * reduce motion): primero el año (del de hoy al más viejo que acepta `isValidBirthDate`), luego el mes
 * y por último el día en una cuadrícula con la semana desde el domingo. Arriba, el mes y el año
 * elegidos llevan de vuelta al paso anterior. Los meses y los días que `isValidBirthDate` rechaza
 * (futuros) se ven apagados y no se pueden tocar. Elegir un día escribe `DD/MM/AAAA` y cierra la hoja;
 * «Cerrar», el velo o atrás la cierran sin tocar el campo. Al abrir vuelve a empezar desde [value].
 */
export function BirthDateSheet({ visible, value, onChangeText, onClose }: BirthDateSheetProps) {
  const now = new Date();
  const [position, setPosition] = useState(() => startPosition(value, now));
  // Al abrir de nuevo arranca desde el campo (estado derivado: en el mismo render que la abre).
  const [shownVisible, setShownVisible] = useState(visible);
  if (visible !== shownVisible) {
    setShownVisible(visible);
    if (visible) setPosition(startPosition(value, now));
  }

  const { step, year, month } = position;
  const written = parseBirthDate(value, now);
  const pickYear = (picked: number) => setPosition({ step: 'month', year: picked, month: null });
  const pickMonth = (picked: number) => setPosition({ step: 'day', year, month: picked });
  const pickDay = (date: Date) => {
    onChangeText(formatBirthDate(date));
    onClose();
  };

  return (
    <BottomSheet
      testID="birth-date-sheet"
      visible={visible}
      onClose={onClose}
      title="Fecha de nacimiento"
      subtitle={STEP_PROMPT[step]}
      dismissLabel="Cerrar sin cambiar la fecha"
      motion="dateSheet"
      headerAction={<IconButton icon="x" accessibilityLabel="Cerrar" onPress={onClose} />}
    >
      {step === 'year' ? (
        <YearList years={birthDateYears(now)} selected={year} onPick={pickYear} />
      ) : year === null ? null : (
        <View>
          {step === 'month' ? (
            <>
              <PositionHeader text={String(year)} label={`${year}, cambiar el año`} onPress={() => setPosition({ step: 'year', year, month })} />
              <MonthGrid year={year} selected={month} now={now} onPick={pickMonth} />
            </>
          ) : month === null ? null : (
            <>
              <PositionHeader
                text={`${LONG_MONTH_NAMES[month - 1]} de ${year}`}
                label={`${LONG_MONTH_NAMES[month - 1]} de ${year}, cambiar el mes`}
                onPress={() => setPosition({ step: 'month', year, month })}
              />
              <DayGrid year={year} month={month} selected={written.ok ? written.date : null} now={now} onPick={pickDay} />
            </>
          )}
        </View>
      )}
    </BottomSheet>
  );
}

/** El contexto elegido («marzo de 1996»): al tocarlo se vuelve al paso anterior. */
function PositionHeader({ text, label, onPress }: { text: string; label: string; onPress: () => void }) {
  const p = useTheme().palette;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.header}>
      <Text height={null} style={[TypeScale.subtitle, { color: p.ink }]}>
        {text}
      </Text>
      <Icon name="chevron-down" size={20} color={p.muted} />
    </Pressable>
  );
}

/**
 * Los años en una cuadrícula con su propio scroll (son más de cien): sin año elegido arranca cerca de
 * [DEFAULT_AGE] años atrás; con uno (al volver desde el mes), en ese.
 */
function YearList({ years, selected, onPick }: { years: readonly number[]; selected: number | null; onPick: (year: number) => void }) {
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const focused = selected ?? years[0]! - DEFAULT_AGE;
  const scrollToFocused = () => {
    const row = Math.floor(Math.max(0, years.indexOf(focused)) / YEAR_COLUMNS);
    list.current?.scrollTo({ y: Math.max(0, row - 1) * OPTION_HEIGHT, animated: false });
  };
  return (
    <ScrollView
      ref={list}
      testID="birth-date-years"
      nestedScrollEnabled
      onContentSizeChange={scrollToFocused}
      style={{ height: YEAR_VIEWPORT }}
      contentContainerStyle={styles.grid}
    >
      {years.map((year) => (
        <Option
          key={year}
          text={String(year)}
          label={String(year)}
          columns={YEAR_COLUMNS}
          selected={year === selected}
          onPress={() => onPick(year)}
        />
      ))}
    </ScrollView>
  );
}

/** Los 12 meses de [year]; los que aún no llegan (según `isValidBirthDate`) quedan apagados. */
function MonthGrid({ year, selected, now, onPick }: { year: number; selected: number | null; now: Date; onPick: (month: number) => void }) {
  return (
    <View style={styles.grid}>
      {LONG_MONTH_NAMES.map((name, index) => (
        <Option
          key={name}
          text={name}
          label={`${name} de ${year}`}
          columns={MONTH_COLUMNS}
          selected={index + 1 === selected}
          disabled={!isValidBirthDate(localDate(year, index + 1, 1), now)}
          onPress={() => onPick(index + 1)}
        />
      ))}
    </View>
  );
}

/** Una opción de la cuadrícula de años o de meses: caja con borde, y con el borde y el tinte de la marca si es la elegida. */
function Option({
  text,
  label,
  columns,
  selected,
  disabled = false,
  onPress,
}: {
  text: string;
  label: string;
  columns: number;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const p = useTheme().palette;
  return (
    <View style={{ width: `${100 / columns}%`, padding: 4 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected, disabled }}
        disabled={disabled}
        onPress={onPress}
        style={[
          styles.option,
          selected
            ? { borderWidth: 2, borderColor: p.brand, backgroundColor: p.selectedTint }
            : { borderWidth: 1.5, borderColor: p.border, backgroundColor: p.surface },
          disabled ? { opacity: DISABLED_OPACITY } : null,
        ]}
      >
        <Text height={null} style={[optionType(selected ? '800' : '600'), { color: selected ? p.brand : p.ink }]}>
          {text}
        </Text>
      </Pressable>
    </View>
  );
}

/** El mes en una cuadrícula con los días de la semana arriba; los días que `isValidBirthDate` rechaza quedan apagados. */
function DayGrid({ year, month, selected, now, onPick }: { year: number; month: number; selected: Date | null; now: Date; onPick: (date: Date) => void }) {
  const p = useTheme().palette;
  return (
    <View>
      <View
        testID="birth-date-weekdays"
        style={styles.row}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {WEEKDAYS.map((weekday, i) => (
          <Text key={i} height={null} style={[TypeScale.caption, styles.weekday, { color: p.muted }]}>
            {weekday}
          </Text>
        ))}
      </View>
      <View style={styles.row}>
        {monthCells(year, month).map((day, i) => {
          if (day === null) return <View key={`blank-${i}`} testID="birth-date-blank" style={styles.day} />;
          const date = localDate(year, month, day);
          const enabled = isValidBirthDate(date, now);
          const isSelected = selected !== null && isSameDay(date, selected);
          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={`${day} de ${LONG_MONTH_NAMES[month - 1]} de ${year}`}
              accessibilityState={{ selected: isSelected, disabled: !enabled }}
              disabled={!enabled}
              onPress={() => onPick(date)}
              style={styles.day}
            >
              <View style={[styles.circle, isSelected ? { backgroundColor: p.brand } : null, enabled ? null : { opacity: DISABLED_OPACITY }]}>
                <Text height={null} style={[optionType(isSelected ? '800' : '600'), { color: isSelected ? p.onBrand : p.ink }]}>
                  {String(day)}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 44, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  option: { height: OPTION_HEIGHT - 8, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', paddingVertical: 8 },
  day: { width: `${100 / 7}%`, height: DAY_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  circle: { width: DAY_CIRCLE, height: DAY_CIRCLE, borderRadius: DAY_CIRCLE / 2, alignItems: 'center', justifyContent: 'center' },
});
