import { StyleSheet, View } from 'react-native';

import type { Review } from '@/core';
import { Icon, Text } from '@/ui/components';
import { manropeFamily, Radii, useTheme, type TypeStyle } from '@/ui/theme';

import { AgencyReply } from './AgencyReply';

const initialType: TypeStyle = { fontSize: 13, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const nameType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const commentType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('500'), lineHeight: 21, letterSpacing: 0 };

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
 * Una reseña verificada al final de la ficha (OK-7; el mockup no la dibuja: tarjeta blanca como la de
 * la agencia): avatar menta con la inicial, nombre, estrellas de la marca, escudo de reseña
 * verificada y comentario. Nombre vacío o en blanco → «V» y «Viajero» (el nombre de reseñas ajenas
 * llega null por RLS: se mantiene, S5). Si la agencia respondió, su respuesta va debajo
 * ([AgencyReply]); [agencyName] es el de la agencia del plan (sin él, «Respuesta de la agencia»).
 */
export function ReviewItem({ review, agencyName }: { review: Review; agencyName?: string | null }) {
  const p = useTheme().palette;
  const name = review.travelerName?.trim() ?? '';
  const comment = review.comment ?? '';
  return (
    <View testID="review-item" style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}>
      <View style={styles.row}>
        <View testID="review-avatar" style={[styles.avatar, { backgroundColor: p.mint }]}>
          <Text height={null} style={[initialType, { color: p.onMint }]}>
            {name === '' ? 'V' : firstCharacter(name).toUpperCase()}
          </Text>
        </View>
        <Text height={null} numberOfLines={1} style={[nameType, styles.flex, { color: p.ink }]}>
          {name === '' ? 'Viajero' : review.travelerName}
        </Text>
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
      {review.reply !== null ? <AgencyReply reply={review.reply} agencyName={agencyName} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, borderRadius: Radii.photo, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  flex: { flex: 1 },
  avatar: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  stars: { flexDirection: 'row', gap: 1 },
  comment: { marginTop: 10 },
});
