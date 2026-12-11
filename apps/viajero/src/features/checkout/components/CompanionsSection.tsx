import { useRef } from 'react';
import { Keyboard, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import type { DocumentType } from '@/core';
import { Checkbox, Text, type FieldInput } from '@/ui/components';
import { TypeScale, useTheme } from '@/ui/theme';

import { COMPANIONS_DECLARATION, type CompanionField } from '../model/companions-form';
import type { useCheckoutViewModel } from '../view-models/useCheckoutViewModel';
import { CompanionForm } from './CompanionForm';
import { CheckoutSection } from './CheckoutSection';
import { font } from './checkout-type';

const introType = font(13, '500', 20);

/** El orden de los campos de un formulario para el «siguiente» del teclado (el tipo de documento es un menú). */
const FIELD_ORDER: readonly CompanionField[] = ['name', 'birthDate', 'documentNumber', 'phone', 'emergencyPhone'];

/**
 * «Tus acompañantes» (S1–S5): con más de una persona, un formulario por acompañante y la casilla de
 * declaración, antes de «Pago». El estado y las reglas son de [companions] (el view model del checkout);
 * aquí solo se pintan y se arma el «siguiente» del teclado, que recorre los campos de cada formulario
 * y pasa al siguiente acompañante. [onLayout] deja a la pantalla saber dónde está la sección para
 * llevar ahí cuando se intenta pagar con datos incompletos.
 */
export function CompanionsSection({
  companions,
  onLayout,
}: {
  companions: ReturnType<typeof useCheckoutViewModel>['companions'];
  onLayout?: (event: LayoutChangeEvent) => void;
}) {
  const p = useTheme().palette;
  const inputs = useRef(new Map<string, FieldInput | null>());
  const inputKey = (index: number, field: CompanionField) => `${index}:${field}`;

  /** Pasa el foco al campo que sigue; tras el último de todos, baja el teclado. */
  const focusNext = (index: number, field: CompanionField) => {
    const position = FIELD_ORDER.indexOf(field);
    const target =
      position < FIELD_ORDER.length - 1 ? inputKey(index, FIELD_ORDER[position + 1]!) : inputKey(index + 1, FIELD_ORDER[0]!);
    const input = inputs.current.get(target);
    if (input) input.focus();
    else Keyboard.dismiss();
  };

  return (
    <View testID="checkout-companions" onLayout={onLayout}>
      <CheckoutSection title="Tus acompañantes">
        <Text height={null} style={[introType, { color: p.muted }]}>
          {companions.count === 1
            ? 'Necesitamos los datos de la persona que viaja contigo. La agencia los usa para el seguro y la lista de viajeros.'
            : `Necesitamos los datos de las ${companions.count} personas que viajan contigo. La agencia los usa para el seguro y la lista de viajeros.`}
        </Text>
        {companions.forms.map((form, index) => (
          <CompanionForm
            key={index}
            index={index}
            data={form}
            isLast={index === companions.count - 1}
            documentTypes={companions.documentTypes}
            onChange={(field, text) => companions.setField(index, field, text)}
            onPickDocumentType={(type: DocumentType) => companions.setDocumentType(index, type)}
            onToggleMenu={() => companions.toggleMenu(index)}
            onCloseMenu={companions.closeMenu}
            fieldRef={(field) => (node) => void inputs.current.set(inputKey(index, field), node)}
            onNext={(field) => focusNext(index, field)}
          />
        ))}
        <Checkbox
          testID="companions-declaration"
          checked={companions.authorization}
          onChange={companions.setAuthorization}
          error={companions.authorizationError !== null}
          textSize="regular"
          label={COMPANIONS_DECLARATION}
        />
        {companions.authorizationError !== null ? (
          <Text height={null} accessibilityLiveRegion="polite" style={[TypeScale.caption, styles.error, { color: p.danger }]}>
            {companions.authorizationError}
          </Text>
        ) : null}
      </CheckoutSection>
    </View>
  );
}

const styles = StyleSheet.create({
  // Alineado con el texto de la casilla (caja de 22 + 12 de aire).
  error: { paddingLeft: 34 },
});
