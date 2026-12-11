import { useEffect, type ReactNode } from 'react';
import { AccessibilityInfo, ActivityIndicator, StyleSheet, View } from 'react-native';

import { AccountDeletionBlockers } from '@/core';
import { accountDeletionHelpMessage } from '@/features/support/model/support-link';
import { Button, Field, Icon, Text, type IconName } from '@/ui/components';
import { BottomSheet } from '@/ui/components/motion';
import { manropeFamily, Radii, TypeScale, useTheme, type Palette, type TypeStyle } from '@/ui/theme';

import {
  BLOCKED_TITLE,
  blockedReasons,
  CHECKING_TEXT,
  CONFIRMATION_LABEL,
  DELETE_ACCOUNT_DISMISS,
  DELETE_ACCOUNT_TITLE,
  DELETE_BUTTON,
  DELETE_HINT,
  DELETE_HINT_LOCKED,
  DELETED_ITEMS,
  DELETED_TITLE,
  HELP_BUTTON,
  IRREVERSIBLE_TEXT,
  KEPT_TEXT,
  KEPT_TITLE,
  LOAD_FAILED_TEXT,
  NOT_ALLOWED_TEXT,
  rejectedRefundWarning,
} from '../model/account-deletion-text';
import type { DeleteAccountViewModel } from '../view-models/useDeleteAccountViewModel';

/** 15/800 de los subtítulos («Se borra para siempre») y del título de un aviso. */
const headingType: TypeStyle = { fontSize: 15, fontFamily: manropeFamily('800'), letterSpacing: 0 };
/** 14/600/20 de los avisos (la caja de error de «Editar perfil» y del login). */
const noticeType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('600'), lineHeight: 20, letterSpacing: 0 };
/** «No se puede deshacer.»: 15/800 en rojo. */
const irreversibleType: TypeStyle = { fontSize: 15, fontFamily: manropeFamily('800'), letterSpacing: 0 };

type SheetState = DeleteAccountViewModel['sheet'];

export interface DeleteAccountSheetProps {
  /** El estado del view model (`vm.sheet`): la hoja se ve mientras `open`. */
  state: SheetState;
  /** «Cancelar», «Entendido», el velo, el atrás de Android o el arrastre (el view model lo ignora mientras elimina). */
  onClose: () => void;
  onRetry: () => void;
  onChangeConfirmation: (text: string) => void;
  /** «Eliminar mi cuenta». */
  onConfirm: () => void;
  /** Abre WhatsApp con el mensaje; null sin número (OK-2): entonces no hay botón de ayuda. */
  onHelp: ((message: string) => void) | null;
}

/**
 * Hoja «¿Eliminar tu cuenta?» (T8, D-g, OK-5 A y reseñas i) sobre `BottomSheet`, como «Cancelar
 * reserva» y «Editar perfil». Según la fase del view model:
 * - revisando: el indicador con «Revisando tu cuenta…» (región viva);
 * - no se pudo revisar: el aviso y «Reintentar»;
 * - no permitida (agencia o admin) o bloqueada (con los códigos de las reservas): el aviso, la ayuda por
 *   WhatsApp si hay número y «Entendido», sin forma de eliminar;
 * - lista: qué se borra, qué se conserva y por qué, el aviso del reembolso rechazado (que no bloquea),
 *   «No se puede deshacer.», el campo «Escribe ELIMINAR para confirmar» y «Cancelar» / «Eliminar mi
 *   cuenta» (relleno de peligro, apagado hasta escribir la palabra; su pista dice por qué o que es
 *   destructivo). Los avisos van dentro de la hoja: el snackbar quedaría debajo del `Modal`.
 *
 * Accesibilidad: diálogo modal con el foco en el título al abrir (`BottomSheet`); cada aviso es una
 * sola parada con rol de alerta y se anuncia al aparecer. Solo dibuja: las reglas viven en
 * `useDeleteAccountViewModel`.
 */
export function DeleteAccountSheet({ state, onClose, ...rest }: DeleteAccountSheetProps) {
  return (
    <BottomSheet
      testID="delete-account-sheet"
      visible={state.open}
      onClose={onClose}
      title={DELETE_ACCOUNT_TITLE}
      dismissLabel={DELETE_ACCOUNT_DISMISS}
    >
      <DeleteAccountContent state={state} onClose={onClose} {...rest} />
    </BottomSheet>
  );
}

