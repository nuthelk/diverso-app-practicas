import { Fragment } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { LegalDocument, LEGAL_VERSION } from '@/core';
import { AppRoutes, useSafeBack } from '@/router';
import { ScreenHeader, Text } from '@/ui/components';
import { withAlpha, useTheme } from '@/ui/theme';

/**
 * Lectura de un documento legal (`/legal/[doc]`: política de datos o términos). Accesible siempre,
 * con o sin sesión: se abre desde el registro antes de aceptar y desde el consentimiento. El texto
 * es seleccionable (`SelectionArea`) y los títulos de sección son encabezados semánticos. Sin mockup:
 * la barra de las pantallas de pila (`ScreenHeader`) y los colores de la paleta (T20); «Volver» y el
 * back de Android sin historial llevan al inicio (el guard decide si es el login).
 */
export function LegalView({ docId }: { docId: string }) {
  const p = useTheme().palette;
  const goBack = useSafeBack(AppRoutes.explore);
  const doc = LegalDocument.byId(docId);

  return (
    <View testID="legal-view" style={[styles.screen, { backgroundColor: p.background }]}>
      <ScreenHeader title="Documentos legales" onBack={goBack} />
      {doc === null ? (
        <View style={styles.center}>
          <Text>Documento no encontrado.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          <Text selectable style={{ fontSize: 11, fontWeight: '700', letterSpacing: 1.2, color: p.muted }}>
            {`VERSIÓN ${LEGAL_VERSION.toUpperCase()}`}
          </Text>
          <View style={{ height: 8 }} />
          <Text selectable height={1.2} style={{ fontSize: 25, fontWeight: '800', letterSpacing: -0.6 }}>
            {doc.title}
          </Text>
          <View style={{ height: 8 }} />
          <Text selectable height={1.5} style={{ fontSize: 15, color: p.muted }}>
            {doc.summary}
          </Text>
          <View style={{ height: 18 }} />
          <View
            style={[styles.notice, { backgroundColor: withAlpha(p.mint, 0.55) }]}
          >
            <Text selectable height={1.5} style={{ fontSize: 12.5, color: p.onMint }}>
              Borrador para el piloto académico: debe revisarlo un abogado y completarse con los datos del responsable antes del lanzamiento comercial.
            </Text>
          </View>
          {doc.sections.map((s) => (
            <Fragment key={s.title}>
              <View style={{ height: 26 }} />
              <Text selectable accessibilityRole="header" style={{ fontSize: 16, fontWeight: '700' }}>
                {s.title}
              </Text>
              {s.paragraphs.map((paragraph) => (
                <Fragment key={paragraph}>
                  <View style={{ height: 10 }} />
                  <Text selectable height={1.65} style={{ fontSize: 14.5, color: p.ink }}>
                    {paragraph}
                  </Text>
                </Fragment>
              ))}
            </Fragment>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { paddingLeft: 22, paddingTop: 8, paddingRight: 22, paddingBottom: 48 },
  notice: { padding: 14, borderRadius: 14 },
});
