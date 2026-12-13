import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, Icon, Text } from '@/ui/components';
import { TypeScale, useTheme } from '@/ui/theme';

import {
  downloadingText,
  INSTALLING_TEXT,
  MANDATORY_TEXT,
  POSTPONE_BUTTON,
  RETRY_BUTTON,
  UPDATE_BUTTON,
  UPDATE_ERROR_TEXT,
  versionText,
} from '../model/update-text';
import type { AppUpdateViewModel } from '../view-models/useAppUpdateViewModel';
import { UpdateProgressBar } from './UpdateProgressBar';

/**
 * El cuerpo del aviso de versión nueva, igual en la hoja (opcional) y en la pantalla que bloquea
 * (obligatoria): la versión, las notas, el estado de la descarga y los botones. Según la fase:
 * - `available`: «Actualizar» y, si no es obligatoria, «Más tarde»;
 * - `downloading`: barra y «Descargando… 42%» (sin botones: ya está en curso);
 * - `installing`: «Abriendo el instalador…»;
 * - `error`: «No se pudo descargar la actualización.» con «Reintentar» (y «Más tarde» si se puede).
 * El estado va en una región viva para que el lector de pantalla lo anuncie. Solo dibuja.
 */
export function UpdateDetails({ vm }: { vm: AppUpdateViewModel }) {
  const p = useTheme().palette;
  const { manifest, phase, mandatory, progress } = vm;
  if (manifest === null) return null;

  const canPostpone = !mandatory;
  return (
    <View style={styles.column}>
      <Text style={[TypeScale.label, { color: p.ink }]}>{versionText(manifest.version)}</Text>
      <Text style={[TypeScale.body, { color: p.body }]}>{manifest.notes}</Text>
      {mandatory ? <Text style={[TypeScale.body, { color: p.ink }]}>{MANDATORY_TEXT}</Text> : null}

      <View accessibilityLiveRegion="polite" style={styles.column}>
        {phase === 'downloading' ? (
          <>
            <Text style={[TypeScale.label, { color: p.ink }]}>{downloadingText(progress)}</Text>
            <UpdateProgressBar label={downloadingText(progress)} percent={progress} />
          </>
        ) : null}
        {phase === 'installing' ? (
          <View style={styles.row}>
            <ActivityIndicator color={p.ink} />
            <Text style={[TypeScale.label, { color: p.ink }]}>{INSTALLING_TEXT}</Text>
          </View>
        ) : null}
        {phase === 'error' ? (
          <View style={styles.row}>
            <Icon name="alert-circle" size={20} color={p.danger} />
            <Text style={[TypeScale.label, styles.errorText, { color: p.danger }]}>{UPDATE_ERROR_TEXT}</Text>
          </View>
        ) : null}
      </View>

      {phase === 'available' || phase === 'error' ? (
        <View style={styles.actions}>
          <Button size="medium" label={phase === 'error' ? RETRY_BUTTON : UPDATE_BUTTON} onPress={() => void vm.update()} />
          {canPostpone ? (
            <Button variant="outline" size="medium" label={POSTPONE_BUTTON} onPress={() => void vm.postpone()} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  errorText: { flex: 1 },
  actions: { gap: 10, paddingTop: 4 },
});
