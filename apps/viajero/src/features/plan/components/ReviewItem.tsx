import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { bogotaDay, formatDayMonth, todayInBogota, type PublicReview } from '@/core';
import { Icon, Text } from '@/ui/components';
import { usePlanPhotoSource } from '@/ui/components/plan';
import { manropeFamily, Radii, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { AgencyReply } from './AgencyReply';

const initialType: TypeStyle = { fontSize: 13, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const nameType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const commentType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('500'), lineHeight: 21, letterSpacing: 0 };
const planTitleType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('800'), letterSpacing: 0 };

/** Miniatura del plan en el enlace: 40 × 40 con radio 10. */
const THUMBNAIL = 40;

/** Primer grafema completo (no parte emojis); sin `Intl.Segmenter`, el primer punto de código. */
function firstCharacter(text: string): string {
  const Segmenter = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (Segmenter) {
    const first = new Segmenter('es', { granularity: 'grapheme' }).segment(text)[Symbol.iterator]().next();
    if (!first.done) return first.value.segment;
  }
  return Array.from(text)[0] ?? '';
}

/**
 * El día de la reseña en el reloj de Bogotá, corto: «27 nov»; con el año si no es el de hoy (en
 * Bogotá): «27 nov 2025». [now] se inyecta en pruebas.
 */
export function reviewDateText(createdAt: Date, now: Date = new Date()): string {
  return formatDayMonth(bogotaDay(createdAt), todayInBogota(now));
}

export interface ReviewItemProps {
  review: PublicReview;
  /** El de la agencia que responde (sin él, «Respuesta de la agencia»). */
  agencyName?: string | null;
  /**
   * Abre el plan de la reseña. Solo donde las reseñas son de varios planes (la agencia): con él, la
   * tarjeta muestra el enlace «Reseña del plan»; en la ficha del plan no va (ya se está ahí).
   */
  onOpenPlan?: (planId: string) => void;
}

/**
 * Una reseña verificada (OK-7; el mockup no la dibuja: tarjeta blanca como la de la agencia): avatar
 * menta con la inicial, nombre corto y el día debajo, estrellas de la marca, escudo de reseña
 * verificada y comentario. Nombre vacío o en blanco → «V» y «Viajero». Con [onOpenPlan], el enlace al
 * plan de la reseña ([ReviewPlanLink]). Si la agencia respondió, su respuesta va al final
 * ([AgencyReply]).
 */
export function ReviewItem({ review, agencyName, onOpenPlan }: ReviewItemProps) {
  const p = useTheme().palette;
  const name = review.authorName?.trim() ?? '';
  const comment = review.comment ?? '';
  return (
    <View testID="review-item" style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}>
      <View style={styles.row}>
        <View testID="review-avatar" style={[styles.avatar, { backgroundColor: p.mint }]}>
          <Text height={null} style={[initialType, { color: p.onMint }]}>
            {name === '' ? 'V' : firstCharacter(name).toUpperCase()}
          </Text>
        </View>
        <View style={styles.author}>
          <Text height={null} numberOfLines={1} style={[nameType, { color: p.ink }]}>
            {name === '' ? 'Viajero' : name}
          </Text>
          <Text testID="review-date" height={null} style={[TypeScale.caption, { color: p.muted }]}>
            {reviewDateText(review.createdAt)}
          </Text>
        </View>
        <View accessible accessibilityLabel={`${review.rating} de 5 estrellas`} style={styles.stars}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Icon key={i} name="star" size={14} color={i <= review.rating ? p.brand : p.starOff} />
          ))}
        </View>
        <View accessible accessibilityLabel="Reseña verificada: solo quien compró puede opinar">
          <Icon name="shield-check" size={15} color={p.brand} />
        </View>
      </View>
      {comment !== '' ? <Text style={[commentType, styles.comment, { color: p.body }]}>{comment}</Text> : null}
      {onOpenPlan ? <ReviewPlanLink review={review} onPress={() => onOpenPlan(review.planId)} /> : null}
      {review.reply !== null ? <AgencyReply reply={review.reply} agencyName={agencyName} /> : null}
    </View>
  );
}

/**
 * «Reseña del plan» + el título (una línea) con su miniatura y un chevron: un solo enlace («Ver el
 * plan {título}») que abre la ficha. Borde de 1 `border` y no el fondo `background` de la respuesta:
 * que no se confundan.
 */
function ReviewPlanLink({ review, onPress }: { review: PublicReview; onPress: () => void }) {
  const p = useTheme().palette;
  return (
    <Pressable
      testID="review-plan-link"
      accessibilityRole="link"
      accessibilityLabel={`Ver el plan ${review.planTitle}`}
      onPress={onPress}
      style={({ pressed }) => [styles.planLink, { borderColor: p.border, opacity: pressed ? 0.7 : 1 }]}
    >
      <PlanThumbnail uri={review.planPhotoUrl} recyclingKey={review.planId} />
      <View style={styles.planTexts}>
        <Text height={null} style={[TypeScale.caption, { color: p.muted }]}>
          Reseña del plan
        </Text>
        <Text height={null} numberOfLines={1} ellipsizeMode="tail" style={[planTitleType, { color: p.ink }]}>
          {review.planTitle}
        </Text>
      </View>
      <Icon name="chevron-right" size={18} color={p.muted} />
    </Pressable>
  );
}

/**
 * La primera foto del plan en 40 × 40, en su copia liviana (y la principal si la copia no carga, como
 * `PlanPhoto` con `size="card"`). Sin foto, o si tampoco carga, la menta con el ícono de imagen
 * (`resenas_publicas` no trae la categoría, así que no hay emoji como en `PlanPhoto`). El fallo se
 * recuerda por URL, como `PlanPhoto`.
 */
function PlanThumbnail({ uri, recyclingKey }: { uri: string | null; recyclingKey: string }) {
  const p = useTheme().palette;
  const { source, onError } = usePlanPhotoSource(uri, 'card');
  return (
    <View testID="review-plan-thumbnail" style={[styles.thumbnail, { backgroundColor: p.mint }]}>
      {source === null ? (
        <View testID="review-plan-photo-fallback" style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: p.mint }]}>
          <Icon name="image" size={18} color={p.onMint} />
        </View>
      ) : (
        <Image
          testID="review-plan-photo"
          source={{ uri: source }}
          contentFit="cover"
          recyclingKey={recyclingKey}
          style={StyleSheet.absoluteFill}
          onError={onError}
          accessible={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, borderRadius: Radii.photo, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  author: { flex: 1, minWidth: 0 },
  avatar: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  stars: { flexDirection: 'row', gap: 1 },
  comment: { marginTop: 10 },
  planLink: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  planTexts: { flex: 1, minWidth: 0 },
  thumbnail: { width: THUMBNAIL, height: THUMBNAIL, borderRadius: 10, overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
