import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Booking } from '@/core';
import { copyText } from '@/features/shared/device/clipboard';
import { showSnackbar, SnackbarHost } from '@/features/shared/components/snackbar';
import { AppRoutes } from '@/router';
import { BottomActionBar, Button, Text } from '@/ui/components';
import { Appear } from '@/ui/components/motion';
import { Radii, tracking, useTheme } from '@/ui/theme';

import { BookingCode } from '../components/BookingCode';
import { font } from '../components/checkout-type';
import { ConfirmationCheck } from '../components/ConfirmationCheck';
import { ConfirmedItinerary } from '../components/ConfirmedItinerary';
import { TripDetail } from '../components/TripDetail';
import { itineraryPreview } from '../model/confirmation-text';
import { goTo } from '../navigation/go-to';

/** Ancho máximo de la columna en pantallas anchas. */
const MAX_WIDTH = 460;
/** Del borde de arriba al check: los 72 del mockup menos sus 47 de barra de estado. */
const TOP_AIR = 25;
/** Aire entre el aviso y la barra de abajo. */
const SNACKBAR_ABOVE_BAR = 20;
/**
 * Demoras de cada bloque (`animation-delay` del mockup): el título y el subtítulo entran mientras
 * termina el pop del check; luego el código, el detalle y el itinerario.
 */
const ENTRANCE_DELAYS = { title: 380, subtitle: 440, code: 520, detail: 600, itinerary: 680 } as const;

/** Margen lateral de la pantalla. */
const SIDE = 16;

const titleType = font(28, '800', 34, tracking(-0.02, 28));
const subtitleType = font(15, '500', 22);

/**
 * Confirmación (`FinalConfirmacion`; Anexo 4: KPI < 5 min), cargada del backend por id para
 * sobrevivir a una recarga en web: el check que hace pop y «¡Listo, nos vemos ahí!» en la cabecera teñida
 * (`mint`, de borde a borde y detrás de la barra de estado), el código con
 * «Copiar código», el detalle con el pago y el itinerario, que entran escalonados (620 ms, 16 px), y
 * la barra con «Ver mis reservas» / «Seguir explorando». Con reduce motion todo aparece de una.
 */
export function BookingSuccessView({ booking }: { booking: Booking }) {
  const p = useTheme().palette;
  const router = useRouter();
  const top = useSafeAreaInsets().top;
  const [barHeight, setBarHeight] = useState<number | null>(null);
  const itinerary = itineraryPreview(booking.plan?.itinerary ?? []);

  const copyCode = () => {
    copyText(booking.code);
    showSnackbar('Código copiado.');
  };

  return (
    <View testID="booking-success" style={[styles.screen, { backgroundColor: p.background }]}>
      <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: top + TOP_AIR }]}>
        <View style={styles.column}>
          <View
            testID="confirmation-header"
            style={[styles.header, { backgroundColor: p.mint, marginTop: -(top + TOP_AIR), paddingTop: top + TOP_AIR }]}
          >
            <ConfirmationCheck />
            <Appear entrance="confirmation" delay={ENTRANCE_DELAYS.title}>
              <Text accessibilityRole="header" height={null} style={[titleType, styles.centered, { color: p.ink }]}>
                ¡Listo, nos vemos ahí!
              </Text>
            </Appear>
            <Appear entrance="confirmation" delay={ENTRANCE_DELAYS.subtitle}>
              <Text height={null} style={[subtitleType, styles.centered, { color: p.body }]}>
                Tu reserva está confirmada y el cupo es tuyo.
              </Text>
            </Appear>
          </View>
          <Appear entrance="confirmation" delay={ENTRANCE_DELAYS.code}>
            <BookingCode code={booking.code} onCopy={copyCode} />
          </Appear>
          <Appear entrance="confirmation" delay={ENTRANCE_DELAYS.detail}>
            <TripDetail booking={booking} />
          </Appear>
          {itinerary.days.length > 0 ? (
            <Appear entrance="confirmation" delay={ENTRANCE_DELAYS.itinerary}>
              <ConfirmedItinerary preview={itinerary} />
            </Appear>
          ) : null}
        </View>
      </ScrollView>
      <BottomActionBar testID="confirmation-bar" style={styles.bar} onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}>
        <Button size="medium" label="Ver mis reservas" onPress={() => goTo(router, AppRoutes.bookings)} />
        <Button variant="text" label="Seguir explorando" onPress={() => goTo(router, AppRoutes.explore)} />
      </BottomActionBar>
      <SnackbarHost bottomOffset={barHeight === null ? undefined : barHeight + SNACKBAR_ABOVE_BAR} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: SIDE, paddingBottom: 24 },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: 16 },
  // Sale del relleno de la pantalla: el fondo llega a los bordes y el contenido no se mueve.
  header: {
    alignItems: 'center',
    gap: 14,
    marginHorizontal: -SIDE,
    marginBottom: 4,
    paddingHorizontal: SIDE,
    paddingBottom: 26,
    borderBottomLeftRadius: Radii.card,
    borderBottomRightRadius: Radii.card,
  },
  centered: { textAlign: 'center' },
  bar: { gap: 8 },
});