/** Los motivos del bloqueo (sin bloqueos a la vista, el texto genérico). */
const reasonsOf = (state: SheetState) => blockedReasons(state.blockers ?? AccountDeletionBlockers.fromConflict(null));

/** Lo que se anuncia cuando la hoja cambia a un resultado (el foco sigue en el título). */
function announcementFor(state: SheetState): string | null {
  switch (state.phase) {
    case 'loadFailed':
      return state.message ?? LOAD_FAILED_TEXT;
    case 'notAllowed':
      return NOT_ALLOWED_TEXT;
    case 'blocked':
      return spoken(BLOCKED_TITLE, reasonsOf(state));
    default:
      return state.message;
  }
}

/** Título y líneas de un aviso como se leen: con una pausa después del título. */
const spoken = (title: string | undefined, lines: readonly string[]) =>
  [title === undefined ? null : `${title}.`, ...lines].filter((part): part is string => part !== null).join(' ');

function DeleteAccountContent({ state, onClose, onRetry, onChangeConfirmation, onConfirm, onHelp }: DeleteAccountSheetProps) {
  const p = useTheme().palette;
  const announcement = state.open ? announcementFor(state) : null;
  useEffect(() => {
    if (announcement !== null) AccessibilityInfo.announceForAccessibility(announcement);
  }, [announcement]);

  const help = (message: string) =>
    onHelp ? <HelpButton onPress={() => onHelp(message)} /> : null;
  const understood = (
    <Actions>
      <Button size="medium" label="Entendido" onPress={onClose} style={styles.action} />
    </Actions>
  );

  switch (state.phase) {
    case 'loading':
      return (
        <>
          <View
            testID="delete-account-checking"
            accessible
            accessibilityLabel={CHECKING_TEXT}
            accessibilityLiveRegion="polite"
            style={styles.checking}
          >
            <ActivityIndicator color={p.brand} />
            <Text style={[TypeScale.body, { color: p.body }]}>{CHECKING_TEXT}</Text>
          </View>
          <Actions>
            <Button variant="outline" size="medium" label="Cancelar" onPress={onClose} style={styles.action} />
          </Actions>
        </>
      );
    case 'loadFailed':
      return (
        <>
          <Notice testID="delete-account-load-failed" tone="danger" icon="wifi-off" lines={[state.message ?? LOAD_FAILED_TEXT]} />
          <Actions>
            <Button variant="outline" size="medium" label="Cancelar" onPress={onClose} style={styles.action} />
            <Button size="medium" label="Reintentar" onPress={onRetry} style={styles.action} />
          </Actions>
        </>
      );
    case 'notAllowed':
      return (
        <>
          <Notice testID="delete-account-not-allowed" tone="neutral" icon="info" lines={[NOT_ALLOWED_TEXT]} />
          {help(accountDeletionHelpMessage())}
          {understood}
        </>
      );
    case 'blocked':
      return (
        <>
          <Notice testID="delete-account-blocked" tone="warning" icon="alert-circle" title={BLOCKED_TITLE} lines={reasonsOf(state)} />
          {help(accountDeletionHelpMessage())}
          {understood}
        </>
      );
    default:
      return (
        <ReadyContent
          state={state}
          onClose={onClose}
          onChangeConfirmation={onChangeConfirmation}
          onConfirm={onConfirm}
          help={help}
          hasHelp={onHelp !== null}
        />
      );
  }
}

