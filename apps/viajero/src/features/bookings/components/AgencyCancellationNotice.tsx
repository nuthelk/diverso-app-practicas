import { StyleSheet, View } from 'react-native';

import { Button, Icon, Text } from '@/ui/components';
import { manropeFamily, Radii, useTheme, type TypeStyle } from '@/ui/theme';

import type { AgencyCancellationNotice as Notice } from '../model/booking-format';

const type = (fontSize: number, weight: '600' | '700' | '800', lineHeight: number): TypeStyle => ({
  fontSize,
  fontFamily: manropeFamily(weight),
  lineHeight,
  letterSpacing: 0,
});

/** La tarjeta de «Mis reservas» lo lleva compacto; el detalle, a la medida de su tarjeta de datos. */
const SIZES = {
  card: { title: type(13, '800', 18), line: type(12, '600', 17), refund: type(12, '700', 17), icon: 16, padding: 12, gap: 4, radius: Radii.includeChip },
  detail: { title: type(15, '800', 20), line: type(14, '600', 20), refund: type(14, '700', 20), icon: 20, padding: 16, gap: 6, radius: Radii.field },
} as const;

/** Entre el ícono y el título; el motivo y la garantía van alineados con el título. */
const ICON_GAP = 8;
/** El botón de texto trae 12 de relleno a cada lado (como en la tarjeta de datos del detalle). */
const TEXT_BUTTON_PADDING = 12;

export interface AgencyCancellationNoticeProps {
  notice: Notice;
  /** `card`: dentro de la tarjeta de «Mis reservas» (el motivo se corta a 3 líneas); `detail`: entero. */
  size: 'card' | 'detail';
  testID: string;
  /** La ayuda por WhatsApp de T4 dentro del aviso (solo el detalle; sin número, nada). */
  onHelp?: () => void;
}

/**
 * El aviso de D-f cuando la agencia canceló la salida: en `dangerContainer` (el rojo suave de
 * «Cancelada»), el ícono de alerta con «La agencia canceló esta salida», el motivo y la garantía
 * («Te devolvemos el 100 %: …» o «No alcanzaste a pagar…»). En el detalle el texto es UNA parada del
 * lector de pantalla y, si hay WhatsApp de ayuda, debajo va «¿Necesitas ayuda con esta reserva?» (T4).
 * En la tarjeta va dentro de su botón, que ya lo resume en su nombre (`bookingAccessibilityLabel`).
 */
export function AgencyCancellationNotice({ notice, size, testID, onHelp }: AgencyCancellationNoticeProps) {
  const p = useTheme().palette;
  const s = SIZES[size];
  const color = { color: p.onDangerContainer };
  const indent = { paddingLeft: s.icon + ICON_GAP };
  return (
    <View
      testID={testID}
      style={[styles.box, { backgroundColor: p.dangerContainer, padding: s.padding, borderRadius: s.radius, gap: s.gap }]}
    >
      <View testID={`${testID}-text`} accessible={size === 'detail'} style={{ gap: s.gap }}>
        <View style={styles.titleRow}>
          <Icon name="alert-circle" size={s.icon} color={p.onDangerContainer} style={styles.icon} />
          <Text height={null} style={[s.title, styles.shrink, color]}>
            {notice.title}
          </Text>
        </View>
        {notice.reason !== null ? (
          <Text
            height={null}
            numberOfLines={size === 'card' ? 3 : undefined}
            ellipsizeMode="tail"
            style={[s.line, indent, color]}
          >
            {notice.reason}
          </Text>
        ) : null}
        <Text height={null} style={[s.refund, indent, color]}>
          {notice.refund}
        </Text>
      </View>
      {onHelp ? (
        <Button
          variant="text"
          icon="message-circle"
          label="¿Necesitas ayuda con esta reserva?"
          accessibilityLabel="¿Necesitas ayuda con esta reserva? Escríbenos por WhatsApp"
          accessibilityHint="Abre WhatsApp con tu código de reserva"
          onPress={onHelp}
          style={[styles.help, { marginLeft: s.icon + ICON_GAP - TEXT_BUTTON_PADDING }]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'stretch' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: ICON_GAP },
  icon: { marginTop: 1 },
  shrink: { flex: 1, minWidth: 0 },
  help: { alignSelf: 'flex-start' },
});
