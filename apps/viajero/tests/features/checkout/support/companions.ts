import { act, fireEvent, screen, within } from '@testing-library/react-native';

import { DocumentType } from '@/core';
import type { useCheckoutViewModel } from '@/features/checkout/view-models/useCheckoutViewModel';

type Vm = ReturnType<typeof useCheckoutViewModel>;
type Field = Parameters<Vm['companions']['setField']>[1];

/** Lo que escribe quien compra en el formulario de un acompañante (tal cual, con máscaras y puntos). */
export interface CompanionInput {
  name: string;
  birthDate: string;
  documentType?: DocumentType;
  documentNumber: string;
  phone: string;
  emergencyPhone: string;
}

/** Una acompañante adulta con todo bien. */
export const ADULT_INPUT: CompanionInput = {
  name: 'Camila Restrepo Gómez',
  birthDate: '17041998',
  documentNumber: '1.020.304.050',
  phone: '300 123 4567',
  emergencyPhone: '+34 600 111 222',
};

/** Un menor de 11 años con registro civil, sin celular propio. */
export const MINOR_INPUT: CompanionInput = {
  name: 'Mateo Restrepo',
  birthDate: '05032015',
  documentType: DocumentType.civilRegistry,
  documentNumber: '1234567890',
  phone: '',
  emergencyPhone: '3101234567',
};

/** Lo que `saveCompanions` debe recibir para [ADULT_INPUT] (todo normalizado). */
export const ADULT_COMPANION = {
  name: 'Camila Restrepo Gómez',
  birthDate: new Date(1998, 3, 17),
  documentType: 'cc',
  documentNumber: '1020304050',
  phone: '3001234567',
  emergencyPhone: '+34600111222',
};

/** Lo que `saveCompanions` debe recibir para [MINOR_INPUT]. */
export const MINOR_COMPANION = {
  name: 'Mateo Restrepo',
  birthDate: new Date(2015, 2, 5),
  documentType: 'rc',
  documentNumber: '1234567890',
  phone: null,
  emergencyPhone: '3101234567',
};

/** Llena el formulario del acompañante [index] por el view model, como si se escribiera. */
export async function fillCompanion(result: { current: Vm }, index: number, input: CompanionInput): Promise<void> {
  const fields: Field[] = ['name', 'birthDate', 'documentNumber', 'phone', 'emergencyPhone'];
  for (const field of fields) {
    await act(() => result.current.companions.setField(index, field, input[field]));
  }
  if (input.documentType !== undefined) await act(() => result.current.companions.setDocumentType(index, input.documentType!));
}

/** Llena los formularios de [inputs] (uno por acompañante) y marca la declaración. */
export async function fillCompanions(result: { current: Vm }, inputs: CompanionInput[], { declare = true } = {}): Promise<void> {
  for (const [index, input] of inputs.entries()) await fillCompanion(result, index, input);
  if (declare) await act(() => result.current.companions.setAuthorization(true));
}

/** La declaración del contrato, palabra por palabra (también es el nombre accesible de la casilla). */
export const DECLARATION_TEXT =
  'Declaro que mis acompañantes me autorizaron a compartir sus datos con Diverso y con la agencia de este plan para el viaje y el seguro, o que soy su madre, padre o representante legal si son menores de edad.';

/** Escribe en la pantalla el formulario «Acompañante N» (N = [index] + 1), campo por campo. */
export async function fillCompanionForm(index: number, input: CompanionInput): Promise<void> {
  const form = within(screen.getByTestId(`companion-${index}`));
  await fireEvent.changeText(form.getByLabelText('Nombre completo'), input.name);
  await fireEvent.changeText(form.getByLabelText('Fecha de nacimiento'), input.birthDate);
  if (input.documentType !== undefined) {
    await fireEvent.press(form.getByTestId('document-type-button'));
    await fireEvent.press(form.getByTestId(`document-type-option-${input.documentType}`));
  }
  await fireEvent.changeText(form.getByLabelText('Número de documento'), input.documentNumber);
  await fireEvent.changeText(form.getByLabelText('Celular (opcional para menores de edad)'), input.phone);
  await fireEvent.changeText(form.getByLabelText('Celular de contacto de emergencia'), input.emergencyPhone);
}

/** Marca la casilla de la declaración. */
export const acceptDeclaration = () => fireEvent.press(screen.getByRole('checkbox', { name: DECLARATION_TEXT }));
