import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useRef } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDependencies } from '@/composition';
import { DocumentType } from '@/core';
import { useKeyboardHeight } from '@/features/shared/use-keyboard-height';
import { safeGoBack } from '@/router';
import { BottomActionBar, Button, Card, Field, Icon, IconButton, Text, type FieldInput } from '@/ui/components';
import { Appear } from '@/ui/components/motion';
import { manropeFamily, Radii, TypeScale, useReduceMotion, useTheme, type TypeStyle } from '@/ui/theme';

import { documentMenuHeight, DocumentTypeSelect } from '../components/DocumentTypeSelect';
import { useTravelerDetailsViewModel } from '../view-models/useTravelerDetailsViewModel';

/** La fila de «Volver» 5 bajo la zona segura (top 52 sobre los 47 de la barra del mockup). */
const HEADER_TOP = 5;
/** Título a 24 de la fila (120 − 96) y la tarjeta a 24 del título (228 − 204). */
const SECTION_GAP = 24;
/** La tarjeta entra 80 ms después del título (`animation-delay: 80ms`). */
const CARD_DELAY = 80;
/** La columna del mockup (390) con algo de aire: en pantallas anchas no se estira. */
const COLUMN_MAX_WIDTH = 420;
/**
 * Con el menú abierto, lo que sobresale de la tarjeta (el menú arranca a 66 del campo y debajo del
 * campo quedan ~200 de tarjeta): se suma al final del scroll para que se pueda ver y tocar entero.
 */
const menuRoom = (typeCount: number) => documentMenuHeight(typeCount) - 130;

/** 13/700 de «Paso 2 de 2». */
const stepType: TypeStyle = { fontSize: 13, fontFamily: manropeFamily('700'), letterSpacing: 0 };
/** 15/500/22 del texto bajo el título. */
const introType: TypeStyle = { ...TypeScale.body, lineHeight: 22 };
/** 12/600/18 del aviso de la Ley 1581. */
const noticeType: TypeStyle = { fontSize: 12, fontFamily: manropeFamily('600'), lineHeight: 18, letterSpacing: 0 };
/** 14/600/20 del aviso de error (como el del login). */
const errorType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('600'), lineHeight: 20, letterSpacing: 0 };

/**
 * «Completa tus datos» (`/registro/datos`, `FinalDatos`, T17). Sin `desde` es el paso 2 del
 * registro: «Paso 2 de 2» arriba y «Completar después» (→ Explorar) bajo «Guardar y continuar».
 * Con `desde` (el checkout que pidió los datos antes de pagar, OK-8) no lleva ninguno de los dos y
 * al guardar vuelve ahí: `dismissTo` regresa a ESA pantalla si sigue en la pila (el pago sigue donde
 * estaba) o la abre si no.
 *
 * El estado vive en `useTravelerDetailsViewModel` (MVVM). La barra de abajo sube con el teclado. El
 * atrás de Android cierra el menú si está abierto y, sin historial (la cuenta recién creada), hace
 * lo de «Volver» en vez de cerrar la app.
 */
