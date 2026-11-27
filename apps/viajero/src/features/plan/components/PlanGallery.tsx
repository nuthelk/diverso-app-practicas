import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Plan } from '@/core';
import { PlanPhoto } from '@/ui/components/plan';

/** Alto de la foto de la ficha (`FinalPlan`: 390 × 340). */
export const HERO_HEIGHT = 340;
/** Velo de arriba para que se lean la barra de estado y los botones (120 px, 35 % → 0). */
const GRADIENT_HEIGHT = 120;
/** Es una foto (igual en claro y en oscuro): el verde de `ink` del mockup, no un token de la paleta. */
const HERO_GRADIENT = 'linear-gradient(180deg, rgba(16, 38, 29, 0.35), rgba(16, 38, 29, 0))';

/**
 * Foto de la ficha: 340 a todo el ancho, arriba del scroll de la ficha (sube con la hoja). Con
 * varias fotos, galería que se desliza de lado y se detiene en cada una (sin indicador, como antes;
 * es otro eje, el scroll vertical no se la come); sin fotos, el emoji de la categoría sobre menta
 * (`PlanPhoto`). Decorativa para el lector de pantalla. El contenedor es un nodo nativo medible
 * (`collapsable={false}`): T10 anima desde aquí el *container transform* (con scroll 0 está en y = 0).
 */
export function PlanGallery({ plan }: { plan: Plan }) {
  const { width } = useWindowDimensions();
  return (
    <View testID="plan-hero" collapsable={false} style={styles.hero}>
      {plan.photos.length === 0 ? (
        <PlanPhoto uri={null} category={plan.category} />
      ) : (
        <ScrollView
          testID="plan-gallery"
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={StyleSheet.absoluteFill}
        >
          {plan.photos.map((url, i) => (
            <View key={`${i}-${url}`} style={{ width, height: HERO_HEIGHT }}>
              <PlanPhoto uri={url} category={plan.category} />
            </View>
          ))}
        </ScrollView>
      )}
      <View
        testID="plan-hero-gradient"
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.gradient, { backgroundImage: HERO_GRADIENT }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { height: HERO_HEIGHT, overflow: 'hidden' },
  gradient: { position: 'absolute', top: 0, left: 0, right: 0, height: GRADIENT_HEIGHT },
});
