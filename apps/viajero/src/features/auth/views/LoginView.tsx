import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { BackHandler, KeyboardAvoidingView, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDependencies } from '@/composition';
import { Text } from '@/ui/components';
import { Appear } from '@/ui/components/motion';
import { timingConfig, Timings, TypeScale, useReduceMotion, useTheme } from '@/ui/theme';

import { AppearanceButton } from '../components/AppearanceButton';
import { LoginForm, type LoginErrors, type LoginFields } from '../components/LoginForm';
import { LoginPhotoFan } from '../components/LoginPhotoFan';
import { useAuthScreenHold, useSession } from '../view-models/SessionProvider';
import { DEMO_EMAIL, DEMO_PASSWORD, LoginPhase, useLoginViewModel } from '../view-models/useLoginViewModel';

/** Arriba: el colibrí 9 bajo la zona segura (top 56 sobre los 47 de la barra del mockup); «Apariencia», 5. */
const TOP_GAP = 9;
const APPEARANCE_TOP = 5;
/** El título 6 bajo las fotos (352 − 346) y la tarjeta 20 bajo el título (432 − 412). */
const TITLE_GAP = 6;
const CARD_GAP = 20;
/** Demoras de entrada del mockup (`flIn`, 760 ms / 16 px): título 300, tarjeta 380, «Apariencia» 500. */
const TITLE_DELAY = 300;
const CARD_DELAY = 380;
const APPEARANCE_DELAY = 500;
/** «Listo»: el formulario baja 60 mientras se apaga. */
const FORM_DROP = 60;
/** La columna del mockup (390) con algo de aire: en pantallas anchas no se estira. */
const COLUMN_MAX_WIDTH = 420;

/**
 * Acceso del viajero (`/login`, `FinalLogin`): el abanico de fotos de Antioquia con el colibrí, el
 * título, la tarjeta flotante y «Apariencia». El estado vive en `useLoginViewModel` (MVVM); los
 * campos y su validación, aquí.
 *
 * Al entrar, el view model pausa el guard (D-l): el abanico se reúne mientras el formulario baja, y
 * cuando el abanico empieza a subir ([LoginPhotoFan] avisa) se suelta la pausa y el guard lleva a
 * Explorar (o al consentimiento), que entra con su fundido encima del abanico. Así no se pasa por
 * pantallas vacías.
 *
 * [showDemoAccount] ofrece «Cuenta demo»; por defecto solo en desarrollo (`__DEV__`): en
 * producción la clave de la cuenta de pruebas no debe estar a un toque.
 */
