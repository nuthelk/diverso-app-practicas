import { useRouter, type Href } from 'expo-router';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { AgencySummary } from '@/core';
import { AppRoutes } from '@/router';
import { Text } from '@/ui/components';
import { PressableScale } from '@/ui/components/motion';
import { RntBadge } from '@/ui/components/plan';
import { Radii, TypeScale, useTheme } from '@/ui/theme';

import { agencyAccessibilityLabel } from '../model/agency-format';
import { AgencyAvatarRing, AgencyCover, AgencyMeta } from './AgencyParts';

/** Portada de la tarjeta (`FinalAgencias`). */
export const AGENCY_CARD_COVER_HEIGHT = 112;
const AVATAR_SIZE = 52;
const AVATAR_RING = 3;
/** Cuánto sube el avatar sobre la portada. */
const AVATAR_OVERLAP = 24;

/**
 * Tarjeta de la lista de agencias (`FinalAgencias`): `surface` con borde y radio 26; la portada de 112
 * con «Verificada RNT» arriba a la derecha; debajo el avatar de 52 con su aro blanco, montado 24 sobre
 * la portada, el nombre (16/800, una línea) y la meta «★ 4.7 (17) · Fredonia · 3 planes», que se parte
 * si no cabe. Toda la tarjeta es un botón (nombre accesible con el resumen) que abre `/agencia/{id}` y
 * se achica a .985 al presionar (lista).
 *
 * El avatar tiene que quedar ENCIMA de la portada (en el canvas la tapaba hasta el `z-index: 1`): el
 * cuerpo va después de la portada en el árbol y además con `zIndex: 1`, así lo decide el orden de los
 * hermanos y no la plataforma.
 *
 * `memo`: la lista solo cambia al cargar o reordenar.
 */
export const AgencyCard = memo(function AgencyCard({ agency }: { agency: AgencySummary }) {
  const p = useTheme().palette;
  const router = useRouter();
  const testID = `agency-card-${agency.id}`;
  return (
    <PressableScale
      scale="list"
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={agencyAccessibilityLabel(agency)}
      onPress={() => router.push(AppRoutes.agency(agency.id) as Href)}
      style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}
    >
      <View testID={`${testID}-cover`} style={styles.cover}>
        <AgencyCover agency={agency} />
        <RntBadge style={styles.badge} />
      </View>
      <View style={styles.body}>
        <AgencyAvatarRing
          testID={`${testID}-avatar`}
          agency={agency}
          size={AVATAR_SIZE}
          ring={AVATAR_RING}
          color={p.surface}
          style={styles.avatar}
        />
        <View style={styles.texts}>
          <Text numberOfLines={1} ellipsizeMode="tail" style={[TypeScale.cardTitle, { color: p.ink }]}>
            {agency.name}
          </Text>
          <AgencyMeta testID={`${testID}-meta`} agency={agency} size="card" />
        </View>
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  // En la rejilla de pantallas anchas llena la celda (las filas quedan parejas).
  card: { flexGrow: 1, borderWidth: 1, borderRadius: Radii.listCard, overflow: 'hidden' },
  cover: { height: AGENCY_CARD_COVER_HEIGHT },
  badge: { position: 'absolute', top: 10, right: 10 },
  // Después de la portada y por encima de ella: el avatar sube 24 sobre la foto.
  body: { zIndex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, paddingBottom: 14 },
  avatar: { marginTop: -AVATAR_OVERLAP },
  texts: { flex: 1, minWidth: 0, gap: 3, paddingTop: 10 },
});
