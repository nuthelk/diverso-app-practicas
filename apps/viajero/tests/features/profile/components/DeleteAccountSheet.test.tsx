import { fireEvent, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { AccountDeletionBlockers, UserRole } from '@/core';
import { DeleteAccountSheet, type DeleteAccountSheetProps } from '@/features/profile/components/DeleteAccountSheet';
import type { DeleteAccountViewModel } from '@/features/profile/view-models/useDeleteAccountViewModel';
import { darkPalette, lightPalette, type Palette, type ThemeMode } from '@/ui/theme';

import { advanceTime } from '../../../support/reanimated';
import { icons, renderWithTheme } from '../../../ui/support/render-with-theme';

/**
 * Hoja «¿Eliminar tu cuenta?» (T8) sobre `BottomSheet`, en cada fase del view model: revisando, no se
 * pudo revisar, no permitida (agencia o admin), bloqueada, lista (con el aviso del reembolso rechazado)
 * y eliminando. Solo dibuja: las reglas están en `delete-account-view-model.test`.
 */

type SheetState = DeleteAccountViewModel['sheet'];

const traveler = (activeBookings: string[] = [], refundsInProgress: string[] = []) =>
  new AccountDeletionBlockers({
    deletable: activeBookings.length === 0 && refundsInProgress.length === 0,
    role: UserRole.traveler,
    activeBookings,
    refundsInProgress,
  });

const readyState: SheetState = {
  open: true,
  phase: 'ready',
  blockers: traveler(),
  rejectedRefunds: [],
  confirmation: '',
  message: null,
  canConfirm: false,
  busy: false,
};

const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) ?? {};
const hidden = { includeHiddenElements: true };

async function renderSheet(
  state: Partial<SheetState> = {},
  { mode = 'light', help = false }: { mode?: ThemeMode; help?: boolean } = {},
) {
  const handlers = {
    onClose: jest.fn(),
    onRetry: jest.fn(),
    onChangeConfirmation: jest.fn(),
    onConfirm: jest.fn(),
  } satisfies Omit<DeleteAccountSheetProps, 'state' | 'onHelp'>;
  const onHelp = help ? jest.fn() : null;
  await renderWithTheme(<DeleteAccountSheet state={{ ...readyState, ...state }} onHelp={onHelp} {...handlers} />, { mode });
  await advanceTime(600);
  return { ...handlers, onHelp };
}

