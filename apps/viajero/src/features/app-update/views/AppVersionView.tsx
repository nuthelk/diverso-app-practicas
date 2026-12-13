import { useRef } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { Button, Card, Icon, Text } from '@/ui/components';
import { manropeFamily, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { UpdateProgressBar } from '../components/UpdateProgressBar';
import { installedVersionName } from '../device/installed-version';
import {
  downloadingText,
  INSTALL_HINT,
  INSTALL_PROGRESS_TEXT,
  INSTALLED_VERSION_LABEL,
  RETRY_BUTTON,
  SEARCH_BUTTON,
  UNSUPPORTED_TEXT,
  UP_TO_DATE_TEXT,
  updateFailureText,
  versionText,
} from '../model/update-text';
import { useAppUpdate } from '../view-models/AppUpdateProvider';
import type { AppUpdateViewModel } from '../view-models/useAppUpdateViewModel';

const labelType: TypeStyle = { fontSize: 12, fontFamily: manropeFamily('700'), letterSpacing: 0 };

/**
 * Tarjeta «Versión de la app» del Perfil: la versión instalada y, en Android, «Buscar actualización», que
 * busca, descarga y abre el instalador sin salir de aquí. Comparte el estado con el aviso de versión nueva
 * (`AppUpdateProvider`). En iOS y en la web no se puede instalar un APK: dice por qué y no ofrece el botón.
 *
 * [onGrow]: la tarjeta creció por una búsqueda. Está al final del Perfil, donde la tapa la barra flotante.
 */
export function AppVersionView({ onGrow }: { onGrow?: () => void }) {
  const p = useTheme().palette;
  const vm = useAppUpdate();
  const version = installedVersionName();
  const height = useRef<number | null>(null);

  const handleLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    const grew = height.current !== null && nativeEvent.layout.height > height.current;
    height.current = nativeEvent.layout.height;
    if (grew && vm.phase !== 'idle' && !vm.noticeOpen) onGrow?.();
  };

  return (
    <View testID="app-version-layout" onLayout={handleLayout}>
      <Card testID="app-version" variant="inner" style={styles.card}>
        <View accessible accessibilityLabel={`${INSTALLED_VERSION_LABEL}: ${version}`} style={styles.row}>
          <View style={[styles.icon, { backgroundColor: p.field }]}>
            <Icon name="info" size={18} color={p.ink} />
          </View>
          <View style={styles.rowText}>
            <Text height={null} style={[labelType, { color: p.muted }]}>
              {INSTALLED_VERSION_LABEL}
            </Text>
            <Text height={null} style={[TypeScale.label, { color: p.ink }]}>
              {version}
            </Text>
          </View>
        </View>
        {vm.supported ? <UpdateStatus vm={vm} /> : <Text style={[TypeScale.body, { color: p.body }]}>{UNSUPPORTED_TEXT}</Text>}
      </Card>
    </View>
  );
}

/** Lo que pasa con la búsqueda. El estado va en una región viva para que el lector de pantalla lo anuncie. */
function UpdateStatus({ vm }: { vm: AppUpdateViewModel }) {
  const p = useTheme().palette;
  const { phase, failure, manifest, progress } = vm;
  const downloading = phase === 'downloading';
  const inProgress = downloading || phase === 'installing';
  const progressText = downloading ? downloadingText(progress) : INSTALL_PROGRESS_TEXT;
  // Lo que ya se encontró no se vuelve a buscar: se descarga (o se reutiliza lo descargado) y se instala.
  const retry = failure === 'check' ? vm.search : vm.update;
  return (
    <>
      <View accessibilityLiveRegion="polite" style={styles.status}>
        {inProgress && manifest !== null ? (
          <>
            <View>
              <Text style={[TypeScale.label, { color: p.ink }]}>{versionText(manifest.version)}</Text>
              <Text style={[TypeScale.body, { color: p.body }]}>{manifest.notes}</Text>
            </View>
            <Text style={[TypeScale.label, { color: p.ink }]}>{progressText}</Text>
            <UpdateProgressBar label={progressText} percent={downloading ? progress : null} />
            {downloading ? null : <Text style={[TypeScale.body, { color: p.body }]}>{INSTALL_HINT}</Text>}
          </>
        ) : null}
        {phase === 'current' ? (
          <View style={styles.message}>
            <Icon name="check" size={20} color={p.ink} />
            <Text style={[TypeScale.label, styles.messageText, { color: p.ink }]}>{UP_TO_DATE_TEXT}</Text>
          </View>
        ) : null}
        {failure !== null ? (
          <View style={styles.message}>
            <Icon name="alert-circle" size={20} color={p.danger} />
            <Text style={[TypeScale.body, styles.messageText, { color: p.danger }]}>{updateFailureText[failure]}</Text>
          </View>
        ) : null}
      </View>
      {inProgress ? null : failure !== null ? (
        <Button variant="outline" size="medium" label={RETRY_BUTTON} onPress={() => void retry()} />
      ) : (
        <Button
          variant="outline"
          size="medium"
          icon="search"
          label={SEARCH_BUTTON}
          loading={phase === 'checking'}
          onPress={() => void vm.search()}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  rowText: { flex: 1, minWidth: 0, gap: 1 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  status: { gap: 10 },
  message: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  messageText: { flex: 1 },
});
