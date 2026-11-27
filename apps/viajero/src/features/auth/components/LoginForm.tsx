import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ConsentCheckboxes } from '@/features/legal/components/ConsentCheckboxes';
import { AppRoutes } from '@/router';
import { Button, Card, Field, Icon, Text } from '@/ui/components';
import { PressableScale } from '@/ui/components/motion';
import { manropeFamily, pillRadius, Radii, touchSlop, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { LoginPhase, type LoginViewModel } from '../view-models/useLoginViewModel';

export interface LoginFields {
  name: string;
  email: string;
  password: string;
}

export interface LoginErrors {
  name?: string | null;
  email?: string | null;
  password?: string | null;
}

/** «Crear cuenta nueva» y «Cuenta demo»: 46 de alto (`FinalLogin`). */
const SECONDARY_HEIGHT = 46;
/** 15/700 de los dos botones de la fila. */
const secondaryType: TypeStyle = TypeScale.label;
/** 13/600 de los enlaces legales. */
const legalType: TypeStyle = TypeScale.meta;
/** 14/600/20 del aviso de error. */
const errorType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('600'), lineHeight: 20, letterSpacing: 0 };

/**
 * Tarjeta del acceso (`FinalLogin`): blanca y flotante, radio 28 y relleno 18, con Correo,
 * Contraseña (mostrar/ocultar), «Entrar» con el progreso, la fila «Crear cuenta nueva» + «Cuenta
 * demo» y los enlaces legales. Los campos y sus avisos son de la pantalla; lo demás sale del view
 * model.
 *
 * Mientras exista el modo «crear cuenta» en esta pantalla (hasta que T17 lo pase a `/registro`), la
 * misma tarjeta suma el nombre y las casillas de autorización y cambia los textos.
 */
export function LoginForm({
  vm,
  fields,
  errors,
  onFieldChange,
  onSubmit,
  onToggleMode,
  onUseDemoAccount,
}: {
  vm: LoginViewModel;
  fields: LoginFields;
  errors: LoginErrors;
  onFieldChange: (field: keyof LoginFields, value: string) => void;
  onSubmit: () => void;
  /** Cambia entre entrar y crear cuenta (la pantalla limpia además los avisos de los campos). */
  onToggleMode: () => void;
  onUseDemoAccount: () => void;
}) {
  const p = useTheme().palette;
  const [showPassword, setShowPassword] = useState(false);
  // En «listo» el botón sigue ocupado mientras el formulario se va.
  const busy = vm.phase !== LoginPhase.form;

  return (
    <Card floating testID="login-card" style={styles.card}>
      {vm.isSignUp ? (
        <Field
          label="Tu nombre"
          icon="user"
          value={fields.name}
          onChangeText={(v) => onFieldChange('name', v)}
          error={errors.name}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
        />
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
        autoComplete={vm.isSignUp ? 'new-password' : 'current-password'}
        textContentType={vm.isSignUp ? 'newPassword' : 'password'}
        onSubmitEditing={onSubmit}
        action={{
          icon: showPassword ? 'eye-off' : 'eye',
          accessibilityLabel: showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña',
          onPress: () => setShowPassword((prev) => !prev),
        }}
      />
      {vm.isSignUp ? (
        <ConsentCheckboxes
          acceptsDataPolicy={vm.acceptsDataPolicy}
          acceptsTerms={vm.acceptsTerms}
          showError={vm.signUpAttempted}
          onDataPolicyChange={vm.setAcceptsDataPolicy}
          onTermsChange={vm.setAcceptsTerms}
        />
      ) : null}
      {vm.error !== null ? (
        <View accessible accessibilityRole="alert" style={[styles.error, { backgroundColor: p.dangerContainer }]}>
          <Icon name="alert-circle" size={20} color={p.onDangerContainer} />
          <Text height={null} style={[errorType, styles.errorText, { color: p.onDangerContainer }]}>
            {vm.error}
          </Text>
        </View>
      ) : null}
      <Button
        label={vm.isSignUp ? 'Crear cuenta' : 'Entrar'}
        onPress={onSubmit}
        loading={busy}
        style={styles.cta}
      />
      <View style={styles.row}>
        <Button
          variant="text"
          label={vm.isSignUp ? 'Ya tengo cuenta — entrar' : 'Crear cuenta nueva'}
          onPress={onToggleMode}
          style={styles.half}
        />
        {vm.offersDemoAccount ? <DemoAccountButton onPress={onUseDemoAccount} /> : null}
      </View>
      <LegalLinks />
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

/** «Política de datos» y «Términos y condiciones»: enlaces a los documentos (13/600 `muted`). */
function LegalLinks() {
  const p = useTheme().palette;
  const router = useRouter();
  const slop = touchSlop(18);
  const link = (label: string, route: string) => (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      hitSlop={{ top: slop, bottom: slop, left: 8, right: 8 }}
      onPress={() => router.push(route as Href)}
    >
      {({ pressed }) => (
        <Text height={null} style={[legalType, { color: pressed ? p.ink : p.muted }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
  return (
    <View style={styles.legal}>
      {link('Política de datos', AppRoutes.legal('privacidad'))}
      {link('Términos y condiciones', AppRoutes.legal('terminos-viajeros'))}
    </View>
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
  legal: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 24, rowGap: 4, paddingTop: 2 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: Radii.field },
  errorText: { flex: 1 },
});
