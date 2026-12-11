import { useState } from 'react';
import { Keyboard } from 'react-native';

import { Field, type FieldProps } from '@/ui/components';

import { BirthDateSheet } from './BirthDateSheet';

/**
 * «Fecha de nacimiento» de los formularios de datos del viajero («Completa tus datos» y los
 * acompañantes del checkout): el campo con la máscara `DD/MM/AAAA` de siempre y, a la derecha, el
 * ícono que abre [BirthDateSheet]. El valor que elige el calendario entra por [onChangeText], igual
 * que si se escribiera, así el view model valida y limpia el aviso como al teclear.
 */
export function BirthDateField({ value, onChangeText, ...rest }: Omit<FieldProps, 'label' | 'action' | 'keyboardType' | 'maxLength'>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Field
        {...rest}
        label="Fecha de nacimiento"
        value={value}
        onChangeText={onChangeText}
        keyboardType="number-pad"
        maxLength={10}
        action={{
          icon: 'calendar',
          accessibilityLabel: 'Elegir fecha en el calendario',
          onPress: () => {
            Keyboard.dismiss();
            setOpen(true);
          },
        }}
      />
      <BirthDateSheet visible={open} value={value} onChangeText={onChangeText} onClose={() => setOpen(false)} />
    </>
  );
}
