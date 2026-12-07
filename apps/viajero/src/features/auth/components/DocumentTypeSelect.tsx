import { useEffect } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { DocumentType, LABEL_DOCUMENT_TYPE, valuesOf } from '@/core';
import { Icon, Text } from '@/ui/components';
import { menuEntering } from '@/ui/components/motion';
import {
  manropeFamily,
  Radii,
  timingConfig,
  Timings,
  TypeScale,
  useTheme,
  type TimingToken,
  type TypeStyle,
} from '@/ui/theme';

/** El campo mide 60 (como los `Field` de `FinalDatos`) y el menú arranca 6 más abajo. */
const TRIGGER_HEIGHT = 60;
const MENU_TOP = TRIGGER_HEIGHT + 6;
/** Lo que el menú en línea baja del campo (el mismo hueco de 6 que el flotante). */
const MENU_GAP = 6;
/** Alto de las opciones de 48 con relleno 6: lo que el menú sobresale de la tarjeta lo deja la pantalla. */
export const documentMenuHeight = (typeCount: number) => 6 * 2 + typeCount * 48;

/** La flecha da media vuelta al abrir (`transition: transform 260ms var(--e)`). */
const CHEVRON_TURN: TimingToken = { duration: Timings.menu.duration, easing: 'emphasized' };

/** 16/600 del tipo elegido (el valor de un `Field`). */
const valueType: TypeStyle = { fontSize: 16, fontFamily: manropeFamily('600'), letterSpacing: 0 };
/** 15/600 de cada opción; 15/800 la elegida. */
const optionType = (selected: boolean): TypeStyle => ({
  fontSize: 15,
  fontFamily: manropeFamily(selected ? '800' : '600'),
  letterSpacing: 0,
});

/**
 * «Tipo de documento» de `FinalDatos`: un campo de 60 con el tipo elegido y la flecha, que abre un
 * menú con los [types] (el elegido en `selectedTint`, 800 y con el check de la marca). Por defecto es
 * flotante y se superpone a lo que sigue (por eso el contenedor sube su `zIndex` al abrirse); con
 * [inline] empuja el contenido en vez de flotar (los formularios de acompañantes del checkout, donde
 * un menú que sale de su tarjeta quedaría fuera del área táctil en Android). Con [error] el campo se
 * pinta en `danger` y el mensaje va debajo (también en la pista). Sin reduce motion entra con resorte
 * y la flecha gira; con él, aparece y la flecha cambia de una.
 */
export function DocumentTypeSelect({
  value,
  open,
  onToggle,
  onPick,
  reduceMotion,
  types = valuesOf(DocumentType),
  inline = false,
  error = null,
}: {
  value: DocumentType;
  open: boolean;
  onToggle: () => void;
  onPick: (type: DocumentType) => void;
  reduceMotion: boolean;
  types?: readonly DocumentType[];
  inline?: boolean;
  error?: string | null;
}) {
  const theme = useTheme();
  const p = theme.palette;
  const turn = useSharedValue(open ? 180 : 0);
  useEffect(() => {
    turn.set(withTiming(open ? 180 : 0, timingConfig(CHEVRON_TURN, reduceMotion)));
  }, [open, reduceMotion, turn]);
  const chevronStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));

  const label = LABEL_DOCUMENT_TYPE[value];
  return (
    <View testID="document-type-select" style={{ zIndex: open ? 5 : 0 }}>
      <Pressable
        testID="document-type-button"
        accessibilityRole="button"
        accessibilityLabel={`Tipo de documento: ${label}`}
        accessibilityHint={
          (error === null ? '' : `${error} `) + (open ? 'Cierra la lista de tipos de documento' : 'Abre la lista de tipos de documento')
        }
        accessibilityState={{ expanded: open }}
        onPress={() => {
          // El menú abre hacia abajo: con el teclado del celular arriba, tapaba las últimas opciones.
          Keyboard.dismiss();
          onToggle();
        }}
        style={[
          styles.trigger,
          { backgroundColor: p.background, borderColor: error !== null ? p.danger : open ? p.brand : 'transparent' },
        ]}
      >
        <View style={styles.column}>
          <Text
            height={null}
            numberOfLines={1}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[TypeScale.caption, { color: p.muted }]}
          >
            Tipo de documento
          </Text>
          <Text height={null} numberOfLines={1} style={[valueType, { color: p.ink }]}>
            {label}
          </Text>
        </View>
        <Animated.View testID="document-type-chevron" style={chevronStyle}>
          <Icon name="chevron-down" size={20} color={p.muted} />
        </Animated.View>
      </Pressable>
      {error !== null ? (
        <Text height={null} accessibilityLiveRegion="polite" style={[TypeScale.caption, styles.error, { color: p.danger }]}>
          {error}
        </Text>
      ) : null}
      {open ? (
        <Animated.View
          testID="document-type-menu"
          accessibilityRole="radiogroup"
          accessibilityLabel="Tipo de documento"
          entering={reduceMotion ? undefined : menuEntering}
          style={[inline ? styles.menuInline : styles.menu, { backgroundColor: p.surface }, theme.shadows.menu]}
        >
          {types.map((type) => {
            const selected = type === value;
            return (
              <Pressable
                key={type}
                testID={`document-type-option-${type}`}
                accessibilityRole="radio"
                accessibilityLabel={LABEL_DOCUMENT_TYPE[type]}
                accessibilityState={{ checked: selected }}
                onPress={() => onPick(type)}
                style={({ pressed }) => [
                  styles.option,
                  { backgroundColor: selected ? p.selectedTint : pressed ? p.background : 'transparent' },
                ]}
              >
                <Text height={null} style={[optionType(selected), styles.optionText, { color: p.ink }]}>
                  {LABEL_DOCUMENT_TYPE[type]}
                </Text>
                {selected ? <Icon name="check" size={18} color={p.brand} /> : null}
              </Pressable>
            );
          })}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  trigger: {
    height: TRIGGER_HEIGHT,
    borderRadius: Radii.field,
    borderWidth: 1.5,
    paddingLeft: 16,
    paddingRight: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  column: { flex: 1, minWidth: 0, gap: 1 },
  menu: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: MENU_TOP,
    padding: 6,
    borderRadius: 20,
    transformOrigin: 'top',
  },
  menuInline: { marginTop: MENU_GAP, padding: 6, borderRadius: 20, transformOrigin: 'top' },
  error: { marginTop: 6, paddingHorizontal: 4 },
  option: {
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  optionText: { flex: 1 },
});
