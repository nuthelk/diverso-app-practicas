import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useRef, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LEGAL_VERSION } from '@/core';
import { useDependencies } from '@/composition';
import { VERSION_SECTION_TITLE } from '@/features/app-update/model/update-text';
import { AppVersionView } from '@/features/app-update/views/AppVersionView';
import { SnackbarHost, showSnackbar } from '@/features/shared/components/snackbar';
import { useTabBarClearance } from '@/features/shell/hooks/use-tab-bar-clearance';
import { openSupportChat } from '@/features/support/device/open-support-chat';
import { generalHelpMessage } from '@/features/support/model/support-link';
import { useSupportWhatsApp } from '@/features/support/hooks/use-support-whatsapp';
import { AppRoutes } from '@/router';
import { Button, Card, Icon, Text, type IconName } from '@/ui/components';
import { PressableScale, SegmentedControl } from '@/ui/components/motion';
import {
  manropeFamily,
  SnackbarDurations,
  THEME_MODES,
  themeModeLabel,
  touchSlop,
  TypeScale,
  useTheme,
  useThemeMode,
  type ThemeMode,
  type TypeStyle,
} from '@/ui/theme';

import { DeleteAccountSheet } from '../components/DeleteAccountSheet';
import { EditProfileSheet } from '../components/EditProfileSheet';
import { InfoCard } from '../components/InfoCard';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { useDeleteAccountViewModel } from '../view-models/useDeleteAccountViewModel';
import { useProfileViewModel, type ProfileViewModel } from '../view-models/useProfileViewModel';

/** Del borde de arriba al título: los 54 del mockup menos sus 47 de barra de estado (como «Mis reservas»). */
const TITLE_TOP = 7;
/** Ancho máximo de la columna del perfil en pantallas anchas (web). */
const MAX_WIDTH = 720;
const AVATAR_SIZE = 92;
const CAMERA_BUTTON = 36;
/** «Editar perfil»: 42 de alto (el botón chico es de 40). */
const EDIT_BUTTON_HEIGHT = 42;
/** «Cerrar sesión»: 52 (L5 b). */
const SIGN_OUT_HEIGHT = 52;

