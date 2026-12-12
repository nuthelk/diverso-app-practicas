import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/ui/components';
import { Radii, useTheme } from '@/ui/theme';

import { CheckoutSection } from './CheckoutSection';
import { font } from './checkout-type';

/** Datos de prueba del sandbox de Wompi (docs.wompi.co): con ellos se simula cada desenlace. */
export const wompiTestData = [
  'Tarjeta: 4242 4242 4242 4242 → aprobada · 4111 1111 1111 1111 → rechazada ' +
    '(fecha futura y CVC de 3 dígitos cualquiera)',
  'Nequi: 3991111111 → aprobado · 3992222222 → rechazado',
  'PSE: banco 1 → aprobado · banco 2 → rechazado',
  'Daviplata: código (OTP) 574829 → aprobado · 932015 → rechazado',
  'Bancolombia: el estado final se elige en la pantalla de prueba de Wompi',
] as const;

/** Medios que acepta Wompi, en el orden del mockup. */
const paymentMethods = ['Tarjeta', 'PSE', 'Nequi', 'Daviplata', 'Bancolombia'] as const;

const LOCK = 36;
const PILL = 28;
const titleType = font(15, '800');
const paragraphType = font(13, '500', 20);
const pillType = font(12, '700');
const testTitleType = font(14, '800');
const testHintType = font(12, '600');
const smallType = font(12, '600', 18);

/**
 * «Pago» (`FinalCheckout`): la tarjeta «Pagar con Wompi» (la sección teñida de la pantalla: `mint` con
 * borde 1,5 `mintBorder`) con el texto de seguridad y los medios en píldoras; debajo, el desplegable «Modo de prueba…» con
 * los datos de prueba y el aviso de los 30 minutos. El medio se elige en la página de Wompi: aquí
 * solo se informa cuáles acepta.
 */
export function WompiPaymentCard() {
  const p = useTheme().palette;
  return (
    <CheckoutSection title="Pago">
      <View testID="wompi-card" style={[styles.card, { backgroundColor: p.mint, borderColor: p.mintBorder }]}>
        <View style={styles.titleRow}>
          <View testID="wompi-lock" style={[styles.lock, { backgroundColor: p.surface }]}>
            <Icon name="lock" size={18} color={p.onMint} />
          </View>
          <Text height={null} style={[titleType, styles.flexible, { color: p.ink }]}>
            Pagar con Wompi
          </Text>
        </View>
        <Text height={null} style={[paragraphType, { color: p.body }]}>
          Eliges el medio en la página segura de Wompi; nosotros nunca vemos los datos de tu tarjeta o cuenta. Medios
          aceptados:
        </Text>
        <View style={styles.methods}>
          {paymentMethods.map((name) => (
            <View key={name} testID="payment-method" style={[styles.method, { backgroundColor: p.surface }]}>
              <Text height={null} style={[pillType, { color: p.ink }]}>
                {name}
              </Text>
            </View>
          ))}
        </View>
      </View>
      <TestMode />
      <View style={styles.hold}>
        <Icon name="clock" size={16} color={p.muted} style={styles.holdIcon} />
        <Text height={null} style={[smallType, styles.flexible, { color: p.muted }]}>
          Retenemos tus cupos 30 minutos mientras pagas. Reembolso según la política de cancelación.
        </Text>
      </View>
    </CheckoutSection>
  );
}

/**
 * «Modo de prueba — no se cobra dinero real» (botón `tonal` de radio 18 con `aria-expanded`): al tocarlo
 * se despliegan las viñetas de [wompiTestData] y la flecha da media vuelta.
 */
function TestMode() {
  const p = useTheme().palette;
  const [open, setOpen] = useState(false);
  const [pressed, setPressed] = useState(false);
  return (
    <View testID="test-mode" style={[styles.testMode, { backgroundColor: p.tonal }]}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={[styles.testHeader, pressed ? styles.pressed : null]}
      >
        <Icon name="flask" size={20} color={p.ink} />
        <View style={styles.testTexts}>
          <Text height={null} style={[testTitleType, { color: p.ink }]}>
            Modo de prueba — no se cobra dinero real
          </Text>
          <Text height={null} style={[testHintType, { color: p.muted }]}>
            Toca para ver los datos de prueba
          </Text>
        </View>
        <View testID="test-mode-chevron" style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon name="chevron-down" size={18} color={p.ink} />
        </View>
      </Pressable>
      {open ? (
        <View style={styles.testData}>
          {wompiTestData.map((item) => (
            <Text key={item} height={null} style={[smallType, { color: p.inkSecondary }]}>
              {`• ${item}`}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, borderRadius: Radii.innerCard, padding: 16, gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lock: { width: LOCK, height: LOCK, borderRadius: LOCK / 2, alignItems: 'center', justifyContent: 'center' },
  flexible: { flex: 1, minWidth: 0 },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  method: { height: PILL, borderRadius: PILL / 2, paddingHorizontal: 10, justifyContent: 'center' },
  testMode: { borderRadius: Radii.field, overflow: 'hidden' },
  testHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  pressed: { opacity: 0.8 },
  testTexts: { flex: 1, minWidth: 0, gap: 1 },
  testData: { gap: 6, paddingHorizontal: 14, paddingBottom: 14 },
  hold: { flexDirection: 'row', gap: 8, paddingHorizontal: 4 },
  holdIcon: { marginTop: 1 },
});
