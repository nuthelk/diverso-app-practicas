import { fireEvent, screen, within } from '@testing-library/react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { bogotaInstant } from '@/core';
import { BirthDateSheet } from '@/features/shared/components/BirthDateSheet';

import { advanceTime } from '../../../support/reanimated';
import { renderWithTheme } from '../../../ui/support/render-with-theme';

/**
 * Calendario de la fecha de nacimiento: una hoja con tres pasos (año, mes y día) que escribe la fecha
 * como `DD/MM/AAAA` en el campo. Las reglas de qué fecha sirve son las de `isValidBirthDate`.
 */

const INSETS = { top: 24, left: 0, right: 0, bottom: 0 };

async function renderSheet({ value = '' }: { value?: string } = {}) {
  const onChangeText = jest.fn();
  const onClose = jest.fn();
  const ui = (visible: boolean) => (
    <SafeAreaInsetsContext.Provider value={INSETS}>
      <BirthDateSheet visible={visible} value={value} onChangeText={onChangeText} onClose={onClose} />
    </SafeAreaInsetsContext.Provider>
  );
  const result = await renderWithTheme(ui(true));
  await advanceTime(600);
  return {
    onChangeText,
    onClose,
    reopen: async () => {
      await result.rerender(ui(false));
      await advanceTime(600);
      await result.rerender(ui(true));
      await advanceTime(600);
    },
  };
}

const sheet = () => within(screen.getByTestId('birth-date-sheet'));
const button = (name: string) => sheet().getByRole('button', { name });
const maybeButton = (name: string) => sheet().queryByRole('button', { name });
const yearButtons = () => sheet().getAllByRole('button', { name: /^\d{4}$/ });
const dayButtons = () => sheet().getAllByRole('button', { name: /^\d{1,2} de \w+ de \d{4}$/ });

beforeEach(() => {
  jest.useFakeTimers();
  // 10 de diciembre de 2026 al mediodía en Bogotá.
  jest.setSystemTime(bogotaInstant(2026, 12, 10, 12));
});
afterEach(() => jest.useRealTimers());

describe('paso del año', () => {
  test('sin fecha en el campo abre en el año: del de hoy al más viejo que acepta la fecha de nacimiento', async () => {
    await renderSheet();

    expect(sheet().getByRole('header')).toHaveTextContent('Fecha de nacimiento');
    expect(sheet().getByText('Elige el año')).toBeOnTheScreen();
    const years = yearButtons().map((y) => y.props.accessibilityLabel);
    expect(years[0]).toBe('2026');
    expect(years.at(-1)).toBe('1900');
    expect(years).toHaveLength(2026 - 1900 + 1);
    expect(maybeButton('2027')).toBeNull();
    expect(maybeButton('1899')).toBeNull();
  });

  test('un texto a medias en el campo no cuenta como fecha: también abre en el año', async () => {
    await renderSheet({ value: '17/04' });

    expect(sheet().getByText('Elige el año')).toBeOnTheScreen();
  });

  test('una fecha que no se acepta (futura) en el campo tampoco: abre en el año', async () => {
    await renderSheet({ value: '11/12/2026' });

    expect(sheet().getByText('Elige el año')).toBeOnTheScreen();
  });
});

