import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Field, Icon, Text } from '@/ui/components';
import { PressableScale } from '@/ui/components/motion';
import { manropeFamily, pillRadius, Radii, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { LoginPhase, type LoginViewModel } from '../view-models/useLoginViewModel';
import { LegalLinks } from './LegalLinks';

export interface LoginFields {
  email: string;
  password: string;
}

export interface LoginErrors {
  email?: string | null;
  password?: string | null;
}

/** «Crear cuenta nueva» y «Cuenta demo»: 46 de alto (`FinalLogin`). */
const SECONDARY_HEIGHT = 46;
/** 15/700 de los dos botones de la fila. */
const secondaryType: TypeStyle = TypeScale.label;
/** 14/600/20 del aviso de error. */
const errorType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('600'), lineHeight: 20, letterSpacing: 0 };

/**
 * Tarjeta del acceso (`FinalLogin`): blanca y flotante, radio 28 y relleno 18, con Correo,
 * Contraseña (mostrar/ocultar), «Entrar» con el progreso, la fila «Crear cuenta nueva» + «Cuenta
 * demo» y los enlaces legales. Los campos y sus avisos son de la pantalla; lo demás sale del view
 * model. «Crear cuenta nueva» lleva a `/registro` (T17). Arriba, el [notice] que dejó otra pantalla
 * (T8: «Eliminamos tu cuenta…»), en una caja `tonal` como el aviso de error.
 */
export function LoginForm({
  vm,
  fields,
  errors,
  notice = null,
  onFieldChange,
  onSubmit,
  onCreateAccount,
  onUseDemoAccount,
}: {
  vm: LoginViewModel;
  fields: LoginFields;
  errors: LoginErrors;
  /** Aviso de llegada (`features/auth/login-notice`); null sin aviso. */
  notice?: string | null;
  onFieldChange: (field: keyof LoginFields, value: string) => void;
  onSubmit: () => void;
  onCreateAccount: () => void;
  onUseDemoAccount: () => void;
}) {
  const p = useTheme().palette;
  const [showPassword, setShowPassword] = useState(false);
  // En «listo» el botón sigue ocupado mientras el formulario se va.
  const busy = vm.phase !== LoginPhase.form;

  return (
    <Card floating testID="login-card" style={styles.card}>
      {notice !== null ? (
        <View
          testID="login-notice"
          accessible
          accessibilityRole="alert"
          accessibilityLabel={notice}
          style={[styles.notice, { backgroundColor: p.tonal }]}
        >
          <Icon name="check" size={20} color={p.onMint} />
          <Text height={null} style={[errorType, styles.errorText, { color: p.onMint }]}>
            {notice}
          </Text>
        </View>
      ) : null}
      <Field
        label="Correo"
        icon="mail"
        value={fields.email}
        onChangeText={(v) => onFieldChange('email', v)}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        onSubmitEditing={onSubmit}
      />
      <Field
        label="Contraseña"
        icon="lock"
        value={fields.password}
        onChangeText={(v) => onFieldChange('password', v)}
        error={errors.password}
        secureTextEntry={!showPassword}
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={onSubmit}
        action={{
          icon: showPassword ? 'eye-off' : 'eye',
          accessibilityLabel: showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña',
          onPress: () => setShowPassword((prev) => !prev),
        }}
      />
      {vm.error !== null ? (
        <View accessible accessibilityRole="alert" style={[styles.error, { backgroundColor: p.dangerContainer }]}>
          <Icon name="alert-circle" size={20} color={p.onDangerContainer} />
          <Text height={null} style={[errorType, styles.errorText, { color: p.onDangerContainer }]}>
            {vm.error}
          </Text>
        </View>
      ) : null}
      <Button label="Entrar" onPress={onSubmit} loading={busy} style={styles.cta} />
      <View style={styles.row}>
        <Button variant="text" label="Crear cuenta nueva" onPress={onCreateAccount} style={styles.half} />
        {vm.offersDemoAccount ? <DemoAccountButton onPress={onUseDemoAccount} /> : null}
      </View>
      <LegalLinks style={styles.legal} />
    </Card>
  );
}

/**
 * «Cuenta demo» (solo en desarrollo): rellena el correo y la clave de la cuenta de pruebas. Contorno
 * suave (`borderStrong`, más tenue que el `outline` de `Button`) de 46 con el matraz.
 */
function DemoAccountButton({ onPress }: { onPress: () => void }) {
  const p = useTheme().palette;
  const [pressed, setPressed] = useState(false);
  return (
    <PressableScale
      scale="cta"
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      accessibilityRole="button"
      accessibilityLabel="Cuenta demo"
      accessibilityHint="Rellena el correo y la contraseña de la cuenta de pruebas"
      style={[
        styles.half,
        styles.demo,
        { borderColor: p.borderStrong, backgroundColor: p.surface, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <Icon name="flask" size={17} color={p.ink} />
      <Text height={null} style={[secondaryType, { color: p.ink }]}>
        Cuenta demo
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { padding: 18, gap: 10 },
  cta: { marginTop: 4 },
  row: { flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
  demo: {
    minHeight: SECONDARY_HEIGHT,
    borderRadius: pillRadius(SECONDARY_HEIGHT),
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  legal: { paddingTop: 2 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: Radii.field },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: Radii.field },
  errorText: { flex: 1 },
});
