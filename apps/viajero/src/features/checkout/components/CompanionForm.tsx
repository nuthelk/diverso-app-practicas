import type { Ref } from 'react';
import { StyleSheet } from 'react-native';

import { DocumentType } from '@/core';
import { DocumentTypeSelect } from '@/features/auth/components/DocumentTypeSelect';
import { DOCUMENT_INPUT } from '@/features/shared/traveler-fields';
import { Card, Field, Text, type FieldInput } from '@/ui/components';
import { useReduceMotion, useTheme } from '@/ui/theme';

import type { CompanionField, CompanionMessages } from '../companions-form';
import { font } from './checkout-type';

const titleType = font(15, '800');

/** Lo que muestra el formulario de un acompañante: el borrador, si su menú está abierto y sus avisos. */
export interface CompanionFormData {
  name: string;
  birthDate: string;
  documentType: DocumentType;
  documentNumber: string;
  phone: string;
  emergencyPhone: string;
  menuOpen: boolean;
  errors: CompanionMessages;
}

/**
 * «Acompañante N»: nombre completo, fecha de nacimiento, tipo y número de documento, celular
 * («opcional para menores de edad») y celular de contacto de emergencia. Los campos son los de «Completa
 * tus datos» pero sin el perfil: el estado y las reglas son del view model del checkout. Los celulares
 * no llevan prefijo fijo ni autocompletado (no son los de quien compra) y pueden ser internacionales.
 * [fieldRef] y [onNext] arman el «siguiente» del teclado entre campos y entre acompañantes; [isLast] es
 * el último campo del último formulario («listo»).
 */
export function CompanionForm({
  index,
  data,
  isLast,
  documentTypes,
  onChange,
  onPickDocumentType,
  onToggleMenu,
  onCloseMenu,
  fieldRef,
  onNext,
}: {
  index: number;
  data: CompanionFormData;
  isLast: boolean;
  documentTypes: readonly DocumentType[];
  onChange: (field: CompanionField, text: string) => void;
  onPickDocumentType: (type: DocumentType) => void;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  fieldRef: (field: CompanionField) => Ref<FieldInput>;
  onNext: (field: CompanionField) => void;
}) {
  const p = useTheme().palette;
  const reduceMotion = useReduceMotion();
  const { errors } = data;
  const passport = data.documentType === DocumentType.passport;
  const input = DOCUMENT_INPUT[data.documentType];
  const next = (field: CompanionField) => ({
    returnKeyType: isLast && field === 'emergencyPhone' ? ('done' as const) : ('next' as const),
    onSubmitEditing: () => onNext(field),
    onFocus: onCloseMenu,
    inputRef: fieldRef(field),
  });
  return (
    <Card testID={`companion-${index}`} variant="inner" style={styles.card}>
      <Text accessibilityRole="header" height={null} style={[titleType, { color: p.ink }]}>
        {`Acompañante ${index + 1}`}
      </Text>
      <Field
        label="Nombre completo"
        value={data.name}
        onChangeText={(text) => onChange('name', text)}
        error={errors.name}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        maxLength={120}
        {...next('name')}
      />
      <Field
        label="Fecha de nacimiento"
        value={data.birthDate}
        onChangeText={(text) => onChange('birthDate', text)}
        error={errors.birthDate}
        placeholder="DD/MM/AAAA"
        keyboardType="number-pad"
        maxLength={10}
        {...next('birthDate')}
      />
      <DocumentTypeSelect
        value={data.documentType}
        open={data.menuOpen}
        onToggle={onToggleMenu}
        onPick={onPickDocumentType}
        reduceMotion={reduceMotion}
        types={documentTypes}
        error={errors.documentType}
        inline
      />
      <Field
        label="Número de documento"
        value={data.documentNumber}
        onChangeText={(text) => onChange('documentNumber', text)}
        error={errors.documentNumber}
        placeholder={input.placeholder}
        keyboardType={input.keyboard}
        autoCapitalize={passport ? 'characters' : 'none'}
        autoCorrect={false}
        maxLength={24}
        {...next('documentNumber')}
      />
      <Field
        label="Celular (opcional para menores de edad)"
        value={data.phone}
        onChangeText={(text) => onChange('phone', text)}
        error={errors.phone}
        placeholder="300 000 0000"
        keyboardType="phone-pad"
        maxLength={20}
        {...next('phone')}
      />
      <Field
        label="Celular de contacto de emergencia"
        value={data.emergencyPhone}
        onChangeText={(text) => onChange('emergencyPhone', text)}
        error={errors.emergencyPhone}
        placeholder="300 000 0000 o +34 600 000 000"
        keyboardType="phone-pad"
        maxLength={20}
        {...next('emergencyPhone')}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 12 },
});