const nameType: TypeStyle = { fontSize: 20, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const sinceType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('600'), letterSpacing: 0 };
const errorType: TypeStyle = { fontSize: 13, fontFamily: manropeFamily('600'), lineHeight: 18, letterSpacing: 0 };
/** Etiqueta 12/700 de las filas de «Información básica» (el mockup; los `Field` van en 600, L5 d). */
const infoLabelType: TypeStyle = { fontSize: 12, fontFamily: manropeFamily('700'), letterSpacing: 0 };
const noticeTitleType: TypeStyle = { fontSize: 15, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const noticeBodyType: TypeStyle = { fontSize: 13, fontFamily: manropeFamily('500'), lineHeight: 20, letterSpacing: 0 };

const NO_PHONE = 'Sin agregar';
/**
 * «Compra protegida»: la verificación de las agencias y la garantía de la salida cancelada (T5), con
 * «100 %» sin partir la línea.
 */
const PROTECTED_PURCHASE =
  'Solo mostramos agencias con RNT vigente y matrícula mercantil verificadas por el equipo Diverso. ' +
  'Si una agencia cambia sus datos o se le vence el RNT, sus planes se ocultan hasta revalidarla. ' +
  'Si la agencia cancela la salida, te devolvemos el 100 % de lo que pagaste.';
const DETAILS_NOTICE = 'Las agencias los necesitan para el seguro y la lista de viajeros. Sin ellos no puedes pagar.';
const HELP_TITLE = 'Escríbenos por WhatsApp';
const HELP_BODY = 'Te responde una persona del equipo Diverso';
const DELETE_ACCOUNT_HINT = 'Abre los pasos para eliminarla. Antes de confirmar, te mostramos qué se borra.';
/** Área táctil mínima de la fila de ayuda. */
const MIN_TOUCH = 44;

const APPEARANCE_OPTIONS = THEME_MODES.map((mode) => ({ value: mode, label: themeModeLabel(mode) }));

/**
 * Pestaña «Perfil» (`FinalPerfil`, T18): la tarjeta con el avatar (foto o inicial; pop al guardar) y
 * su botón de cámara, el nombre, «Viajero desde…» y «Editar perfil»; el aviso «Completa tus datos»
 * si al perfil de viajero le faltan (lleva a `/registro/datos?desde=/perfil`); «Información básica»;
 * «Apariencia» (Sistema / Claro / Oscuro sobre el modo global del tema, sin persistir); «Confianza»;
 * «Ayuda» (T4: WhatsApp de Diverso, solo si hay número); «Documentos legales», «Cerrar sesión» y, debajo,
 * «Eliminar cuenta» (T8: de texto en rojo, discreto; nunca el botón principal). Al final, «Versión de la
 * app»: la instalada y «Buscar actualización» (`AppVersionView`).
 * «Editar perfil» abre `EditProfileSheet`; al guardar avisa «Perfil actualizado.» (3,2 s, sobre la
 * barra flotante). «Eliminar cuenta» abre `DeleteAccountSheet`; su ayuda por WhatsApp cierra la hoja
 * antes de abrir el chat (si no abre, el aviso queda a la vista en Perfil). El estado vive en
 * `useProfileViewModel` y `useDeleteAccountViewModel`.
 *
 * Se vuelve a cargar cada vez que la pestaña toma el foco: así, al volver de «Completa tus datos» (o
 * de completarlos en el checkout), el aviso desaparece. Mientras carga se ve lo anterior.
 */
export function ProfileView() {
  const p = useTheme().palette;
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { auth, profiles, bookings } = useDependencies();
  const vm = useProfileViewModel({ auth, profiles });
  const deletion = useDeleteAccountViewModel({ auth, bookings });
  const { load } = vm;
  const tabBarClearance = useTabBarClearance();
  const { mode, setMode } = useThemeMode();
  const supportWhatsApp = useSupportWhatsApp();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const handleSignOut = async () => {
    if ((await vm.signOut()) === false) showSnackbar('No pudimos cerrar la sesión. Intenta de nuevo.');
  };
  const handleSave = async () => {
    if ((await vm.save()) === 'saved') showSnackbar('Perfil actualizado.', SnackbarDurations.short);
  };
  /** Ayuda desde la hoja de eliminar: se cierra primero (el aviso de «no pudimos abrir WhatsApp» quedaría debajo). */
  const deletionHelp =
    supportWhatsApp === null
      ? null
      : (message: string) => {
          deletion.close();
          void openSupportChat(supportWhatsApp, message);
        };

  return (
    <View testID="screen-ProfileView" style={[styles.flex, { backgroundColor: p.background }]}>
      <ScrollView
        ref={scroll}
        testID="profile-scroll"
        contentContainerStyle={[styles.content, { paddingTop: insets.top + TITLE_TOP, paddingBottom: tabBarClearance }]}
      >
        {/* En pantallas anchas (web) una columna centrada: líneas legibles; en celular no cambia. */}
        <View testID="profile-column" style={styles.column}>
          <Text accessibilityRole="header" style={[TypeScale.screenTitle, { color: p.ink }]}>
            Perfil
          </Text>
          <IdentityCard vm={vm} />
          {vm.showDetailsNotice ? (
            <TravelerDetailsNotice
              onPress={() => router.push(AppRoutes.travelerDetailsFrom(AppRoutes.profile) as Href)}
            />
          ) : null}
          <Section testID="section-basic-info" title="Información básica">
            <BasicInfo
              rows={[
                { key: 'name', icon: 'user', label: 'Nombre', value: vm.name },
                { key: 'email', icon: 'mail', label: 'Correo', value: vm.email || '—' },
                { key: 'phone', icon: 'smartphone', label: 'Teléfono', value: vm.phone ?? NO_PHONE },
              ]}
            />
          </Section>
          <Section title="Apariencia">
            <SegmentedControl<ThemeMode>
              testID="appearance-picker"
              kind="radio"
              accessibilityLabel="Apariencia"
              options={APPEARANCE_OPTIONS}
              value={mode}
              onChange={setMode}
            />
          </Section>
          <Section title="Confianza">
            <InfoCard
              icon="shield-check"
              title="Compra protegida"
              body={PROTECTED_PURCHASE}
              tinted
            />
            <InfoCard
              icon="lock"
              title="Tus datos"
              body="Tratamos tus datos conforme a la Ley 1581 de 2012 (Habeas Data), únicamente para gestionar tu cuenta y tus reservas. Puedes consultar, actualizar o pedir la supresión de tus datos en cualquier momento."
            />
          </Section>
          {supportWhatsApp !== null ? (
            <Section title="Ayuda">
              <HelpRow onPress={() => void openSupportChat(supportWhatsApp, generalHelpMessage())} />
            </Section>
          ) : null}
          <Section title="Documentos legales">
            <Card testID="legal-documents" variant="inner" style={styles.listCard}>
              <LegalRow
                title="Política de tratamiento de datos"
                onPress={() => router.push(AppRoutes.legal('privacidad') as Href)}
                divider
              />
              <LegalRow title="Términos y condiciones" onPress={() => router.push(AppRoutes.legal('terminos-viajeros') as Href)} />
            </Card>
          </Section>
          <View testID="session-actions" style={styles.sessionActions}>
            <Button
              testID="sign-out-button"
              variant="dangerOutline"
              size="medium"
              icon="log-out"
              label="Cerrar sesión"
              loading={vm.signingOut}
              onPress={() => void handleSignOut()}
              style={styles.signOut}
            />
            <Button
              testID="delete-account-button"
              variant="dangerText"
              icon="trash"
              label="Eliminar cuenta"
              accessibilityHint={DELETE_ACCOUNT_HINT}
              onPress={() => void deletion.openSheet()}
              style={styles.deleteAccount}
            />
          </View>
          <Section testID="section-app-version" title={VERSION_SECTION_TITLE}>
            <AppVersionView onGrow={() => scroll.current?.scrollToEnd()} />
          </Section>
        </View>
      </ScrollView>
      {/* La barra de estado es transparente (borde a borde): lo que pasa por debajo se tapa con el fondo. */}
      <View
        testID="status-bar-backdrop"
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.statusBar, { height: insets.top, backgroundColor: p.background }]}
      />
      <SnackbarHost bottomOffset={tabBarClearance} />
      <EditProfileSheet
        draft={vm.edit}
        email={vm.email}
        onChangeName={vm.setDraftName}
        onChangePhone={vm.setDraftPhone}
        onPickPhoto={(source) => void vm.pickPhoto(source)}
        onRemovePhoto={vm.removePhoto}
        onCancel={vm.cancelEdit}
        onSave={() => void handleSave()}
      />
      <DeleteAccountSheet
        state={deletion.sheet}
        onClose={deletion.close}
        onRetry={() => void deletion.retry()}
        onChangeConfirmation={deletion.setConfirmation}
        onConfirm={() => void deletion.confirm()}
        onHelp={deletionHelp}
      />
    </View>
  );
}

