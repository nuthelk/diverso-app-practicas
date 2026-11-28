import { useRouter, type Href } from 'expo-router';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppRoutes, useSafeBack } from '@/router';
import { Button, StatusMessage } from '@/ui/components';
import { useTheme } from '@/ui/theme';

/**
 * Pantalla 404 (`+not-found`, el `errorBuilder` de go_router): una URL que no existe. Sin mockup: el
 * `StatusMessage` Niebla con la ubicación como detalle y «Ir al inicio» (T20). Abierta en frío (un
 * enlace roto), el back de Android va al inicio en vez de cerrar la app.
 */
export function NotFoundView({ location }: { location: string }) {
  const p = useTheme().palette;
  const router = useRouter();
  useSafeBack(AppRoutes.explore);
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: p.background }]}>
      <StatusMessage
        icon="explore_off_rounded"
        title="No encontramos esta página"
        message="El enlace puede estar mal escrito o la página ya no existe."
        details={location}
        action={
          <Button variant="tonal" size="medium" label="Ir al inicio" onPress={() => router.replace(AppRoutes.explore as Href)} />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, justifyContent: 'center' } });
