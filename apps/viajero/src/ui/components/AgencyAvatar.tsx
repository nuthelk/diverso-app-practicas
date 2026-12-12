import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/ui/theme';

import { Text } from './Text';

/** Lo que el avatar necesita de `AgencySummary` (core). */
export interface AgencyAvatarData {
  id: string;
  initials: string;
  logoUrl?: string | null;
}

/**
 * Logo de la agencia; sin logo (o si falla la carga), sus iniciales w800 (size × .38, ls .5) en
 * `onInverse` sobre `inverse`: igual para todas, el color lo pone el logo de cada una.
 */
export function AgencyAvatar({ agency, size = 46 }: { agency: AgencyAvatarData; size?: number }) {
  const p = useTheme().palette;
  const [failed, setFailed] = useState(false);
  const logo = agency.logoUrl;
  const hasLogo = !!logo && !failed;
  return (
    <View testID="agency-avatar" style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}>
      {hasLogo ? (
        <Image
          testID="agency-avatar-logo"
          source={{ uri: logo }}
          contentFit="cover"
          style={StyleSheet.absoluteFill}
          onError={() => setFailed(true)}
          accessible={false}
        />
      ) : (
        <View
          testID="agency-avatar-initials"
          style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: p.inverse }]}
        >
          <Text style={{ color: p.onInverse, fontWeight: '800', fontSize: size * 0.38, letterSpacing: 0.5 }}>
            {agency.initials}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