export function TravelerDetailsView({ from }: { from: string | null }) {
  const p = useTheme().palette;
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const reduceMotion = useReduceMotion();
  const keyboard = useKeyboardHeight();
  const { profiles } = useDependencies();
  // «Siguiente» del teclado: de la fecha al celular, al de emergencia y al número (el tipo de documento es un menú).
  const phoneRef = useRef<FieldInput>(null);
  const emergencyRef = useRef<FieldInput>(null);
  const numberRef = useRef<FieldInput>(null);
  const vm = useTravelerDetailsViewModel({ profiles, from, onDone: (destination) => router.dismissTo(destination as Href) });

  useEffect(() => {
    void vm.load();
    // Solo al abrir la pantalla.
  }, []);

  const goBack = () => safeGoBack(router, vm.destination);

  const onHardwareBack = useEffectEvent((): boolean => {
    if (vm.menuOpen) {
      vm.closeMenu();
      return true;
    }
    if (router.canGoBack()) return false;
    goBack();
    return true;
  });
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => onHardwareBack());
      return () => subscription.remove();
    }, []),
  );

  const { errors } = vm;
  const passport = vm.documentType === DocumentType.passport;
  return (
    <View testID="screen-TravelerDetailsView" style={[styles.screen, { backgroundColor: p.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + HEADER_TOP }]}>
        <IconButton icon="arrow-left" accessibilityLabel="Volver" onPress={goBack} />
        {vm.isSignUpStep ? <SignUpProgress /> : null}
      </View>
      <ScrollView
        testID="traveler-details-scroll"
        style={styles.screen}
        // `flexGrow`: el contenido llena al menos el alto visible, así el fondo que cierra el menú llega
        // hasta la barra también en teléfonos altos (si no, debajo de la tarjeta quedaba un hueco sin él).
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 + (vm.menuOpen ? menuRoom(vm.documentTypes.length) : 0) }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* Tocar fuera del menú lo cierra (queda debajo de la tarjeta, que se pinta después). */}
        {vm.menuOpen ? (
          <Pressable testID="document-type-backdrop" accessible={false} onPress={vm.closeMenu} style={StyleSheet.absoluteFill} />
        ) : null}
        <View style={styles.column} pointerEvents="box-none">
          <Appear entrance="form" style={styles.titleBlock}>
            <Text accessibilityRole="header" style={[TypeScale.screenTitle, styles.title, { color: p.ink }]}>
              Completa tus datos
            </Text>
            <Text style={[introType, { color: p.muted }]}>{vm.intro}</Text>
          </Appear>
          <Appear entrance="form" delay={CARD_DELAY}>
            <Card floating testID="traveler-details-card" style={styles.card}>
              <Field
                label="Fecha de nacimiento"
                value={vm.birthDate}
                onChangeText={vm.setBirthDate}
                onFocus={vm.closeMenu}
                error={errors.birthDate}
                placeholder="DD/MM/AAAA"
                keyboardType="number-pad"
                maxLength={10}
                autoComplete="birthdate-full"
                returnKeyType="next"
                onSubmitEditing={() => phoneRef.current?.focus()}
              />
              <Field
                label="Teléfono celular"
                prefix="+57"
                inputRef={phoneRef}
                value={vm.phone}
                onChangeText={vm.setPhone}
                onFocus={vm.closeMenu}
                error={errors.phone}
                placeholder="300 000 0000"
                keyboardType="phone-pad"
                maxLength={12}
                autoComplete="tel-national"
                textContentType="telephoneNumber"
                returnKeyType="next"
                onSubmitEditing={() => emergencyRef.current?.focus()}
              />
              <Field
                label="Celular de contacto de emergencia"
                inputRef={emergencyRef}
                value={vm.emergencyPhone}
                onChangeText={vm.setEmergencyPhone}
                onFocus={vm.closeMenu}
                error={errors.emergencyPhone}
                placeholder="300 000 0000 o +34 600 000 000"
                keyboardType="phone-pad"
                maxLength={20}
                returnKeyType="next"
                onSubmitEditing={() => numberRef.current?.focus()}
              />
              <DocumentTypeSelect
                value={vm.documentType}
                open={vm.menuOpen}
                onToggle={vm.toggleMenu}
                onPick={vm.setDocumentType}
                reduceMotion={reduceMotion}
                types={vm.documentTypes}
              />
              <Field
                label="Número de documento"
                inputRef={numberRef}
                value={vm.documentNumber}
                onChangeText={vm.setDocumentNumber}
                onFocus={vm.closeMenu}
                error={errors.documentNumber}
                placeholder={vm.documentPlaceholder}
                keyboardType={vm.documentKeyboard}
                autoCapitalize={passport ? 'characters' : 'none'}
                autoCorrect={false}
                maxLength={24}
                returnKeyType="done"
              />
              <View style={styles.notice}>
                <Icon name="lock" size={15} color={p.brand} />
                <Text style={[noticeType, styles.noticeText, { color: p.muted }]}>
                  Tratamos estos datos conforme a la Ley 1581 de 2012 y solo los compartimos con la agencia de cada reserva.
                </Text>
              </View>
              {vm.error !== null ? (
                <View accessible accessibilityRole="alert" style={[styles.error, { backgroundColor: p.dangerContainer }]}>
                  <Icon name="alert-circle" size={20} color={p.onDangerContainer} />
                  <Text style={[errorType, styles.noticeText, { color: p.onDangerContainer }]}>{vm.error}</Text>
                </View>
              ) : null}
            </Card>
          </Appear>
        </View>
      </ScrollView>
      <BottomActionBar testID="traveler-details-bar" keyboardHeight={keyboard} style={styles.bar}>
        <Button label="Guardar y continuar" onPress={() => void vm.save()} loading={vm.saving} />
        {vm.isSignUpStep ? (
          <Button variant="mutedText" label="Completar después" onPress={vm.skip} disabled={vm.saving} />
        ) : null}
      </BottomActionBar>
    </View>
  );
}

/** «Paso 2 de 2»: dos tramos de 6 de la marca (los dos llenos) y el texto. Una sola parada para el lector. */
function SignUpProgress() {
  const p = useTheme().palette;
  return (
    <>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Paso 2 de 2"
        accessibilityValue={{ min: 1, max: 2, now: 2 }}
        style={styles.progress}
      >
        {[0, 1].map((i) => (
          <View
            key={i}
            testID="signup-progress-segment"
            style={[styles.segment, { backgroundColor: p.brand }]}
          />
        ))}
      </View>
      <Text
        height={null}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[stepType, { color: p.muted }]}
      >
        Paso 2 de 2
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16 },
  progress: { flex: 1, flexDirection: 'row', gap: 6 },
  segment: { flex: 1, height: 6, borderRadius: 3 },
  column: { width: '100%', maxWidth: COLUMN_MAX_WIDTH, alignSelf: 'center', paddingHorizontal: 16 },
  // El título a 24 de los bordes de la pantalla (16 de la columna + 8).
  // Sin toques: con el menú abierto, tocar el título lo cierra (llega al fondo de abajo).
  titleBlock: { marginTop: SECTION_GAP, marginBottom: SECTION_GAP, paddingHorizontal: 8, gap: 6, pointerEvents: 'none' },
  title: { lineHeight: 34 },
  card: { padding: 18, gap: 12 },
  notice: { flexDirection: 'row', gap: 8, paddingTop: 2, paddingHorizontal: 4 },
  noticeText: { flex: 1 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: Radii.field },
  bar: { gap: 2 },
});
