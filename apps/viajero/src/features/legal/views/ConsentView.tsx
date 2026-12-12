import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, BackHandler, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Icon, Text } from '@/ui/components';
import { manropeFamily, Radii, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { ConsentCheckboxes } from '../components/ConsentCheckboxes';
import { ConsentState } from '../view-models/consent-view-model';
import { useConsent } from '../view-models/ConsentProvider';

/** 28/800/34/−2 % del título (el `screenTitle` del sistema con la interlínea del mockup). */
const titleType: TypeStyle = { ...TypeScale.screenTitle, lineHeight: 34 };
/** 14/600/20 de los avisos de error. */
const noticeType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('600'), lineHeight: 20, letterSpacing: 0 };
/** El escudo en un círculo menta de 72 con el ícono de 34. */
const ICON_SIZE = 72;
/**
 * Aire de arriba y entre el párrafo y la tarjeta: los del mockup (top 120 sobre la barra de 47, la
 * tarjeta en 400) en pantallas altas; en las bajas, menos, para que la tarjeta entre sin scrollear.
 */
const TALL_SCREEN = 760;
function consentSpacing(windowHeight: number) {
  return windowHeight >= TALL_SCREEN ? { top: 73, beforeCard: 73 } : { top: 32, beforeCard: 32 };
}

/**
 * «Antes de continuar» (`FinalConsentimiento`): pide la autorización vigente a cuentas que no la
 * tienen (creadas antes de la versión actual o tras un cambio de los documentos). No se puede salir
 * sin aceptar (ni con el botón atrás de Android ni con el gesto de iOS: ver `gestureEnabled: false`
 * en la tabla de rutas); la alternativa es cerrar sesión.
 *
 * Es el destino del guard por consentimiento: si no se pudo verificar qué falta aceptar, muestra
 * un aviso con «Reintentar» en vez de dejar pasar. Mientras se verifica (cada arranque, también de
 * quien ya aceptó) solo muestra un cargador neutro con «Cerrar sesión»: el texto legal se ofrece
 * únicamente cuando se sabe que falta aceptar, para que no parezca que la app olvidó la aceptación.
 * Al aceptar, el guard saca al usuario de aquí y esta pantalla sigue a la vista, sin ofrecer nada,
 * hasta que entra la siguiente (T21).
 */
export function ConsentView() {
  const p = useTheme().palette;
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const consent = useConsent();
  const [acceptsDataPolicy, setAcceptsDataPolicy] = useState(false);
  const [acceptsTerms, setAcceptsTerms] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  /** La autorización se guardó desde aquí (el servidor puede pedir otra versión: ver [leaving]). */
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // `PopScope(canPop: false)`: el botón atrás de Android no cierra esta pantalla.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
      return () => subscription.remove();
    }, []),
  );

  const handleAccept = async () => {
    setAttempted(true);
    if (!acceptsDataPolicy || !acceptsTerms) return;
    setSaving(true);
    setError(null);
    const recorded = await consent.accept();
    setSaving(false);
    setSaved(recorded);
    if (!recorded) setError('No pudimos guardar tu autorización. Intenta de nuevo.');
  };

  // Al día, el guard saca al usuario de aquí, y esta pantalla sigue a la vista hasta que entra la
  // siguiente (`StickyScreenLayout`): no vuelve a ofrecer nada. Si se aceptó aquí, la tarjeta queda
  // con «Aceptar y continuar» cargando; si no (ya estaba al día), el progreso. Si al volver a
  // consultar el servidor pide otra versión (`pending`), se puede aceptar de nuevo.
  const leaving = consent.state === ConsentState.accepted;
  const busy = saving || (leaving && saved);
  const unverified = consent.state === ConsentState.error;
  const checking = (consent.state === ConsentState.checking || leaving) && !busy;
  const spacing = consentSpacing(height);

  let content;
  if (unverified) {
    // No se pudo saber qué falta aceptar: no se deja pasar, se avisa y se ofrece reintentar.
    content = (
      <View accessible accessibilityRole="alert" style={[styles.notice, { backgroundColor: p.dangerContainer }]}>
        <Icon name="alert-circle" size={20} color={p.onDangerContainer} />
        <Text height={null} style={[noticeType, styles.noticeText, { color: p.onDangerContainer }]}>
          No pudimos verificar tu autorización. Revisa tu conexión e intenta de nuevo.
        </Text>
      </View>
    );
  } else {
    content = (
      <Card testID="consent-card" style={styles.card}>
        <ConsentCheckboxes
          variant="card"
          acceptsDataPolicy={acceptsDataPolicy}
          acceptsTerms={acceptsTerms}
          showError={attempted}
          errorMessage="Debes aceptar ambos documentos para continuar."
          onDataPolicyChange={setAcceptsDataPolicy}
          onTermsChange={setAcceptsTerms}
        />
        {error !== null ? (
          <Text height={null} accessibilityLiveRegion="polite" style={[noticeType, { color: p.danger }]}>
            {error}
          </Text>
        ) : null}
      </Card>
    );
  }

  return (
    <View testID="consent-screen" style={[styles.screen, { backgroundColor: p.background }]}>
      {checking ? (
        <View style={styles.center}>
          <ActivityIndicator
            testID="consent-checking"
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Verificando tu autorización"
            size="large"
            color={p.brand}
          />
        </View>
      ) : (
        <ScrollView
          testID="consent-scroll"
          contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.top }]}
        >
          <View style={styles.column}>
            <View style={styles.header}>
              <View testID="consent-icon" style={[styles.icon, { backgroundColor: p.mint }]}>
                <Icon name="shield-alert" size={34} color={p.onMint} />
              </View>
              <Text accessibilityRole="header" style={[titleType, styles.centered, { color: p.ink }]}>
                Antes de continuar
              </Text>
              <Text style={[TypeScale.body, styles.centered, { color: p.body }]}>
                Actualizamos nuestros documentos legales. Necesitamos tu autorización expresa para seguir gestionando tu cuenta y
                tus reservas.
              </Text>
            </View>
            <View style={{ height: spacing.beforeCard }} />
            {content}
          </View>
        </ScrollView>
      )}
      <View
        testID="consent-actions"
        style={[styles.actions, { paddingBottom: Math.max(24, insets.bottom + 6) }]}
      >
        {unverified ? (
          <Button label="Reintentar" onPress={() => void consent.retry()} />
        ) : checking ? null : (
          <Button label="Aceptar y continuar" loading={busy} onPress={() => void handleAccept()} />
        )}
        <Button
          variant="mutedText"
          label="Cerrar sesión"
          disabled={busy}
          onPress={() => void consent.signOut()}
          style={styles.signOut}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 24 },
  // La columna del mockup (390 − 2 × 16); en pantallas anchas no se estira.
  column: { width: '100%', maxWidth: 460, alignSelf: 'center', paddingHorizontal: 16 },
  // El texto del encabezado va a 24 de los bordes (16 de la columna + 8).
  header: { alignItems: 'center', gap: 16, paddingHorizontal: 8 },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: { textAlign: 'center' },
  card: { padding: 18, gap: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: Radii.field },
  noticeText: { flex: 1 },
  actions: { width: '100%', maxWidth: 460, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8, gap: 8 },
  signOut: { minHeight: 48 },
});
