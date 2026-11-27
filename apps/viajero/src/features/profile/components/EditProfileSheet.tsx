import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button, Field, Icon, Text, type IconName } from '@/ui/components';
import { BottomSheet, menuEntering } from '@/ui/components/motion';
import { manropeFamily, Radii, TypeScale, useReduceMotion, useTheme, type TypeStyle } from '@/ui/theme';

import type { PhotoSource } from '../photo-picker';
import type { ProfileViewModel } from '../view-models/useProfileViewModel';
import { ProfileAvatar } from './ProfileAvatar';

/** 16/600 del correo de solo lectura (el valor de un `Field`). */
const readOnlyValueType: TypeStyle = { fontSize: 16, fontFamily: manropeFamily('600'), letterSpacing: 0 };
/** 14/600/20 del aviso (la caja de error del login y de «Completa tus datos»). */
const messageType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('600'), lineHeight: 20, letterSpacing: 0 };
/** 15/700 de cada opción del menú de la foto. */
const optionType: TypeStyle = { fontSize: 15, fontFamily: manropeFamily('700'), letterSpacing: 0 };

const EMAIL_HINT = 'El correo es tu usuario para entrar y no se cambia desde aquí.';

const PHOTO_OPTIONS: readonly { source: PhotoSource; label: string; icon: IconName }[] = [
  { source: 'camera', label: 'Tomar foto', icon: 'camera' },
  { source: 'library', label: 'Elegir de la galería', icon: 'image' },
];

export interface EditProfileSheetProps {
  /** El borrador del view model (`vm.edit`): la hoja se ve mientras `open`. */
  draft: ProfileViewModel['edit'];
  email: string;
  onChangeName: (text: string) => void;
  onChangePhone: (text: string) => void;
  onPickPhoto: (source: PhotoSource) => void;
  onRemovePhoto: () => void;
  /** «Cancelar», el velo, el atrás de Android o el arrastre: se descarta el borrador. */
  onCancel: () => void;
  onSave: () => void;
}

/**
 * Hoja «Editar perfil» (`FinalPerfil`): avatar 72 con «Cambiar foto» (abre el menú «Tomar foto» /
 * «Elegir de la galería») y, si hay foto, «Quitar foto»; Nombre y Teléfono (+57) contorneados; el
 * correo de solo lectura con por qué no se cambia; «Cancelar» / «Guardar cambios» de 54. Los avisos
 * (guardar falló, permiso negado) van dentro de la hoja: el snackbar quedaría debajo del `Modal`.
 * Solo dibuja: el borrador y sus reglas viven en `useProfileViewModel`.
 */
export function EditProfileSheet({ draft, onCancel, ...rest }: EditProfileSheetProps) {
  return (
    <BottomSheet
      testID="edit-profile-sheet"
      visible={draft.open}
      onClose={onCancel}
      title="Editar perfil"
      dismissLabel="Cerrar sin guardar"
    >
      {/* Contenido aparte: el menú de la foto se cierra solo cuando la hoja se desmonta. */}
      <EditProfileContent draft={draft} onCancel={onCancel} {...rest} />
    </BottomSheet>
  );
}

function EditProfileContent({
  draft,
  email,
  onChangeName,
  onChangePhone,
  onPickPhoto,
  onRemovePhoto,
  onCancel,
  onSave,
}: EditProfileSheetProps) {
  const p = useTheme().palette;
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const [menuOpen, setMenuOpen] = useState(false);

  const pick = (source: PhotoSource) => {
    setMenuOpen(false);
    onPickPhoto(source);
  };

  return (
    <View style={styles.content}>
      <View style={styles.photoRow}>
        <ProfileAvatar
          testID="edit-profile-avatar"
          size={72}
          initial={draft.initial}
          photoUri={draft.photoUri}
          photoKey={draft.photoKey}
          pop={draft.pop}
        />
        <View style={styles.photoColumn}>
          <View style={styles.photoButtons}>
            <Button
              variant="tonal"
              size="small"
              icon="camera"
              label="Cambiar foto"
              onPress={() => setMenuOpen((open) => !open)}
              disabled={draft.saving}
            />
            {draft.hasPhoto ? (
              <Button variant="text" size="small" label="Quitar foto" onPress={onRemovePhoto} disabled={draft.saving} />
            ) : null}
          </View>
          <Text height={null} style={[TypeScale.caption, { color: p.muted }]}>
            Desde la cámara o tu galería
          </Text>
        </View>
      </View>
      {menuOpen ? (
        <Animated.View
          testID="photo-source-menu"
          entering={reduceMotion ? undefined : menuEntering}
          style={[styles.menu, { backgroundColor: p.surface }, theme.shadows.menu]}
        >
          {PHOTO_OPTIONS.map((option) => (
            <Pressable
              key={option.source}
              accessibilityRole="button"
              accessibilityLabel={option.label}
              onPress={() => pick(option.source)}
              style={({ pressed }) => [styles.option, { backgroundColor: pressed ? p.background : 'transparent' }]}
            >
              <Icon name={option.icon} size={18} color={p.brand} />
              <Text height={null} style={[optionType, styles.flex, { color: p.ink }]}>
                {option.label}
              </Text>
            </Pressable>
          ))}
        </Animated.View>
      ) : null}
      <Field
        testID="edit-profile-name"
        variant="outlined"
        label="Nombre"
        value={draft.name}
        onChangeText={onChangeName}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        disabled={draft.saving}
      />
      <Field
        testID="edit-profile-phone"
        variant="outlined"
        label="Teléfono"
        prefix="+57"
        value={draft.phone}
        onChangeText={onChangePhone}
        placeholder="300 000 0000"
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        error={draft.phoneError}
        disabled={draft.saving}
      />
      <View
        testID="edit-profile-email"
        accessible
        accessibilityLabel={`Correo: ${email}. ${EMAIL_HINT}`}
        style={[styles.readOnly, { backgroundColor: p.background }]}
      >
        <Text height={null} style={[TypeScale.caption, { color: p.muted }]}>
          Correo
        </Text>
        <Text height={null} numberOfLines={1} style={[readOnlyValueType, { color: p.muted }]}>
          {email}
        </Text>
        <Text height={null} style={[TypeScale.caption, { color: p.muted }]}>
          {EMAIL_HINT}
        </Text>
      </View>
      {draft.message !== null ? (
        <View accessible accessibilityRole="alert" style={[styles.message, { backgroundColor: p.dangerContainer }]}>
          <Icon name="alert-circle" size={20} color={p.onDangerContainer} />
          <Text style={[messageType, styles.flex, { color: p.onDangerContainer }]}>{draft.message}</Text>
        </View>
      ) : null}
      <View style={styles.actions}>
        <Button
          variant="outline"
          size="medium"
          label="Cancelar"
          onPress={onCancel}
          disabled={draft.saving}
          style={styles.cancel}
        />
        <Button size="medium" label="Guardar cambios" onPress={onSave} loading={draft.saving} style={styles.save} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // `gap: 16px` del mockup entre la foto, los campos y los botones.
  content: { gap: 16 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  photoColumn: { flex: 1, minWidth: 0, gap: 6, alignItems: 'flex-start' },
  photoButtons: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  menu: { padding: 6, borderRadius: 20, transformOrigin: 'top' },
  option: {
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  readOnly: { gap: 2, paddingVertical: 8, paddingHorizontal: 16, borderRadius: Radii.field },
  message: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: Radii.field },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancel: { flex: 1, paddingHorizontal: 12 },
  save: { flex: 1.3, paddingHorizontal: 12 },
});
