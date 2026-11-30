import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppRoutes } from '@/router';
import { Text } from '@/ui/components';
import { touchSlop, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

/** 13/600 de los enlaces legales. */
const legalType: TypeStyle = TypeScale.meta;

/**
 * «Política de datos» y «Términos y condiciones» (13/600 `muted`, 24 entre ellos): enlaces a los
 * documentos, en el pie del login (`FinalLogin`) y del registro (`FinalRegistro`).
 */
export function LegalLinks({ style }: { style?: StyleProp<ViewStyle> }) {
  const p = useTheme().palette;
  const router = useRouter();
  const slop = touchSlop(18);
  const link = (label: string, route: string) => (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      hitSlop={{ top: slop, bottom: slop, left: 8, right: 8 }}
      onPress={() => router.push(route as Href)}
    >
      {({ pressed }) => (
        <Text height={null} style={[legalType, { color: pressed ? p.ink : p.muted }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
  return (
    <View style={[styles.legal, style]}>
      {link('Política de datos', AppRoutes.legal('privacidad'))}
      {link('Términos y condiciones', AppRoutes.legal('terminos-viajeros'))}
    </View>
  );
}

const styles = StyleSheet.create({
  legal: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 24, rowGap: 4 },
});