const deleteButton = () => screen.getByRole('button', { name: 'Eliminar mi cuenta' });

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('es una hoja «¿Eliminar tu cuenta?» (diálogo); el velo se llama «Cerrar sin eliminar» y cierra', async () => {
  const { onClose } = await renderSheet();
  expect(screen.getByTestId('delete-account-sheet').props.role).toBe('dialog');
  expect(screen.getByRole('header', { name: '¿Eliminar tu cuenta?' })).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar sin eliminar', ...hidden }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

describe('lista para confirmar', () => {
  test('dice qué se borra, qué se conserva y por qué, y que no se puede deshacer', async () => {
    await renderSheet();
    expect(screen.getByRole('header', { name: 'Se borra para siempre' })).toBeOnTheScreen();
    for (const item of [
      'Tu cuenta: tu correo y tu contraseña',
      'Tu nombre, teléfono, fecha de nacimiento y documento',
      'Tu foto de perfil',
      'Tus autorizaciones de tratamiento de datos',
    ]) {
      expect(screen.getByText(item)).toBeOnTheScreen();
    }
    expect(screen.getByRole('header', { name: 'Se conserva, sin tus datos' })).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Tus reservas y pagos, sin tu nombre ni tus datos de contacto, porque la ley nos obliga a guardar los ' +
          'registros contables. Tus reseñas siguen publicadas como “Viajero”.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('No se puede deshacer.')).toBeOnTheScreen();
  });

  test('el campo «Escribe ELIMINAR para confirmar»: en mayúsculas, sin autocorrector; escribir avisa', async () => {
    const { onChangeConfirmation } = await renderSheet();
    const field = screen.getByLabelText('Escribe ELIMINAR para confirmar');
    expect(field.props).toMatchObject({ value: '', autoCapitalize: 'characters', autoCorrect: false });

    await fireEvent.changeText(field, 'ELIMINAR');
    expect(onChangeConfirmation).toHaveBeenCalledWith('ELIMINAR');
  });

  test('«Eliminar mi cuenta» (peligro) está deshabilitado hasta escribir la palabra, y su pista dice por qué', async () => {
    const { onConfirm } = await renderSheet();
    expect(deleteButton()).toBeDisabled();
    expect(deleteButton().props.accessibilityHint).toBe('Primero escribe ELIMINAR en el campo de arriba.');
    await fireEvent.press(deleteButton());
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test('con la palabra: habilitado, la pista dice que es destructivo y tocarlo confirma', async () => {
    const { onConfirm, onClose } = await renderSheet({ confirmation: 'ELIMINAR', canConfirm: true });
    expect(deleteButton()).toBeEnabled();
    expect(deleteButton().props.accessibilityHint).toBe('Borra tu cuenta para siempre. No se puede deshacer.');

    await fireEvent.press(deleteButton());
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('mientras elimina: el botón con progreso; el campo y «Cancelar» deshabilitados', async () => {
    await renderSheet({ phase: 'deleting', confirmation: 'ELIMINAR', canConfirm: false, busy: true });
    expect(deleteButton().props.accessibilityState).toMatchObject({ busy: true });
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(screen.getByLabelText('Escribe ELIMINAR para confirmar').props.editable).toBe(false);
  });

  test('tras un 500 o sin red: el aviso como alerta dentro de la hoja, y el botón sigue', async () => {
    const message = 'No pudimos eliminar tu cuenta. Sin conexión con el servidor. Revisa tu internet e intenta de nuevo.';
    await renderSheet({ message, confirmation: 'ELIMINAR', canConfirm: true });
    const alert = screen.getByRole('alert');
    expect(within(alert).getByText(message)).toBeOnTheScreen();
    expect(deleteButton()).toBeEnabled();
  });

  test('reembolso rechazado con WhatsApp: el aviso con los códigos y la ayuda con esos códigos en el mensaje', async () => {
    const { onHelp } = await renderSheet({ rejectedRefunds: ['DIV-RECH1'] }, { help: true });
    const warning = screen.getByTestId('delete-account-rejected-refunds');
    expect(warning.props.accessibilityRole).toBe('alert');
    expect(
      within(warning).getByText(
        'Tienes un reembolso que Wompi rechazó (DIV-RECH1). Si eliminas tu cuenta, perderemos tu contacto para ' +
          'devolverte ese dinero: escríbenos antes por WhatsApp.',
      ),
    ).toBeOnTheScreen();

    const help = screen.getByRole('button', { name: 'Escríbenos por WhatsApp' });
    expect(help.props.accessibilityHint).toBe('Abre WhatsApp');
    await fireEvent.press(help);
    expect(onHelp).toHaveBeenCalledWith('Hola, Diverso. Quiero eliminar mi cuenta y tengo un reembolso rechazado (DIV-RECH1).');
    // Avisa, pero no bloquea.
    expect(deleteButton()).toBeOnTheScreen();
  });

  test('reembolso rechazado sin WhatsApp: el aviso no nombra WhatsApp y no hay botón de ayuda', async () => {
    await renderSheet({ rejectedRefunds: ['DIV-RECH1', 'DIV-RECH2'] });
    expect(screen.getByText(/^Tienes reembolsos que Wompi rechazó \(DIV-RECH1 y DIV-RECH2\)\..*contacta a soporte antes de eliminarla\.$/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Escríbenos por WhatsApp' })).toBeNull();
  });

  test('sin reembolsos rechazados no hay aviso', async () => {
    await renderSheet();
    expect(screen.queryByTestId('delete-account-rejected-refunds')).toBeNull();
  });
});

describe('bloqueada', () => {
  test('el título y los motivos con los códigos, como alerta; sin campo ni «Eliminar mi cuenta»; «Entendido» cierra', async () => {
    const { onClose } = await renderSheet({ phase: 'blocked', blockers: traveler(['DIV-FUT01'], ['DIV-CAN01']) });
    const notice = screen.getByTestId('delete-account-blocked');
    expect(notice.props.accessibilityRole).toBe('alert');
    expect(within(notice).getByText('Aún no puedes eliminar tu cuenta')).toBeOnTheScreen();
    expect(
      within(notice).getByText(
        'Tu reserva DIV-FUT01 sigue activa (no ha salido o está pendiente de pago). Cancélala o espera a que pase (Mis reservas).',
      ),
    ).toBeOnTheScreen();
    expect(within(notice).getByText('El reembolso de tu reserva DIV-CAN01 está en curso. Espera a que termine.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Eliminar mi cuenta' })).toBeNull();
    expect(screen.queryByLabelText('Escribe ELIMINAR para confirmar')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Entendido' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('las listas vacías (una regla nueva del servidor): el texto genérico', async () => {
    await renderSheet({ phase: 'blocked', blockers: traveler([], []) });
    expect(screen.getByText('Tu cuenta tiene algo pendiente que no deja eliminarla todavía. Inténtalo más tarde.')).toBeOnTheScreen();
  });

  test('con WhatsApp ofrece ayuda (mensaje sin datos de la persona); sin número, no', async () => {
    const { onHelp } = await renderSheet({ phase: 'blocked', blockers: traveler(['DIV-FUT01']) }, { help: true });
    await fireEvent.press(screen.getByRole('button', { name: 'Escríbenos por WhatsApp' }));
    expect(onHelp).toHaveBeenCalledWith('Hola, Diverso. Necesito ayuda para eliminar mi cuenta.');
  });

  test('sin WhatsApp no hay botón de ayuda', async () => {
    await renderSheet({ phase: 'blocked', blockers: traveler(['DIV-FUT01']) });
    expect(screen.queryByRole('button', { name: 'Escríbenos por WhatsApp' })).toBeNull();
  });
});

test('no permitida (agencia o admin): «Esta cuenta no se puede eliminar desde la app.», sin eliminar; ayuda si hay número', async () => {
  const { onHelp } = await renderSheet(
    { phase: 'notAllowed', blockers: new AccountDeletionBlockers({ deletable: false, role: UserRole.agency, activeBookings: [], refundsInProgress: [] }) },
    { help: true },
  );
  const notice = screen.getByTestId('delete-account-not-allowed');
  expect(notice.props.accessibilityRole).toBe('alert');
  expect(within(notice).getByText('Esta cuenta no se puede eliminar desde la app.')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Eliminar mi cuenta' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Escríbenos por WhatsApp' }));
  expect(onHelp).toHaveBeenCalledWith('Hola, Diverso. Necesito ayuda para eliminar mi cuenta.');
});

describe('lector de pantalla', () => {
  /** El mock de React Native ya es un `jest.fn`: `spyOn` lo devuelve con las llamadas de antes. */
  const announcements = () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    return announce;
  };
  afterEach(() => jest.restoreAllMocks());

  test('bloqueada: el aviso es una sola parada (título, pausa y motivos) y se anuncia al aparecer', async () => {
    const announce = announcements();
    await renderSheet({ phase: 'blocked', blockers: traveler(['DIV-FUT01']) });
    const spokenText =
      'Aún no puedes eliminar tu cuenta. Tu reserva DIV-FUT01 sigue activa (no ha salido o está pendiente de pago). ' +
      'Cancélala o espera a que pase (Mis reservas).';
    expect(screen.getByTestId('delete-account-blocked').props.accessibilityLabel).toBe(spokenText);
    expect(announce).toHaveBeenCalledWith(spokenText);
  });

  test('no permitida se anuncia', async () => {
    const announce = announcements();
    await renderSheet({ phase: 'notAllowed' });
    expect(announce).toHaveBeenCalledWith('Esta cuenta no se puede eliminar desde la app.');
  });

  test('no se pudo revisar se anuncia', async () => {
    const announce = announcements();
    await renderSheet({ phase: 'loadFailed', message: 'No pudimos revisar tu cuenta. Revisa tu conexión e intenta de nuevo.' });
    expect(announce).toHaveBeenCalledWith('No pudimos revisar tu cuenta. Revisa tu conexión e intenta de nuevo.');
  });

  test('lista y sin aviso no anuncia nada (el foco va al título de la hoja)', async () => {
    const announce = announcements();
    await renderSheet();
    expect(announce).not.toHaveBeenCalled();
  });

  test('el error al eliminar (500, sin red) se anuncia', async () => {
    const announce = announcements();
    const message = 'No pudimos eliminar tu cuenta. El servidor tuvo un problema. Intenta de nuevo en un momento.';
    await renderSheet({ message, confirmation: 'ELIMINAR', canConfirm: true });
    expect(announce).toHaveBeenCalledWith(message);
  });
});

test('revisando: el indicador y «Revisando tu cuenta…» como región viva; solo «Cancelar»', async () => {
  const { onClose } = await renderSheet({ phase: 'loading', blockers: null });
  const checking = screen.getByTestId('delete-account-checking');
  expect(checking.props.accessibilityLiveRegion).toBe('polite');
  expect(within(checking).getByText('Revisando tu cuenta…', hidden)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Eliminar mi cuenta' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('no se pudo revisar: el aviso como alerta y «Reintentar»', async () => {
  const { onRetry } = await renderSheet({
    phase: 'loadFailed',
    blockers: null,
    message: 'No pudimos revisar tu cuenta. Revisa tu conexión e intenta de nuevo.',
  });
  expect(within(screen.getByRole('alert')).getByText('No pudimos revisar tu cuenta. Revisa tu conexión e intenta de nuevo.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

describe.each([
  ['claro', 'light', lightPalette],
  ['oscuro', 'dark', darkPalette],
] as const)('en %s', (_name, mode, p: Palette) => {
  test('«Eliminar mi cuenta» relleno de peligro; «No se puede deshacer.» en rojo; los puntos de la lista en rojo', async () => {
    await renderSheet({ confirmation: 'ELIMINAR', canConfirm: true }, { mode });
    expect(flat(deleteButton())).toMatchObject({ backgroundColor: p.danger, minHeight: 54 });
    expect(flat(screen.getByText('No se puede deshacer.'))).toMatchObject({ color: p.danger, fontFamily: 'Manrope_800ExtraBold' });
    const dots = screen.getAllByTestId('delete-account-dot', hidden);
    expect(dots).toHaveLength(4);
    expect(flat(dots[0]!).backgroundColor).toBe(p.danger);
    expect(flat(screen.getByText('Tu foto de perfil'))).toMatchObject({ color: p.body });
  });

  test('el aviso del reembolso rechazado en `dangerContainer`; la ayuda con el globo de la marca', async () => {
    await renderSheet({ rejectedRefunds: ['DIV-RECH1'] }, { mode, help: true });
    const warning = screen.getByTestId('delete-account-rejected-refunds');
    expect(flat(warning).backgroundColor).toBe(p.dangerContainer);
    expect(flat(within(warning).getByText(/^Tienes un reembolso/))).toMatchObject({ color: p.onDangerContainer });
    expect(icons('message-circle').map((i) => i.color)).toEqual([p.brand]);
  });

  test('bloqueada en `warning`', async () => {
    await renderSheet({ phase: 'blocked', blockers: traveler(['DIV-FUT01']) }, { mode });
    const blocked = screen.getByTestId('delete-account-blocked');
    expect(flat(blocked).backgroundColor).toBe(p.warning);
    expect(flat(within(blocked).getByText('Aún no puedes eliminar tu cuenta'))).toMatchObject({ color: p.onWarning });
  });

  test('no permitida en `tonal`', async () => {
    await renderSheet({ phase: 'notAllowed' }, { mode });
    const notice = screen.getByTestId('delete-account-not-allowed');
    expect(flat(notice).backgroundColor).toBe(p.tonal);
    expect(flat(within(notice).getByText('Esta cuenta no se puede eliminar desde la app.'))).toMatchObject({ color: p.onMint });
  });
});
