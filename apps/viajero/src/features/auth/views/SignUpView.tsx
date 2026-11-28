import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDependencies } from '@/composition';
import { ConsentCheckboxes } from '@/features/legal/components/ConsentCheckboxes';
import { AppRoutes, useSafeBack } from '@/router';
import { Button, Card, DiversoLogo, Field, Icon, IconButton, Text } from '@/ui/components';
import { manropeFamily, Radii, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { LegalLinks } from '../components/LegalLinks';
import {
  signUpFieldErrors,
  useSignUpViewModel,
  type SignUpFieldErrors,
  type SignUpFields,
} from '../view-models/useSignUpViewModel';

/** «Volver» 5 bajo la zona segura (top 52 sobre los 47 de la barra del mockup). */
const BACK_TOP = 5;
/** El título 16 bajo «Volver» (112 − 96) y la tarjeta 26 bajo el título (224 − 198). */
const TITLE_GAP = 16;
const CARD_GAP = 26;
/** El colibrí de 52 a la derecha del título, 2 más abajo. */
const LOGO_SIZE = 52;
/** La columna del mockup (390) con algo de aire: en pantallas anchas no se estira. */
const COLUMN_MAX_WIDTH = 420;

/** 15/500/22 del subtítulo. */
const subtitleType: TypeStyle = { ...TypeScale.body, lineHeight: 22 };
/** 14/600/20 del aviso de error (como el del login). */
const errorType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('600'), lineHeight: 20, letterSpacing: 0 };

const NO_ERRORS: SignUpFieldErrors = { name: null, email: null, password: null };

/**
 * «Crea tu cuenta» (`/registro`, `FinalRegistro`, T17): «Volver», el título con el colibrí, la
 * tarjeta flotante con Nombre completo, Correo y Contraseña (6 o más, mostrar/ocultar), las dos
 * casillas de autorización (Ley 1581), «Crear cuenta», «Ya tengo cuenta — entrar» y los enlaces
 * legales. El estado vive en `useSignUpViewModel`; los campos y sus avisos, aquí.
 *
 * Crear la cuenta no navega ni pausa el guard: con la sesión nueva el guard lleva a «Completa tus
 * datos» (`/registro/datos`), que entra por encima de esta pantalla (`StickyScreenLayout`). Mientras
 * verifica el consentimiento de la cuenta nueva, esta pantalla sigue a la vista con «Crear cuenta»
 * cargando (T21): sin pasar por `/consentimiento` ni por el fondo vacío.
 */
export function SignUpView() {
  const p = useTheme().palette;
  const insets = useSafeAreaInsets();
  const { auth } = useDependencies();
  const vm = useSignUpViewModel({ auth });
  const [showPassword, setShowPassword] = useState(false);
  const [fields, setFields] = useState<SignUpFields>({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<SignUpFieldErrors>(NO_ERRORS);
  /** Tras un envío con avisos, se recalculan al escribir (corregir un campo quita el suyo). */
  const [autoValidate, setAutoValidate] = useState(false);

  const updateField = (field: keyof SignUpFields, value: string) => {
    const next = { ...fields, [field]: value };
    setFields(next);
    if (autoValidate) setErrors(signUpFieldErrors(next));
  };

  const submit = () => {
    const next = signUpFieldErrors(fields);
    setErrors(next);
    const isFormValid = !next.name && !next.email && !next.password;
    if (!isFormValid) setAutoValidate(true);
    void vm.submit({ isFormValid, ...fields });
  };

  /** Al login: atrás si se vino de ahí; abierta en frío, a `/login`. */
  const toLogin = useSafeBack(AppRoutes.login);

  return (
    <View testID="screen-SignUpView" style={[styles.screen, { backgroundColor: p.background }]}>
      {/* Edge-to-edge (SDK 58): sin esto el teclado taparía «Crear cuenta» (como en el login). */}
      <KeyboardAvoidingView style={styles.screen} behavior="padding">
        <ScrollView
          testID="signup-content"
          contentContainerStyle={[styles.content, { paddingTop: insets.top + BACK_TOP, paddingBottom: Math.max(24, insets.bottom + 16) }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <View style={styles.column}>
            <View style={styles.backRow}>
              <IconButton icon="arrow-left" accessibilityLabel="Volver" onPress={toLogin} />
            </View>
            <View style={styles.titleRow}>
              <View style={styles.titles}>
                <Text accessibilityRole="header" style={[TypeScale.display, { color: p.ink }]}>
                  Crea tu cuenta
                </Text>
                <Text style={[subtitleType, { color: p.muted }]}>Explora y reserva planes de agencias verificadas.</Text>
              </View>
              <View style={styles.logo}>
                <DiversoLogo size={LOGO_SIZE} color={p.brand} />
              </View>
            </View>
            <Card floating testID="signup-card" style={styles.card}>
              <Field
                label="Nombre completo"
                icon="user"
                value={fields.name}
                onChangeText={(v) => updateField('name', v)}
                error={errors.name}
                placeholder="Nombres y apellidos"
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
              />
              <Field
                label="Correo"
                icon="mail"
                value={fields.email}
                onChangeText={(v) => updateField('email', v)}
                error={errors.email}
                placeholder="tu@correo.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
              />
              <Field
                label="Contraseña"
                icon="lock"
                value={fields.password}
                onChangeText={(v) => updateField('password', v)}
                error={errors.password}
                placeholder="Mínimo 6 caracteres"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
                onSubmitEditing={submit}
                action={{
                  icon: showPassword ? 'eye-off' : 'eye',
                  accessibilityLabel: showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña',
                  onPress: () => setShowPassword((prev) => !prev),
                }}
              />
              <View style={styles.consents}>
                <ConsentCheckboxes
                  acceptsDataPolicy={vm.acceptsDataPolicy}
                  acceptsTerms={vm.acceptsTerms}
                  showError={vm.attempted}
                  onDataPolicyChange={vm.setAcceptsDataPolicy}
                  onTermsChange={vm.setAcceptsTerms}
                />
              </View>
              {vm.error !== null ? (
                <View accessible accessibilityRole="alert" style={[styles.error, { backgroundColor: p.dangerContainer }]}>
                  <Icon name="alert-circle" size={20} color={p.onDangerContainer} />
                  <Text height={null} style={[errorType, styles.errorText, { color: p.onDangerContainer }]}>
                    {vm.error}
                  </Text>
                </View>
              ) : null}
              <Button label="Crear cuenta" onPress={submit} loading={vm.loading} />
              <Button variant="text" label="Ya tengo cuenta — entrar" onPress={toLogin} />
            </Card>
            <View style={styles.spacer} />
            <LegalLinks />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1 },
  column: { flexGrow: 1, width: '100%', maxWidth: COLUMN_MAX_WIDTH, alignSelf: 'center', paddingHorizontal: 16 },
  backRow: { flexDirection: 'row' },
  // El título a 24 de los bordes de la pantalla (16 de la columna + 8).
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, marginTop: TITLE_GAP, marginBottom: CARD_GAP, paddingHorizontal: 8 },
  titles: { flex: 1, gap: 6 },
  logo: { marginTop: 2 },
  card: { padding: 18, gap: 10 },
  // Las casillas: 8 arriba y 4 a los lados (6 abajo) como en el mockup.
  consents: { paddingTop: 8, paddingHorizontal: 4, paddingBottom: 6 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: Radii.field },
  errorText: { flex: 1 },
  // En pantallas altas los enlaces quedan abajo (el mockup los pone a 776 de 844); en bajas, a 24.
  spacer: { flexGrow: 1, minHeight: 24 },
});
