import { useRef, useState, type ComponentRef, type Ref } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { manropeFamily, Radii, TypeScale, useTheme, withAlpha, type TypeStyle } from '@/ui/theme';

import { Icon, type IconName } from './Icon';
import { IconButton } from './IconButton';
import { Text } from './Text';

/** Botón de ícono dentro del campo, a la derecha («Mostrar contraseña»). */
export interface FieldAction {
  icon: IconName;
  accessibilityLabel: string;
  onPress: () => void;
}

/**
 * - `filled`: caja `background` sin borde en reposo (registro, login, «Completa tus datos»).
 * - `outlined`: sin relleno y con borde `borderStrong` (la hoja «Editar perfil», sobre `surface`).
 */
export type FieldVariant = 'filled' | 'outlined';

/** El `TextInput` de un [Field] (lo que recibe `inputRef`). */
export type FieldInput = ComponentRef<typeof TextInput>;

export interface FieldProps
  extends Omit<
    TextInputProps,
    | 'style'
    | 'value'
    | 'onChangeText'
    | 'editable'
    | 'placeholder'
    | 'placeholderTextColor'
    | 'accessibilityLabel'
    | 'accessibilityHint'
    | 'testID'
  > {
  /** Placeholder en reposo y etiqueta de arriba al enfocar o con texto; también es el nombre accesible del campo. */
  label: string;
  variant?: FieldVariant;
  value: string;
  onChangeText: (text: string) => void;
  /** Ícono a la izquierda (registro y login). */
  icon?: IconName;
  /** Texto fijo antes del valor («+57»). */
  prefix?: string;
  action?: FieldAction;
  /** Con texto, el campo se pinta en error y el mensaje va debajo. */
  error?: string | null;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  /** De la caja del campo. */
  testID?: string;
  /** El `TextInput` de dentro, para pasar el foco al campo siguiente («siguiente» del teclado). */
  inputRef?: Ref<FieldInput>;
}

/** Borde de 1,5 px (transparente en reposo) para que el foco no mueva el contenido. */
const BORDER_WIDTH = 1.5;
/** 58 con ícono (registro y login), 60 sin él (`FinalDatos`). */
const HEIGHT_WITH_ICON = 58;
const HEIGHT = 60;

/** 16/600 del valor (`FinalRegistro`); el `TextInput` no pasa por `Text`: la familia va a mano. */
const valueType: TypeStyle = { fontSize: 16, fontFamily: manropeFamily('600'), letterSpacing: 0 };

/**
 * Campo Niebla: caja de radio 18 con etiqueta flotante. En reposo (vacío y sin foco) la etiqueta es
 * el placeholder 16/600 y no hay prefijo; al enfocar o con texto, pasa arriba como 12/600, aparece
 * el prefijo y el valor 16/600 queda abajo con el espacio libre para escribir. La caja no cambia de
 * alto. Relleno (`background`) o contorneado (`borderStrong`, `FinalPerfil`). Foco: borde `brand` y
 * halo de 3 px al 16 %; el relleno pasa a `surface` (`FinalDatos`). Con error, todo en `danger` y el
 * mensaje debajo (también como pista del campo). Toda la caja enfoca.
 * No admite `placeholder`: el ejemplo de formato no va en el campo.
 */
export function Field({
  label,
  variant = 'filled',
  value,
  onChangeText,
  icon,
  prefix,
  action,
  error,
  disabled = false,
  style,
  testID,
  inputRef: externalRef,
  onFocus,
  onBlur,
  ...rest
}: FieldProps) {
  const theme = useTheme();
  const p = theme.palette;
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<FieldInput | null>(null);
  const setInputRef = (node: FieldInput | null) => {
    inputRef.current = node;
    if (typeof externalRef === 'function') externalRef(node);
    else if (externalRef) externalRef.current = node;
  };
  const floated = focused || value !== '';
  const hasError = !!error;
  const accent = hasError ? p.danger : p.brand;
  const halo = hasError ? { boxShadow: `0 0 0 3px ${withAlpha(p.danger, 0.16)}` } : theme.shadows.focusRing;
  const outlined = variant === 'outlined';
  const restingBorder = outlined ? p.borderStrong : 'transparent';
  const background = outlined ? 'transparent' : focused ? p.surface : p.background;
  return (
    <View style={style}>
      <Pressable
        testID={testID}
        accessible={false}
        disabled={disabled}
        onPress={() => inputRef.current?.focus()}
        style={[
          styles.box,
          {
            height: icon ? HEIGHT_WITH_ICON : HEIGHT,
            paddingRight: action ? 6 : 16,
            backgroundColor: background,
            borderColor: hasError || focused ? accent : restingBorder,
            opacity: disabled ? 0.5 : 1,
          },
          focused ? halo : null,
        ]}
      >
        {icon ? <Icon name={icon} size={20} color={p.muted} /> : null}
        <View style={styles.column}>
          {floated ? (
            <Text
              height={null}
              numberOfLines={1}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[TypeScale.caption, { color: p.muted }]}
            >
              {label}
            </Text>
          ) : null}
          <View style={styles.valueRow}>
            {floated && prefix ? (
              <Text
                height={null}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={[valueType, { color: p.muted }]}
              >
                {prefix}
              </Text>
            ) : null}
            <TextInput
              {...rest}
              ref={setInputRef}
              value={value}
              onChangeText={onChangeText}
              editable={!disabled}
              accessibilityLabel={label}
              accessibilityHint={error ?? undefined}
              placeholder={floated ? undefined : label}
              placeholderTextColor={p.muted}
              cursorColor={accent}
              selectionColor={accent}
              onFocus={(e) => {
                setFocused(true);
                onFocus?.(e);
              }}
              onBlur={(e) => {
                setFocused(false);
                onBlur?.(e);
              }}
              style={[styles.input, valueType, { color: p.ink }]}
            />
          </View>
        </View>
        {action ? (
          <IconButton
            variant="plain"
            icon={action.icon}
            accessibilityLabel={action.accessibilityLabel}
            onPress={action.onPress}
            disabled={disabled}
          />
        ) : null}
      </Pressable>
      {hasError ? (
        <Text height={null} accessibilityLiveRegion="polite" style={[TypeScale.caption, styles.error, { color: p.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 16,
    borderRadius: Radii.field,
    borderWidth: BORDER_WIDTH,
  },
  column: { flex: 1, minWidth: 0, gap: 1 },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, minWidth: 0, padding: 0, margin: 0 },
  error: { marginTop: 6, paddingHorizontal: 4 },
});