/** Avatar con su botón de cámara, nombre, «Viajero desde…» y «Editar perfil»; si no cargó, el aviso con «Reintentar». */
function IdentityCard({ vm }: { vm: ProfileViewModel }) {
  const p = useTheme().palette;
  const slop = touchSlop(CAMERA_BUTTON);
  return (
    <Card testID="profile-card" variant="list" style={styles.identity}>
      <View style={styles.avatar}>
        <ProfileAvatar
          testID="profile-avatar"
          size={AVATAR_SIZE}
          initial={vm.initial}
          photoUri={vm.photoUrl}
          photoKey={vm.photoKey}
          pop={vm.avatarPop}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cambiar foto de perfil"
          onPress={vm.openEdit}
          disabled={!vm.canEdit}
          hitSlop={slop}
          style={({ pressed }) => [
            styles.camera,
            { backgroundColor: p.inverse, borderColor: p.surface, opacity: pressed ? 0.8 : vm.canEdit ? 1 : 0.5 },
          ]}
        >
          <Icon name="camera" size={16} color={p.onInverse} />
        </Pressable>
      </View>
      <View style={styles.names}>
        <Text height={null} style={[nameType, styles.centered, { color: p.ink }]}>
          {vm.name}
        </Text>
        {vm.travelerSince !== null ? (
          <Text height={null} style={[sinceType, styles.centered, { color: p.muted }]}>
            {vm.travelerSince}
          </Text>
        ) : null}
      </View>
      {vm.error !== null ? (
        <View style={styles.error}>
          <Text style={[errorType, styles.centered, { color: p.danger }]}>{vm.error}</Text>
          <Button variant="text" size="small" label="Reintentar" onPress={() => void vm.load()} />
        </View>
      ) : null}
      <Button
        variant="outline"
        size="small"
        icon="edit"
        label="Editar perfil"
        onPress={vm.openEdit}
        disabled={!vm.canEdit}
        style={styles.editButton}
      />
    </Card>
  );
}

