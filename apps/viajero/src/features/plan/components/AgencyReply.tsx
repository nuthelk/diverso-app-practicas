import { StyleSheet, View } from 'react-native';

import { bogotaDay, formatDateInText, type ReviewReply } from '@/core';
import { Icon, Text } from '@/ui/components';
import { manropeFamily, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

const headingType: TypeStyle = { fontSize: 13, fontFamily: manropeFamily('800'), letterSpacing: 0 };
/** Como el comentario de la reseña. */
const replyType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('500'), lineHeight: 21, letterSpacing: 0 };

/** «Respuesta de Rutas de Antioquia»; sin el nombre de la agencia (o en blanco), «Respuesta de la agencia». */
export function replyHeading(agencyName: string | null | undefined): string {
  const name = agencyName?.trim() ?? '';
  return name === '' ? 'Respuesta de la agencia' : `Respuesta de ${name}`;
}

/** El día de la respuesta en el reloj de Bogotá («26 de octubre de 2026»), como todo lo que ve el viajero. */
function replyDate(reply: ReviewReply): string {
  return formatDateInText(bogotaDay(reply.createdAt));
}

/**
 * La respuesta pública de la agencia debajo de una reseña (solo lectura). Recuadro `background`
 * dentro de la tarjeta blanca, corrido bajo el nombre del autor para que se lea subordinado a la
 * reseña: quién responde, el día (con «· editada» si la agencia la cambió) y el texto entero, como el
 * comentario (sin recortar). Ningún texto tiene tope de líneas ni alto fijo: con letra grande crece.
 * El lector la lee como un solo grupo («Respuesta de …, 26 de octubre de 2026, editada: …»).
 */
export function AgencyReply({ reply, agencyName }: { reply: ReviewReply; agencyName?: string | null }) {
  const p = useTheme().palette;
  const heading = replyHeading(agencyName);
  const date = replyDate(reply);
  const edited = reply.editedAt !== null;
  return (
    <View
      testID="review-reply"
      accessible
      accessibilityLabel={`${heading}, ${date}${edited ? ', editada' : ''}: ${reply.text}`}
      style={[styles.box, { backgroundColor: p.background }]}
    >
      <View style={styles.headingRow}>
        <Icon name="storefront" size={15} color={p.brand} />
        <Text height={null} style={[headingType, styles.flex, { color: p.ink }]}>
          {heading}
        </Text>
      </View>
      <Text height={null} style={[TypeScale.caption, { color: p.muted }]}>
        {edited ? `${date} · editada` : date}
      </Text>
      <Text style={[replyType, styles.text, { color: p.body }]}>{reply.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // 39 = avatar (30) + separación (9) de `ReviewItem`: arranca bajo el nombre del autor.
  box: { marginTop: 12, marginLeft: 39, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, gap: 2 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flex: { flex: 1 },
  text: { marginTop: 6 },
});