describe('año → mes → día', () => {
  test('elegir año, mes y día escribe la fecha como DD/MM/AAAA y cierra la hoja', async () => {
    const { onChangeText, onClose } = await renderSheet();

    await fireEvent.press(button('1996'));
    expect(sheet().getByText('Elige el mes')).toBeOnTheScreen();
    expect(sheet().getAllByRole('button', { name: /^\w+ de 1996$/ })).toHaveLength(12);

    await fireEvent.press(button('marzo de 1996'));
    expect(sheet().getByText('Elige el día')).toBeOnTheScreen();
    expect(sheet().getByText('marzo de 1996')).toBeOnTheScreen();
    expect(onChangeText).not.toHaveBeenCalled();

    await fireEvent.press(button('4 de marzo de 1996'));
    expect(onChangeText.mock.calls).toEqual([['04/03/1996']]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('los meses van de enero a diciembre, en español', async () => {
    await renderSheet();
    await fireEvent.press(button('1996'));

    const months = sheet().getAllByRole('button', { name: /^\w+ de 1996$/ });
    expect(months.map((m) => m.props.accessibilityLabel)).toEqual(
      ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'].map(
        (month) => `${month} de 1996`,
      ),
    );
  });

  test('el mes muestra sus días en una semana que empieza el domingo, con las casillas vacías del primer día', async () => {
    await renderSheet();
    await fireEvent.press(button('1996'));
    await fireEvent.press(button('marzo de 1996'));

    // 1 de marzo de 1996 fue viernes: con la semana desde el domingo quedan cinco casillas vacías.
    expect(sheet().getAllByTestId('birth-date-blank')).toHaveLength(5);
    expect(dayButtons()).toHaveLength(31);
    expect(sheet().getByTestId('birth-date-weekdays', { includeHiddenElements: true })).toHaveTextContent('DLMMJVS');
  });

  test('febrero tiene 29 días en un año bisiesto y 28 en uno que no', async () => {
    await renderSheet();
    await fireEvent.press(button('2024'));
    await fireEvent.press(button('febrero de 2024'));
    expect(dayButtons()).toHaveLength(29);
    expect(button('29 de febrero de 2024')).toBeEnabled();

    await fireEvent.press(button('febrero de 2024, cambiar el mes'));
    await fireEvent.press(button('2024, cambiar el año'));
    await fireEvent.press(button('2023'));
    await fireEvent.press(button('febrero de 2023'));
    expect(dayButtons()).toHaveLength(28);
  });

  test('la fecha es del día de calendario: no se corre por la zona horaria', async () => {
    const { onChangeText } = await renderSheet();
    await fireEvent.press(button('2000'));
    await fireEvent.press(button('enero de 2000'));
    await fireEvent.press(button('1 de enero de 2000'));

    expect(onChangeText).toHaveBeenCalledWith('01/01/2000');
  });
});

describe('con una fecha en el campo', () => {
  test('abre en el día de ese mes con el día marcado', async () => {
    await renderSheet({ value: '17/04/1998' });

    expect(sheet().getByText('Elige el día')).toBeOnTheScreen();
    expect(sheet().getByText('abril de 1998')).toBeOnTheScreen();
    expect(dayButtons()).toHaveLength(30);
    expect(button('17 de abril de 1998').props.accessibilityState).toMatchObject({ selected: true });
    expect(button('16 de abril de 1998').props.accessibilityState).toMatchObject({ selected: false });
  });

  test('desde el día se vuelve al mes y al año, y se ve lo que estaba elegido', async () => {
    await renderSheet({ value: '17/04/1998' });

    await fireEvent.press(button('abril de 1998, cambiar el mes'));
    expect(sheet().getByText('Elige el mes')).toBeOnTheScreen();
    expect(button('abril de 1998').props.accessibilityState).toMatchObject({ selected: true });
    expect(button('mayo de 1998').props.accessibilityState).toMatchObject({ selected: false });

    await fireEvent.press(button('1998, cambiar el año'));
    expect(sheet().getByText('Elige el año')).toBeOnTheScreen();
    expect(button('1998').props.accessibilityState).toMatchObject({ selected: true });
  });

  test('al abrirla de nuevo vuelve a empezar desde lo que hay en el campo', async () => {
    const { reopen } = await renderSheet();
    await fireEvent.press(button('1996'));
    expect(sheet().getByText('Elige el mes')).toBeOnTheScreen();

    await reopen();

    expect(sheet().getByText('Elige el año')).toBeOnTheScreen();
  });
});

describe('fechas que no se aceptan', () => {
  beforeEach(() => jest.setSystemTime(bogotaInstant(2026, 6, 10, 12)));

  test('los meses de este año que aún no llegan están deshabilitados', async () => {
    await renderSheet();
    await fireEvent.press(button('2026'));

    expect(button('junio de 2026')).toBeEnabled();
    expect(button('julio de 2026')).toBeDisabled();
    expect(button('diciembre de 2026')).toBeDisabled();
    expect(button('julio de 2026').props.accessibilityState).toMatchObject({ disabled: true });
    expect(button('enero de 2026')).toBeEnabled();
  });

  test('los días futuros están deshabilitados; hoy no', async () => {
    const { onChangeText, onClose } = await renderSheet();
    await fireEvent.press(button('2026'));
    await fireEvent.press(button('junio de 2026'));

    expect(button('10 de junio de 2026')).toBeEnabled();
    expect(button('11 de junio de 2026')).toBeDisabled();
    expect(button('30 de junio de 2026')).toBeDisabled();
    await fireEvent.press(button('11 de junio de 2026'));
    expect(onChangeText).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();

    await fireEvent.press(button('10 de junio de 2026'));
    expect(onChangeText.mock.calls).toEqual([['10/06/2026']]);
  });

  test('hoy es el de Bogotá: de noche el reloj UTC ya marca mañana y ese día sigue sin poder elegirse', async () => {
    // 10 de junio, 21:00 en Bogotá = 11 de junio, 02:00 UTC.
    jest.setSystemTime(bogotaInstant(2026, 6, 10, 21));
    await renderSheet();
    await fireEvent.press(button('2026'));
    await fireEvent.press(button('junio de 2026'));

    expect(button('10 de junio de 2026')).toBeEnabled();
    expect(button('11 de junio de 2026')).toBeDisabled();
  });
});

describe('cancelar', () => {
  test('«Cerrar» deja el campo como estaba', async () => {
    const { onChangeText, onClose } = await renderSheet({ value: '17/04/1998' });

    await fireEvent.press(button('Cerrar'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onChangeText).not.toHaveBeenCalled();
  });

  test('tocar el velo también cierra sin cambiar nada', async () => {
    const { onChangeText, onClose } = await renderSheet();

    const scrim = screen.getByTestId('birth-date-sheet-scrim', { includeHiddenElements: true });
    expect(scrim.props.accessibilityLabel).toBe('Cerrar sin cambiar la fecha');
    await fireEvent.press(scrim);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onChangeText).not.toHaveBeenCalled();
  });
});
