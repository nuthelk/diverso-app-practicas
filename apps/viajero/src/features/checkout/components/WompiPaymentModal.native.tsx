import { useRef, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { WebViewNavigation } from 'react-native-webview';

import { IconButton, Text } from '@/ui/components';
import { TypeScale, useTheme } from '@/ui/theme';

import { decideNavigation, type WompiPaymentModalProps } from '../wompi-payment';

/**
 * `react-native-webview` se carga al abrir el pago, no al importar este archivo: su módulo nativo
 * (`RNCWebViewModule`) se exige al cargarse y no existe en Jest, así que un import arriba rompía
 * cualquier prueba que monte el checkout o la app entera.
 */
function webView(): typeof import('react-native-webview').WebView {
  return (require('react-native-webview') as typeof import('react-native-webview')).WebView;
}

/**
 * Android/iOS: checkout de Wompi en un WebView a pantalla completa (`PagoWompiPage`, ruta
 * imperativa de Flutter, no de go_router). Cierra con el id de la transacción al interceptar la
 * redirección final `https://diverso.app/pago/resultado?id=…`, que NUNCA se carga; la ✕ (o el
 * botón atrás de Android) cierra sin terminar (`null` = «cerrado»).
 */
export function WompiPaymentModal({ checkoutUrl, onFinish }: WompiPaymentModalProps) {
  return (
    <Modal
      visible={checkoutUrl !== null}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={() => onFinish(null)}
    >
      {checkoutUrl !== null ? <WompiPaymentPage checkoutUrl={checkoutUrl} onFinish={onFinish} /> : null}
    </Modal>
  );
}

export function WompiPaymentPage({
  checkoutUrl,
  onFinish,
}: {
  checkoutUrl: string;
  onFinish: (transactionId: string | null) => void;
}) {
  const p = useTheme().palette;
  const topInset = useSafeAreaInsets().top;
  const [progress, setProgress] = useState(0);
  const WebView = webView();
  // Una sola salida aunque la redirección llegue dos veces (`_terminado` de Dart).
  const finished = useRef(false);

  const finish = (id: string | null) => {
    if (finished.current) return;
    finished.current = true;
    onFinish(id);
  };

  /** `onNavigationRequest`: true = cargar; false = no cargar (`prevent`). */
  const handleNavigationRequest = ({ url }: { url: string }): boolean => {
    const decision = decideNavigation(url);
    if (decision.kind === 'return') {
      finish(decision.id);
      return false;
    }
    return decision.kind === 'allow';
  };

  // Respaldo: si una plataforma no consultó `onShouldStartLoadWithRequest` (p. ej. una redirección
  // del servidor en algunas versiones de Android), el cambio de URL igual cierra el pago.
  const handleNavigationChange = (n: WebViewNavigation) => {
    const decision = decideNavigation(n.url);
    if (decision.kind === 'return') finish(decision.id);
  };

  return (
    <View testID="payment-page" style={[styles.screen, { backgroundColor: p.background }]}>
      <View style={{ paddingTop: topInset }}>
        {/* La fila de `ScreenHeader` (52, «Cerrar» tonal de 44 y el título 19/800), con la ✕ en vez de volver. */}
        <View style={styles.bar}>
          <IconButton icon="x" accessibilityLabel="Cerrar" onPress={() => finish(null)} />
          <Text accessibilityRole="header" numberOfLines={1} height={null} style={[TypeScale.sectionTitle, styles.title, { color: p.ink }]}>
            Pago de prueba con Wompi
          </Text>
        </View>
        {progress < 1 ? (
          <View testID="payment-progress" accessibilityRole="progressbar" style={[styles.track, { backgroundColor: p.tonal }]}>
            <View
              testID="payment-progress-fill"
              style={[styles.fill, { width: `${Math.round(progress * 100)}%`, backgroundColor: p.brand }]}
            />
          </View>
        ) : null}
      </View>
      <WebView
        testID="payment-webview"
        source={{ uri: checkoutUrl }}
        javaScriptEnabled
        domStorageEnabled
        // Todo pasa por `handleNavigationRequest` (con la lista por defecto, los esquemas raros irían a
        // `Linking.openURL` y abrirían otra app en vez de bloquearse como en Flutter).
        originWhitelist={['*']}
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={handleNavigationRequest}
        onNavigationStateChange={handleNavigationChange}
        onLoadProgress={(e) => setProgress(e.nativeEvent.progress)}
        style={styles.screen}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  title: { flex: 1, minWidth: 0 },
  track: { height: 3, width: '100%' },
  fill: { height: 3 },
});
