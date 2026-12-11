import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { AgencySummary } from '@/core';
import { AgencyAvatar, Icon, Text } from '@/ui/components';
import { NewPlanBadge } from '@/ui/components/plan';
import { manropeFamily, useTheme, type TypeStyle } from '@/ui/theme';

import { agencyRatingLabel } from '../model/agency-format';

/**
 * Portada de una agencia (la foto de su plan mejor puntuado, `portada_url`) que llena su marco. Sin
 * foto, o si no carga, la menta con la tienda (como el emoji de `PlanPhoto`). El fallo se recuerda por
 * URL: si llega otra portada se vuelve a intentar.
 */
export function AgencyCover({ agency }: { agency: Pick<AgencySummary, 'id' | 'coverUrl'> }) {
  const p = useTheme().palette;
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const uri = agency.coverUrl;
  if (uri === null || failedUri === uri) {
    return (
      <View testID="agency-cover-fallback" style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: p.mint }]}>
        <Icon name="storefront" size={40} color={p.onMint} />
      </View>
    );
  }
  return (
    <Image
      testID="agency-cover-photo"
      source={{ uri }}
      contentFit="cover"
      recyclingKey={agency.id}
      style={StyleSheet.absoluteFill}
      onError={() => setFailedUri(uri)}
      accessible={false}
    />
  );
}

/**
 * El avatar de la agencia (logo o iniciales sobre su color, `AgencyAvatar`) dentro de un aro del color
 * de lo que tiene detrás, para que se despegue de la portada que monta: 52 con aro de 3 blanco en la
 * tarjeta, 68 con aro de 4 del fondo en la página (`box-sizing: border-box`: el aro va por dentro).
 */
export function AgencyAvatarRing({
  agency,
  size,
  ring,
  color,
  style,
  testID,
}: {
  agency: AgencySummary;
  size: number;
  ring: number;
  color: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <View
      testID={testID}
      style={[
        styles.center,
        { width: size, height: size, borderRadius: size / 2, borderWidth: ring, borderColor: color, backgroundColor: color },
        style,
      ]}
    >
      <AgencyAvatar agency={agency} size={size - ring * 2} />
    </View>
  );
}

/** Dónde va la meta: la tarjeta de la lista (13, ★ 13) o la página (14, ★ 15). */
export type AgencyMetaSize = 'card' | 'page';

const metaType = (fontSize: number, weight: '600' | '800', lineHeight: number): TypeStyle => ({
  fontSize,
  lineHeight,
  fontFamily: manropeFamily(weight),
  letterSpacing: 0,
});

const metaSizes: Record<AgencyMetaSize, { star: number; starGap: number; columnGap: number; value: TypeStyle; strong: TypeStyle }> = {
  card: { star: 13, starGap: 3, columnGap: 10, value: metaType(13, '600', 18), strong: metaType(13, '800', 18) },
  page: { star: 15, starGap: 4, columnGap: 12, value: metaType(14, '600', 20), strong: metaType(14, '800', 20) },
};

/**
 * «★ 4.7 (17) · Fredonia · 3 planes» (`FinalAgencias`, `FinalAgencia`): el puntaje en 800 `ink` con la
 * estrella de la marca («Nueva» sin reseñas), la ciudad y los planes en 600 `muted`. Se parte en otra
 * línea si no cabe (`wrap`; en el canvas se cortaba «Santa Fe de Antioquia»), y una ciudad que sola no
 * cabe se parte también: nada se recorta.
 */
export function AgencyMeta({ agency, size, testID }: { agency: AgencySummary; size: AgencyMetaSize; testID?: string }) {
  const p = useTheme().palette;
  const { star, starGap, columnGap, value, strong } = metaSizes[size];
  const rating = agencyRatingLabel(agency);
  return (
    <View testID={testID} style={[styles.meta, { columnGap }]}>
      {rating === null ? (
        <NewPlanBadge />
      ) : (
        <View style={[styles.rating, { gap: starGap }]}>
          <Icon name="star" size={star} color={p.brand} />
          <Text height={null} style={[strong, { color: p.ink }]}>
            {rating}
          </Text>
        </View>
      )}
      {agency.city !== '' ? (
        <Text height={null} style={[value, styles.shrink, { color: p.muted }]}>
          {agency.city}
        </Text>
      ) : null}
      <Text height={null} style={[value, { color: p.muted }]}>
        {agency.plansText}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 2 },
  rating: { flexDirection: 'row', alignItems: 'center' },
  shrink: { flexShrink: 1 },
});
