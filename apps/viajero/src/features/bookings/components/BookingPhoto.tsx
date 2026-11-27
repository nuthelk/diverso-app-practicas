import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EMOJI_EXPERIENCE_CATEGORY, type Booking } from '@/core';
import { Icon, Text } from '@/ui/components';
import { AppText, useTheme } from '@/ui/theme';

/**
 * Foto del plan de una reserva (`FotoReserva`) que llena a su contenedor, o un respaldo menta con el
 * emoji de la categoría (o una maleta si la reserva no trae el plan). El historial ya no se
 * desatura: `FinalReservas` lo apaga bajando la tarjeta entera al 85 %.
 */
export function BookingPhoto({ booking }: { booking: Booking }) {
  const p = useTheme().palette;
  const plan = booking.plan;
  const photo = plan?.mainPhoto ?? null;
  const [failed, setFailed] = useState(false);

  const fallback = (testID?: string) => (
    <View testID={testID} style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: p.mint }]}>
      {plan === null ? (
        <Icon name="luggage_rounded" size={40} color={p.onMint} />
      ) : (
        <Text accessible={false} importantForAccessibility="no" style={{ fontSize: AppText.photoEmoji }}>
          {EMOJI_EXPERIENCE_CATEGORY[plan.category]}
        </Text>
      )}
    </View>
  );

  if (photo === null) return fallback('booking-no-photo');
  if (failed) return fallback();
  return (
    <Image
      testID="booking-photo"
      source={{ uri: photo }}
      contentFit="cover"
      recyclingKey={booking.id}
      style={StyleSheet.absoluteFill}
      onError={() => setFailed(true)}
      accessible={false}
    />
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
