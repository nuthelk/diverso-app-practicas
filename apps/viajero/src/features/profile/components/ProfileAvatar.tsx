import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { Text } from '@/ui/components';
import { manropeFamily, timingConfig, Timings, useReduceMotion, useTheme, type TypeStyle } from '@/ui/theme';

/** Desde dónde crece al hacer pop (`fpfPop`: `scale(.85)` → `none`). */
const POP_FROM = 0.85;

export interface ProfileAvatarProps {
  /** 92 en la tarjeta de «Perfil», 72 en la hoja «Editar perfil». */
  size: number;
  initial: string;
  /** URL firmada (o el archivo local de una foto recién elegida); null sin foto. */
  photoUri: string | null;
  /**
   * Clave de la caché de `expo-image` (`ProfilePhoto.cacheKey`: ruta + versión del objeto): no cambia
   * al volver a firmar la URL, pero sí cuando se pisa la foto (la ruta del avatar es siempre la misma).
   */
  photoKey: string | null;
  /** Cada vez que sube (después de montar), hace pop. */
  pop: number;
  /** Del círculo; la foto lleva `{testID}-photo`. */
  testID?: string;
}

/**
 * Avatar redondo de `FinalPerfil`: la foto, o la inicial blanca 800 (36 en 92, 28 en 72) sobre la
 * marca; si la foto no carga, la inicial. Al guardar hace pop: de .85 a 1 en 420 ms con el resorte
 * de las hojas (`Timings.avatarPop`); con reduce motion no se mueve. La inicial va oculta al lector
 * (el nombre está al lado); la foto se anuncia «Foto de perfil».
 */
export function ProfileAvatar({ size, initial, photoUri, photoKey, pop, testID }: ProfileAvatarProps) {
  const p = useTheme().palette;
  const reduceMotion = useReduceMotion();
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const showPhoto = photoUri !== null && photoUri !== failedUri;

  const scale = useSharedValue(1);
  const shownPop = useRef(pop);
  useEffect(() => {
    if (pop === shownPop.current) return;
    shownPop.current = pop;
    if (reduceMotion) return;
    scale.set(withSequence(withTiming(POP_FROM, { duration: 0 }), withTiming(1, timingConfig(Timings.avatarPop, false))));
  }, [pop, reduceMotion, scale]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  const initialType: TypeStyle = { fontSize: Math.round(size * 0.39), fontFamily: manropeFamily('800'), letterSpacing: 0 };
  return (
    <Animated.View
      testID={testID}
      accessible={showPhoto}
      accessibilityRole={showPhoto ? 'image' : undefined}
      accessibilityLabel={showPhoto ? 'Foto de perfil' : undefined}
      importantForAccessibility={showPhoto ? 'yes' : 'no-hide-descendants'}
      accessibilityElementsHidden={!showPhoto}
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: showPhoto ? p.mint : p.brand },
        popStyle,
      ]}
    >
      {showPhoto ? (
        <Image
          testID={testID ? `${testID}-photo` : undefined}
          source={{ uri: photoUri, cacheKey: photoKey ?? undefined }}
          contentFit="cover"
          accessible={false}
          onError={() => setFailedUri(photoUri)}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <Text height={null} style={[initialType, { color: p.onBrand }]}>
          {initial}
        </Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  circle: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