export function LoginView({ showDemoAccount = __DEV__ }: { showDemoAccount?: boolean }) {
  const theme = useTheme();
  const p = theme.palette;
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const { auth } = useDependencies();
  const authScreen = useAuthScreenHold();
  const hasSession = useSession().userId !== null;
  const vm = useLoginViewModel({ auth, demoAccount: showDemoAccount, authScreen, reduceMotion, hasSession });
  const [fields, setFields] = useState<LoginFields>({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<LoginErrors>({});
  /**
   * Tras un envío fallido los avisos se recalculan al escribir (`AutovalidateMode.onUserInteraction`
   * después del submit): corregir un campo quita su aviso. Antes del primer envío no se avisa nada.
   */
  const [autoValidate, setAutoValidate] = useState(false);

  /** Cambia los campos y, si ya hubo un envío fallido, revalida con los valores nuevos. */
  const updateFields = (changes: Partial<LoginFields>) => {
    const next = { ...fields, ...changes };
    setFields(next);
    if (autoValidate) setErrors(validateFields(next, vm.isSignUp));
  };

  /** `Form.validate()`: valida los campos visibles; si algo falla, pasa a revalidar al escribir. */
  const validate = (): boolean => {
    const next = validateFields(fields, vm.isSignUp);
    setErrors(next);
    const isValid = !next.name && !next.email && !next.password;
    if (!isValid) setAutoValidate(true);
    return isValid;
  };

  const submit = () =>
    void vm.submit({ isFormValid: validate(), name: fields.name, email: fields.email, password: fields.password });

  /** Otro modo, otro formulario: los avisos del intento anterior no aplican. */
  const toggleMode = () => {
    setErrors({});
    setAutoValidate(false);
    vm.toggleMode();
  };

  // «Crea tu cuenta» es un modo de esta misma pantalla, no otra en la pila: el atrás de Android
  // vuelve a «Entrar» en vez de cerrar la app. En «Entrar» no se toca (el sistema hace lo suyo).
  const backToSignIn = useEffectEvent(toggleMode);
  const { isSignUp } = vm;
  useFocusEffect(
    useCallback(() => {
      if (!isSignUp) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        backToSignIn();
        return true;
      });
      return () => subscription.remove();
    }, [isSignUp]),
  );

  const contentTop = insets.top + TOP_GAP;
  return (
    <View testID="login-screen" style={[styles.screen, { backgroundColor: p.background }]}>
      {/* Ni iOS ni Android (edge-to-edge desde el SDK 58) achican la ventana con el teclado: sin
          esto el teclado taparía «Entrar». `padding` en ambas: con `height` el KAV pierde el flex. */}
      <KeyboardAvoidingView testID="login-keyboard" style={styles.screen} behavior="padding">
        <ScrollView
          testID="login-content"
          contentContainerStyle={{ paddingTop: contentTop, paddingBottom: Math.max(24, insets.bottom + 16) }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <View testID="login-column" style={styles.column}>
            <LoginPhotoFan phase={vm.phase} onLiftStart={vm.startLeaving} liftOriginY={height / 2 - contentTop} />
            <LoginFormStage phase={vm.phase} reduceMotion={reduceMotion}>
              <Appear entrance="login" delay={TITLE_DELAY} style={styles.titleBlock}>
                <Text accessibilityRole="header" style={[TypeScale.headline, styles.centered, { color: p.ink }]}>
                  {vm.isSignUp ? 'Crea tu cuenta' : 'Entra para seguir explorando Antioquia.'}
                </Text>
                {vm.isSignUp ? (
                  <Text style={[TypeScale.body, styles.centered, styles.subtitle, { color: p.body }]}>
                    Explora y reserva planes de agencias verificadas.
                  </Text>
                ) : null}
              </Appear>
              <Appear entrance="login" delay={CARD_DELAY}>
                <LoginForm
                  vm={vm}
                  fields={fields}
                  errors={errors}
                  onFieldChange={(field, value) => updateFields({ [field]: value })}
                  onSubmit={submit}
                  onToggleMode={toggleMode}
                  onUseDemoAccount={() => updateFields({ email: DEMO_EMAIL, password: DEMO_PASSWORD })}
                />
              </Appear>
            </LoginFormStage>
          </View>
          <Appear
            testID="login-appearance"
            entrance="login"
            delay={APPEARANCE_DELAY}
            style={[styles.appearance, { top: insets.top + APPEARANCE_TOP }]}
          >
            <AppearanceButton />
          </Appear>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/**
 * Título y tarjeta: en «listo» bajan 60 y se apagan (420 ms enfática / 320 ms) y dejan de recibir
 * toques, mientras el abanico sube. Con reduce motion se quedan (la pantalla se va enseguida).
 */
function LoginFormStage({ phase, reduceMotion, children }: { phase: LoginPhase; reduceMotion: boolean; children: ReactNode }) {
  const leaving = phase === LoginPhase.done && !reduceMotion;
  const drop = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(drop);
      cancelAnimation(opacity);
      drop.set(0);
      opacity.set(1);
      return;
    }
    drop.set(withTiming(leaving ? FORM_DROP : 0, timingConfig(Timings.loginFormOut, false)));
    opacity.set(withTiming(leaving ? 0 : 1, timingConfig(Timings.loginFormFade, false)));
  }, [leaving, reduceMotion, drop, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ translateY: drop.get() }] }));
  return (
    <Animated.View testID="login-form" pointerEvents={phase === LoginPhase.done ? 'none' : 'auto'} style={style}>
      {children}
    </Animated.View>
  );
}

/** Avisos de cada campo visible (`validator` de cada `TextFormField`); `null` si está bien. */
function validateFields(fields: LoginFields, isSignUp: boolean): LoginErrors {
  return {
    name: isSignUp && fields.name.trim().length < 2 ? 'Escribe tu nombre' : null,
    email: !fields.email.includes('@') ? 'Correo inválido' : null,
    password: fields.password.length < 6 ? 'Mínimo 6 caracteres' : null,
  };
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  column: { width: '100%', maxWidth: COLUMN_MAX_WIDTH, alignSelf: 'center', paddingHorizontal: 16 },
  // El título va a 40 de los bordes de la pantalla (16 de la columna + 24).
  titleBlock: { marginTop: TITLE_GAP, marginBottom: CARD_GAP, paddingHorizontal: 24 },
  centered: { textAlign: 'center' },
  subtitle: { marginTop: 8 },
  appearance: { position: 'absolute', right: 16 },
});
