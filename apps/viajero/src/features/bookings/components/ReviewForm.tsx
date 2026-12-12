import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatLongDate, type Booking } from '@/core';
import { Button, Card, Icon, Text } from '@/ui/components';
import { PlanPhoto } from '@/ui/components/plan';
import { RatingLabel, RatingPicker } from '@/ui/components/rating/Rating';
import { manropeFamily, tracking, useTheme, type TypeStyle } from '@/ui/theme';

import { bookingDay } from '../model/booking-format';
import type { ReviewViewModel } from '../view-models/useReviewViewModel';

/** Máximo del comentario (lo que admite el servidor). */
export const MAX_COMMENT = 500;
const COMMENT_LABEL = 'Cuenta cómo te fue (opcional)';

const type = (fontSize: number, weight: '500' | '600' | '700' | '800', lineHeight?: number, letterSpacing = 0): TypeStyle => ({
  fontSize,
  fontFamily: manropeFamily(weight),
  ...(lineHeight === undefined ? null : { lineHeight }),
  letterSpacing,
});
const planTitleType = type(16, '800', 20);
const planDateType = type(13, '600');
const questionType = type(21, '800', undefined, tracking(-0.01, 21));
const fieldLabelType = type(14, '700');
const fieldType = type(15, '500', 22);
const counterType = type(12, '600');
const verifiedType = type(13, '600');

/**
 * Formulario de la reseña verificada (`FinalResena`): el resumen del plan (foto de 64, título y
 * fecha larga), «¿Cómo estuvo tu experiencia?», las cinco estrellas (`RatingPicker`) y su etiqueta que
 * entra de abajo, el comentario opcional (150 de alto, máx. 500 con contador) y, fijos abajo,
 * «Publicar reseña» y «Reseña verificada…». Mientras envía —o ya publicada— todo queda bloqueado y el
 * botón muestra el progreso.
 */
export function ReviewForm({ vm, onSubmit }: { vm: ReviewViewModel; onSubmit: (comment: string) => void }) {
  const theme = useTheme();
  const p = theme.palette;
  const insets = useSafeAreaInsets();
  const [comment, setComment] = useState('');
  const [focused, setFocused] = useState(false);
  const locked = vm.submitting || vm.published;

  return (
    // Ni iOS ni Android (edge-to-edge desde el SDK 58) achican la ventana con el teclado: sin
    // `padding` en AMBAS taparía el comentario y «Publicar reseña». En web no hace nada.
    <KeyboardAvoidingView testID="review-keyboard" style={styles.flex} behavior="padding">
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.column}>
          {vm.booking !== null ? <PlanSummary booking={vm.booking} /> : null}
          <View style={styles.rating}>
            <Text height={null} accessibilityRole="header" style={[questionType, styles.centered, { color: p.ink }]}>
              ¿Cómo estuvo tu experiencia?
            </Text>
            <RatingPicker value={vm.rating} onChange={vm.rate} disabled={locked} />
            <RatingLabel rating={vm.rating} />
          </View>
          <View style={styles.field}>
            <Text height={null} style={[fieldLabelType, { color: p.ink }]}>
              {COMMENT_LABEL}
            </Text>
            <TextInput
              value={comment}
              onChangeText={setComment}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              accessibilityLabel={COMMENT_LABEL}
              placeholder="Lo que más te gustó, lo que mejorarías…"
              placeholderTextColor={p.muted}
              multiline
              numberOfLines={5}
              maxLength={MAX_COMMENT}
              editable={!locked}
              textAlignVertical="top"
              cursorColor={p.ink}
              selectionColor={p.ink}
              style={[
                fieldType,
                styles.input,
                { color: p.ink, backgroundColor: p.surface, borderColor: focused ? p.ink : p.checkboxBorder },
                focused ? theme.shadows.focusRing : null,
              ]}
            />
            <Text height={null} style={[counterType, styles.counter, { color: p.muted }]}>
              {`${comment.length}/${MAX_COMMENT}`}
            </Text>
          </View>
        </View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(16, insets.bottom) }]}>
        <View style={[styles.column, styles.footerColumn]}>
          <Button icon="send" label="Publicar reseña" loading={locked} onPress={() => onSubmit(comment)} />
          <View style={styles.verified}>
            <Icon name="shield-check" size={15} color={p.inkSecondary} />
            <Text height={null} style={[verifiedType, styles.shrink, { color: p.muted }]}>
              Reseña verificada: solo quien viajó puede opinar
            </Text>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

/** El plan que se reseña: foto de 64 (radio 16), título 16/800 y la fecha larga de la salida (día de Bogotá). */
function PlanSummary({ booking }: { booking: Booking }) {
  const p = useTheme().palette;
  const plan = booking.plan;
  if (plan === null) return null;
  const date = bookingDay(booking);
  return (
    <Card testID="review-plan" variant="inner" style={styles.summary}>
      <View testID="review-plan-photo" style={styles.photo}>
        <PlanPhoto uri={plan.mainPhoto} category={plan.category} size="card" recyclingKey={plan.id} />
      </View>
      <View style={styles.summaryTexts}>
        <Text height={null} style={[planTitleType, { color: p.ink }]}>
          {plan.title}
        </Text>
        {date !== null ? (
          <Text height={null} style={[planDateType, { color: p.muted }]}>
            {formatLongDate(date)}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingTop: 16, paddingHorizontal: 16, paddingBottom: 24 },
  column: { width: '100%', maxWidth: 460, alignSelf: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10 },
  photo: { width: 64, height: 64, borderRadius: 16, overflow: 'hidden' },
  summaryTexts: { flex: 1, minWidth: 0, gap: 3 },
  rating: { alignItems: 'center', gap: 14, marginTop: 34 },
  centered: { textAlign: 'center' },
  field: { gap: 8, marginTop: 32 },
  input: { height: 150, borderRadius: 20, borderWidth: 1.5, paddingVertical: 14, paddingHorizontal: 16 },
  counter: { alignSelf: 'flex-end' },
  footer: { paddingTop: 12, paddingHorizontal: 16 },
  footerColumn: { gap: 14 },
  verified: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  shrink: { flexShrink: 1 },
});
