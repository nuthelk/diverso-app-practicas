import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DiversoLogo, Text } from '@/ui/components';
import { BottomSheet } from '@/ui/components/motion';
import { TypeScale, useTheme } from '@/ui/theme';

import { UpdateDetails } from '../components/UpdateDetails';
import { UPDATE_DISMISS_LABEL, UPDATE_TITLE } from '../model/update-text';
import { useAppUpdate } from '../view-models/AppUpdateProvider';
import type { AppUpdateViewModel } from '../view-models/useAppUpdateViewModel';

/**
 * El aviso de versión nueva, visible desde cualquier pantalla (con o sin sesión: va en la raíz, encima
 * de la navegación). Sin versión nueva, o si la persona la buscó desde Perfil (se sigue ahí), no se abre.
 * - Opcional: una hoja inferior que no bloquea; el velo, el atrás y el arrastre equivalen a «Más tarde»
 *   (el view model no deja posponer mientras descarga).
 * - Obligatoria: una pantalla completa que bloquea (el atrás de Android no la cierra) con solo «Actualizar».
 */
export function AppUpdateView() {
  const vm = useAppUpdate();
  if (vm.manifest === null) return null;

  if (vm.mandatory) return <BlockingUpdate vm={vm} />;
  return (
    <BottomSheet
      testID="app-update-sheet"
      visible={vm.noticeOpen}
      onClose={() => void vm.postpone()}
      title={UPDATE_TITLE}
      dismissLabel={UPDATE_DISMISS_LABEL}
    >
      <UpdateDetails vm={vm} />
    </BottomSheet>
  );
}

function BlockingUpdate({ vm }: { vm: AppUpdateViewModel }) {
  const theme = useTheme();
  const p = theme.palette;
  const insets = useSafeAreaInsets();
  return (
    <Modal
      testID="app-update-blocking"
      visible={vm.noticeOpen}
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      // El atrás de Android no cierra una actualización obligatoria.
      onRequestClose={() => {}}
    >
      <View
        style={[
          styles.screen,
          { backgroundColor: theme.pageBackground, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <View style={styles.content}>
          <View style={[styles.logo, { backgroundColor: p.brand }]}>
            <DiversoLogo size={40} color={p.onBrand} />
          </View>
          <Text accessibilityRole="header" style={[TypeScale.headline, { color: p.ink }]}>
            {UPDATE_TITLE}
          </Text>
          <UpdateDetails vm={vm} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 24, justifyContent: 'center' },
  content: { gap: 16 },
  logo: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
