import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';

import type { Plan } from '@/core';
import { ON_PHOTO, PlanPhoto } from '@/ui/components/plan';
import { useReduceMotion } from '@/ui/theme';

import type { PlanPhotoRef } from '../navigation/plan-transition';

/** Alto de la foto de la ficha (`FinalPlan`: 390 × 340). */
export const HERO_HEIGHT = 340;
/** La hoja monta los últimos 28 de la foto (y = 312 en `FinalPlan`) y los tapa con su radio. */
export const SHEET_OVERLAP = 28;
/** Velo de arriba para que se lean la barra de estado y los botones (120 px, 35 % → 0). */
const GRADIENT_HEIGHT = 120;
/** Es una foto (igual en claro y en oscuro): el verde de `ink` del mockup, no un token de la paleta. */
const HERO_GRADIENT = 'linear-gradient(180deg, rgba(16, 38, 29, 0.35), rgba(16, 38, 29, 0))';

/** Puntos de página: 6 × 6 al 60 %; el activo, 18 × 6 entero. Sobre lo que tapa la hoja, a 12. */
const DOT = 6;
const ACTIVE_DOT = 18;
const INACTIVE_OPACITY = 0.6;
const DOTS_ABOVE_SHEET = 12;
/** Sombra suave: los puntos blancos se leen también sobre cielo o agua clara. */
const DOT_SHADOW = '0 1px 3px rgba(0, 0, 0, 0.35)';

/**
 * Cuánto está activo el punto [index] con la galería en [page] (en fotos, con decimales mientras se
 * desliza): 1 en su foto y baja hasta 0 a una foto de distancia, así sigue al dedo. Con reduce motion,
 * de una: activo solo el de la foto más cercana (worklet).
 */
export function dotActivity(page: number, index: number, reduceMotion: boolean): number {
  'worklet';
  if (reduceMotion) return Math.round(page) === index ? 1 : 0;
  return Math.max(0, 1 - Math.abs(page - index));
}

export interface PlanGalleryProps {
  plan: Plan;
  /** El contenedor de la foto (nodo medible): el *container transform* lo mide al volver. */
  heroRef?: PlanPhotoRef;
  /** Dónde escribir el desplazamiento de la galería (la ficha lo lee para saber qué foto se ve). */
  scrollX?: SharedValue<number>;
  /** expo-image dibujó la primera foto: el *container transform* la espera para crecer (L28). */
  onHeroDisplay?: () => void;
  /**
   * Solo la primera foto (mientras se abre desde una tarjeta): las demás llegan con la apertura quieta.
   * La primera es el MISMO elemento en los dos casos (misma `key` y lugar).
   */
  firstPhotoOnly?: boolean;
  /** Los puntos de página (con más de una foto). Sin ellos, el primer render es solo la foto. */
  dots?: boolean;
  /** El dedo empezó a deslizar la galería (la ficha monta ahí las fotos que faltaban). */
  onDragStart?: () => void;
}

/**
 * Foto de la ficha: 340 a todo el ancho, arriba del scroll de la ficha (sube con la hoja). Con
 * varias fotos, galería que se desliza de lado y se detiene en cada una (es otro eje: el scroll
 * vertical no se la come), con puntos de página abajo al centro y cada foto anunciada «Foto n de
 * total»; sin fotos, el emoji de la categoría sobre menta (`PlanPhoto`). Con una sola foto es
 * decorativa. El contenedor es un nodo nativo medible (`collapsable={false}`): el *container
 * transform* (T10) crece hasta aquí (con scroll 0 está en y = 0) y lo vuelve a medir al volver.
 */
