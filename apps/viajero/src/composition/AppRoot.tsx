import { SplashScreen } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppUpdateProvider } from '@/features/app-update/view-models/AppUpdateProvider';
import { AppUpdateView } from '@/features/app-update/views/AppUpdateView';
import { SessionProvider } from '@/features/auth/view-models/SessionProvider';
import { ConsentProvider } from '@/features/legal/view-models/ConsentProvider';
import { AppNavigation } from '@/router/AppNavigation';
import { ThemeProvider, useDiversoFonts, type ThemeMode } from '@/ui/theme';

import { DependenciesProvider, type Dependencies } from './DependenciesProvider';

/**
 * Los providers raíz: dependencias, tema, sesión y
 * consentimiento, en ese orden (la sesión y el consentimiento piden `auth` a las dependencias), y la
 * actualización de la app, que comparten el aviso de la raíz y el Perfil.
 * El tema solo cambia el valor de su contexto: no remonta la navegación. Todo va dentro
 * de `GestureHandlerRootView`, que los gestos de Gesture Handler necesitan (hojas, D-c).
 */
export function AppProviders({
  dependencies,
  initialThemeMode,
  children,
}: {
  dependencies: Dependencies;
  initialThemeMode?: ThemeMode;
  children: ReactNode;
}) {
  return (
    <GestureHandlerRootView testID="gesture-root" style={styles.root}>
      <SafeAreaProvider>
        <DependenciesProvider dependencies={dependencies}>
          <ThemeProvider initialMode={initialThemeMode}>
            <SessionProvider>
              <ConsentProvider>
                <AppUpdateProvider>{children}</AppUpdateProvider>
              </ConsentProvider>
            </SessionProvider>
          </ThemeProvider>
        </DependenciesProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });

/**
 * Raíz de la app (`buildViajeroApp` + `DiversoApp`): providers, carga de fuentes, navegación y el aviso de versión nueva
 * (encima de todo, con o sin sesión).
 * `src/app/_layout.tsx` la monta con las dependencias reales; las pruebas de arranque, con dobles
 * (mismo cableado que producción). La splash se oculta cuando las fuentes están listas (o
 * fallaron: entonces RN usa la del sistema).
 */
export function AppRoot({ dependencies }: { dependencies: Dependencies }) {
  const [fontsLoaded, fontError] = useDiversoFonts();
  const ready = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  return (
    <AppProviders dependencies={dependencies}>
      <AppNavigation ready={ready} />
      <AppUpdateView />
    </AppProviders>
  );
}
