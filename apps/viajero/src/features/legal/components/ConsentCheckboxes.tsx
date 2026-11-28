import { useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppRoutes } from '@/router';
import { Checkbox, Text } from '@/ui/components';
import { manropeFamily, TypeScale, useTheme, withAlpha } from '@/ui/theme';

/** Caja de 22 + 12 de aire: el aviso empieza donde empieza el texto de las casillas. */
const TEXT_INSET = 22 + 12;

/**
 * - `inline`: las del registro (texto 13/19, una debajo de la otra).
 * - `card`: las de la tarjeta del consentimiento (`FinalConsentimiento`: 14/21, 14 de aire y un
 *   separador entre las dos).
 */
export type ConsentCheckboxesVariant = 'inline' | 'card';

/**
 * Casillas de autorización expresa (Ley 1581 de 2012), compartidas por el registro y la
 * pantalla de consentimiento. Nunca vienen marcadas: el titular debe aceptarlas de forma activa.
 * Los enlaces (en la marca, 700, subrayados para no depender solo del color) abren el documento sin
 * alternar la casilla.
 */
export function ConsentCheckboxes({
  acceptsDataPolicy,
  acceptsTerms,
  onDataPolicyChange,
  onTermsChange,
  showError = false,
  variant = 'inline',
  errorMessage = 'Debes aceptar ambos documentos para crear tu cuenta.',
}: {
  acceptsDataPolicy: boolean;
  acceptsTerms: boolean;
  onDataPolicyChange: (value: boolean) => void;
  onTermsChange: (value: boolean) => void;
  /** Resalta las casillas pendientes tras un intento de envío. */
  showError?: boolean;
  variant?: ConsentCheckboxesVariant;
  /** El aviso si falta alguna tras el intento (el consentimiento no «crea una cuenta»). */
  errorMessage?: string;
}) {
  const p = useTheme().palette;
  const router = useRouter();
  const textSize = variant === 'card' ? 'regular' : 'small';

  const link = (text: string, route: string) => (
    <Text
      accessibilityRole="link"
      onPress={() => router.push(route as Href)}
      style={{
        color: p.brand,
        fontFamily: manropeFamily('700'),
        textDecorationLine: 'underline',
        textDecorationColor: withAlpha(p.brand, 0.5),
      }}
    >
      {text}
    </Text>
  );

  return (
    <View testID="consent-checkboxes" style={{ gap: variant === 'card' ? 14 : 12 }}>
      <Checkbox
        checked={acceptsDataPolicy}
        onChange={onDataPolicyChange}
        error={showError && !acceptsDataPolicy}
        textSize={textSize}
        label="Autorizo de manera previa, expresa e informada el tratamiento de mis datos personales según la política de tratamiento de datos (Ley 1581 de 2012)."
      >
        Autorizo de manera previa, expresa e informada el tratamiento de mis datos personales según la{' '}
        {link('política de tratamiento de datos', AppRoutes.legal('privacidad'))} (Ley 1581 de 2012).
      </Checkbox>
      {variant === 'card' ? <View testID="consent-divider" style={[styles.divider, { backgroundColor: p.divider }]} /> : null}
      <Checkbox
        checked={acceptsTerms}
        onChange={onTermsChange}
        error={showError && !acceptsTerms}
        textSize={textSize}
        label="Acepto los términos y condiciones."
      >
        Acepto los {link('términos y condiciones', AppRoutes.legal('terminos-viajeros'))}.
      </Checkbox>
      {showError && (!acceptsDataPolicy || !acceptsTerms) ? (
        <Text height={null} accessibilityLiveRegion="polite" style={[TypeScale.caption, styles.error, { color: p.danger }]}>
          {errorMessage}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  divider: { height: 1 },
  error: { paddingLeft: TEXT_INSET },
});