export function PlanGallery({
  plan,
  heroRef,
  scrollX: externalScrollX,
  onHeroDisplay,
  firstPhotoOnly = false,
  dots = true,
  onDragStart,
}: PlanGalleryProps) {
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const total = plan.photos.length;
  // Las etiquetas («Foto 1 de 3») cuentan todas aunque todavía se pinte una: la primera no cambia.
  const pages = firstPhotoOnly ? plan.photos.slice(0, 1) : plan.photos;
  // El desplazamiento de la galería en el hilo de UI: los puntos lo siguen sin re-pintar React.
  const ownScrollX = useSharedValue(0);
  const scrollX = externalScrollX ?? ownScrollX;
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.set(event.contentOffset.x);
    },
  });
  return (
    <View ref={heroRef} testID="plan-hero" collapsable={false} style={styles.hero}>
      {total === 0 ? (
        <PlanPhoto uri={null} category={plan.category} />
      ) : (
        <Animated.ScrollView
          testID="plan-gallery"
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
          onScrollBeginDrag={onDragStart}
          style={StyleSheet.absoluteFill}
        >
          {pages.map((url, i) => (
            <View
              key={`${i}-${url}`}
              accessible={total > 1}
              accessibilityRole={total > 1 ? 'image' : undefined}
              accessibilityLabel={total > 1 ? `Foto ${i + 1} de ${total}` : undefined}
              style={{ width, height: HERO_HEIGHT }}
            >
              {/*
                La principal (a todo el ancho). La primera es la que crece desde la tarjeta, que bajó la
                copia liviana: esa copia la tapa mientras llega la principal (sin ella crecía vacía).
              */}
              <PlanPhoto
                uri={url}
                category={plan.category}
                cardPlaceholder={i === 0}
                onDisplay={i === 0 ? onHeroDisplay : undefined}
              />
            </View>
          ))}
        </Animated.ScrollView>
      )}
      <View
        testID="plan-hero-gradient"
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.gradient, { backgroundImage: HERO_GRADIENT }]}
      />
      {total > 1 && dots ? (
        <View
          testID="gallery-dots"
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.dots}
        >
          {plan.photos.map((url, i) => (
            <PageDot key={`${i}-${url}`} index={i} scrollX={scrollX} pageWidth={width} reduceMotion={reduceMotion} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Copia de la foto de la ficha para la vuelta desde la ficha scrolleada: el scroll recorta lo que de
 * la foto quedó arriba, y al achicarse la ficha hacia la tarjeta esa parte tiene que verse. Va FUERA
 * del scroll y detrás de él, en el lugar real de la foto ([top], negativo), con la foto [page] de la
 * galería y el mismo degradado; mientras la ficha no se achica, la foto del scroll la tapa entera.
 */
export function PlanHeroStandIn({ plan, top, page }: { plan: Plan; top: number; page: number }) {
  const uri = plan.photos[Math.min(page, plan.photos.length - 1)] ?? null;
  return (
    <View
      testID="plan-hero-stand-in"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.standIn, { top }]}
    >
      <PlanPhoto uri={uri} category={plan.category} />
      <View style={[styles.gradient, { backgroundImage: HERO_GRADIENT }]} />
    </View>
  );
}

function PageDot({
  index,
  scrollX,
  pageWidth,
  reduceMotion,
}: {
  index: number;
  scrollX: SharedValue<number>;
  pageWidth: number;
  reduceMotion: boolean;
}) {
  const shape = useAnimatedStyle(() => {
    const t = dotActivity(scrollX.get() / pageWidth, index, reduceMotion);
    return { width: DOT + (ACTIVE_DOT - DOT) * t, opacity: INACTIVE_OPACITY + (1 - INACTIVE_OPACITY) * t };
  });
  return <Animated.View testID={`gallery-dot-${index}`} style={[styles.dot, shape]} />;
}

const styles = StyleSheet.create({
  hero: { height: HERO_HEIGHT, overflow: 'hidden' },
  standIn: { position: 'absolute', left: 0, right: 0, height: HERO_HEIGHT, overflow: 'hidden' },
  gradient: { position: 'absolute', top: 0, left: 0, right: 0, height: GRADIENT_HEIGHT },
  dots: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: SHEET_OVERLAP + DOTS_ABOVE_SHEET,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: { height: DOT, borderRadius: DOT / 2, backgroundColor: ON_PHOTO, boxShadow: DOT_SHADOW },
});