/** Lista para confirmar (y mientras elimina). */
function ReadyContent({
  state,
  onClose,
  onChangeConfirmation,
  onConfirm,
  help,
  hasHelp,
}: Pick<DeleteAccountSheetProps, 'state' | 'onClose' | 'onChangeConfirmation' | 'onConfirm'> & {
  help: (message: string) => ReactNode;
  hasHelp: boolean;
}) {
  const p = useTheme().palette;
  const { busy, canConfirm, rejectedRefunds } = state;
  return (
    <>
      <View style={styles.section}>
        <Text accessibilityRole="header" height={null} style={[headingType, { color: p.ink }]}>
          {DELETED_TITLE}
        </Text>
        {DELETED_ITEMS.map((item) => (
          <View key={item} style={styles.item}>
            <View testID="delete-account-dot" style={[styles.dot, { backgroundColor: p.danger }]} />
            <Text style={[TypeScale.body, styles.flex, { color: p.body }]}>{item}</Text>
          </View>
        ))}
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" height={null} style={[headingType, { color: p.ink }]}>
          {KEPT_TITLE}
        </Text>
        <Text style={[TypeScale.body, { color: p.body }]}>{KEPT_TEXT}</Text>
      </View>
      {rejectedRefunds.length > 0 ? (
        <>
          <Notice
            testID="delete-account-rejected-refunds"
            tone="danger"
            icon="alert-circle"
            lines={[rejectedRefundWarning(rejectedRefunds, { hasHelp })]}
          />
          {help(accountDeletionHelpMessage(rejectedRefunds))}
        </>
      ) : null}
      <Text height={null} style={[irreversibleType, { color: p.danger }]}>
        {IRREVERSIBLE_TEXT}
      </Text>
      <Field
        testID="delete-account-confirmation"
        variant="outlined"
        label={CONFIRMATION_LABEL}
        value={state.confirmation}
        onChangeText={onChangeConfirmation}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        disabled={busy}
      />
      {state.message !== null ? <Notice tone="danger" icon="alert-circle" lines={[state.message]} /> : null}
      <Actions>
        <Button variant="outline" size="medium" label="Cancelar" onPress={onClose} disabled={busy} style={styles.action} />
        <Button
          testID="delete-account-confirm"
          variant="danger"
          size="medium"
          label={DELETE_BUTTON}
          accessibilityHint={canConfirm || busy ? DELETE_HINT : DELETE_HINT_LOCKED}
          onPress={onConfirm}
          disabled={!canConfirm && !busy}
          loading={busy}
          style={styles.action}
        />
      </Actions>
    </>
  );
}

type NoticeTone = 'danger' | 'warning' | 'neutral';

function toneColors(tone: NoticeTone, p: Palette): { background: string; content: string } {
  switch (tone) {
    case 'danger':
      return { background: p.dangerContainer, content: p.onDangerContainer };
    case 'warning':
      return { background: p.warning, content: p.onWarning };
    case 'neutral':
      return { background: p.tonal, content: p.onMint };
  }
}

/** Caja de aviso: una sola parada del lector, con rol de alerta (se anuncia desde la hoja). */
function Notice({
  testID,
  tone,
  icon,
  title,
  lines,
}: {
  testID?: string;
  tone: NoticeTone;
  icon: IconName;
  title?: string;
  lines: readonly string[];
}) {
  const p = useTheme().palette;
  const c = toneColors(tone, p);
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="alert"
      accessibilityLabel={spoken(title, lines)}
      style={[styles.notice, { backgroundColor: c.background }]}
    >
      <Icon name={icon} size={20} color={c.content} style={styles.noticeIcon} />
      <View style={styles.noticeText}>
        {title ? (
          <Text height={null} style={[headingType, { color: c.content }]}>
            {title}
          </Text>
        ) : null}
        {lines.map((line) => (
          <Text key={line} style={[noticeType, { color: c.content }]}>
            {line}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** «Escríbenos por WhatsApp» (T4): de texto con el globo, como el botón de ayuda del detalle. */
function HelpButton({ onPress }: { onPress: () => void }) {
  return (
    <Button
      variant="text"
      icon="message-circle"
      label={HELP_BUTTON}
      accessibilityHint="Abre WhatsApp"
      onPress={onPress}
      style={styles.help}
    />
  );
}

function Actions({ children }: { children: ReactNode }) {
  return <View style={styles.actions}>{children}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  checking: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  section: { gap: 8 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  // Centrado con la primera línea del texto (15/23).
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
  notice: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: Radii.field },
  noticeIcon: { marginTop: 1 },
  noticeText: { flex: 1, minWidth: 0, gap: 4 },
  help: { alignSelf: 'flex-start', paddingHorizontal: 0, marginTop: -6 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  action: { flex: 1, paddingHorizontal: 12 },
});