/**
 * «Completa tus datos» (no está en `FinalPerfil`: lo pide D-j/OK-8): tarjeta `warning` que lleva al
 * paso 2 con vuelta a Perfil. Solo se muestra si el perfil de viajero se leyó y le faltan.
 */
function TravelerDetailsNotice({ onPress }: { onPress: () => void }) {
  const p = useTheme().palette;
  return (
    <PressableScale
      testID="traveler-details-notice"
      scale="list"
      accessibilityRole="button"
      accessibilityLabel="Completa tus datos"
      accessibilityHint={DETAILS_NOTICE}
      onPress={onPress}
      style={[styles.notice, { backgroundColor: p.warning }]}
    >
      <View style={[styles.noticeIcon, { backgroundColor: p.surface }]}>
        <Icon name="alert-circle" size={20} color={p.onWarning} />
      </View>
      <View style={styles.noticeText}>
        <Text height={null} style={[noticeTitleType, { color: p.onWarning }]}>
          Completa tus datos
        </Text>
        <Text style={[noticeBodyType, { color: p.onWarning }]}>{DETAILS_NOTICE}</Text>
      </View>
      <Icon name="chevron-right" size={18} color={p.onWarning} />
    </PressableScale>
  );
}

/** Título 16/800 y su contenido a 10. */
function Section({ title, children, testID }: { title: string; children: ReactNode; testID?: string }) {
  const p = useTheme().palette;
  return (
    <View testID={testID} style={styles.section}>
      <Text accessibilityRole="header" style={[TypeScale.cardTitle, { color: p.ink }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

interface InfoRow {
  key: string;
  icon: IconName;
  label: string;
  value: string;
}

/** Nombre, correo y teléfono: cada fila es una sola parada del lector («Teléfono: +57 310 456 7890»). */
function BasicInfo({ rows }: { rows: InfoRow[] }) {
  const p = useTheme().palette;
  return (
    <Card testID="basic-info" variant="inner" style={styles.listCard}>
      {rows.map((row, i) => (
        <View
          key={row.key}
          testID={`basic-info-${row.key}`}
          accessible
          accessibilityLabel={`${row.label}: ${row.value}`}
          style={[styles.infoRow, { borderBottomWidth: i < rows.length - 1 ? 1 : 0, borderBottomColor: p.divider }]}
        >
          <View testID="basic-info-icon" style={[styles.infoIcon, { backgroundColor: p.field }]}>
            <Icon name={row.icon} size={18} color={p.ink} />
          </View>
          <View style={styles.infoText}>
            <Text height={null} style={[infoLabelType, { color: p.muted }]}>
              {row.label}
            </Text>
            <Text height={null} numberOfLines={1} style={[TypeScale.label, { color: p.ink }]}>
              {row.value}
            </Text>
          </View>
        </View>
      ))}
    </Card>
  );
}

/**
 * «Escríbenos por WhatsApp» (T4, D-h): una fila como las de «Documentos legales», con el globo en el
 * círculo de «Información básica» y, al final, el ícono de que se abre fuera de la app (WhatsApp o el
 * navegador).
 */
function HelpRow({ onPress }: { onPress: () => void }) {
  const p = useTheme().palette;
  return (
    <Card testID="support-help" variant="inner" style={styles.listCard}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Escríbenos por WhatsApp, te responde una persona del equipo Diverso"
        accessibilityHint="Abre WhatsApp"
        onPress={onPress}
        style={({ pressed }) => [styles.infoRow, styles.helpRow, { backgroundColor: pressed ? p.field : 'transparent' }]}
      >
        <View testID="support-help-icon" style={[styles.infoIcon, { backgroundColor: p.field }]}>
          <Icon name="message-circle" size={18} color={p.ink} />
        </View>
        <View style={styles.legalText}>
          <Text height={null} style={[TypeScale.label, { color: p.ink }]}>
            {HELP_TITLE}
          </Text>
          <Text height={null} style={[TypeScale.caption, { color: p.muted }]}>
            {HELP_BODY}
          </Text>
        </View>
        <Icon name="external-link" size={18} color={p.muted} />
      </Pressable>
    </Card>
  );
}

/** Un documento legal: título 15/700, «Versión …» 12/600 y la flecha. */
function LegalRow({ title, onPress, divider = false }: { title: string; onPress: () => void; divider?: boolean }) {
  const p = useTheme().palette;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, versión ${LEGAL_VERSION}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.legalRow,
        { borderBottomWidth: divider ? 1 : 0, borderBottomColor: p.divider, backgroundColor: pressed ? p.field : 'transparent' },
      ]}
    >
      <View style={styles.legalText}>
        <Text height={null} style={[TypeScale.label, { color: p.ink }]}>
          {title}
        </Text>
        <Text height={null} style={[TypeScale.caption, { color: p.muted }]}>
          {`Versión ${LEGAL_VERSION}`}
        </Text>
      </View>
      <Icon name="chevron-right" size={18} color={p.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Abajo, la holgura de la barra flotante (`useTabBarClearance`).
  content: { paddingHorizontal: 16 },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: 22 },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0 },
  identity: { alignItems: 'center', gap: 12, paddingTop: 22, paddingHorizontal: 16, paddingBottom: 18 },
  avatar: { width: AVATAR_SIZE, height: AVATAR_SIZE },
  camera: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: CAMERA_BUTTON,
    height: CAMERA_BUTTON,
    borderRadius: CAMERA_BUTTON / 2,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  names: { gap: 2, alignItems: 'center' },
  centered: { textAlign: 'center' },
  error: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 4 },
  editButton: { minHeight: EDIT_BUTTON_HEIGHT, borderRadius: EDIT_BUTTON_HEIGHT / 2, paddingHorizontal: 18 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 22 },
  noticeIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  noticeText: { flex: 1, minWidth: 0, gap: 4 },
  section: { gap: 10 },
  listCard: { overflow: 'hidden' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 16 },
  infoIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  infoText: { flex: 1, minWidth: 0, gap: 1 },
  helpRow: { minHeight: MIN_TOUCH },
  legalRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  legalText: { flex: 1, minWidth: 0, gap: 2 },
  sessionActions: { gap: 6 },
  signOut: { minHeight: SIGN_OUT_HEIGHT, borderRadius: SIGN_OUT_HEIGHT / 2 },
  deleteAccount: { alignSelf: 'center' },
});
