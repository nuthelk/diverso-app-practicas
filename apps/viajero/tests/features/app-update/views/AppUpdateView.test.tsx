import { act, fireEvent, screen } from '@testing-library/react-native';

import { downloadApk, openInstaller } from '@/features/app-update/device/apk-installer';
import { fetchVersionManifest } from '@/features/app-update/device/fetch-version-manifest';
import { installedVersionCode } from '@/features/app-update/device/installed-version';
import { postponeVersionCode, readPostponedVersionCode } from '@/features/app-update/device/update-storage';
import type { VersionManifest } from '@/features/app-update/model/version-manifest';
import { AppUpdateProvider } from '@/features/app-update/view-models/AppUpdateProvider';
import { AppUpdateView } from '@/features/app-update/views/AppUpdateView';

import { controlAppState } from '../../../support/app-state';
import { createGate } from '../../../support/gate';
import { advanceTime } from '../../../support/reanimated';
import { renderWithTheme } from '../../../ui/support/render-with-theme';

jest.mock('@/features/app-update/device/apk-installer', () => ({ downloadApk: jest.fn(), openInstaller: jest.fn() }));
jest.mock('@/features/app-update/device/fetch-version-manifest', () => ({ fetchVersionManifest: jest.fn() }));
jest.mock('@/features/app-update/device/installed-version', () => ({ installedVersionCode: jest.fn() }));
jest.mock('@/features/app-update/device/update-storage', () => ({ postponeVersionCode: jest.fn(), readPostponedVersionCode: jest.fn() }));

/**
 * El aviso de versión nueva: una hoja que no bloquea (opcional) o una pantalla que sí (obligatoria),
 * con la descarga, su progreso y el error con «Reintentar». Las reglas están en
 * `useAppUpdateViewModel.test`; aquí, lo que ve y puede tocar la persona.
 */
const manifest = (over: Partial<VersionManifest> = {}): VersionManifest => ({
  version: '1.0.2',
  versionCode: 3,
  minVersionCode: 1,
  apkUrl: 'https://github.com/nuthelk/diverso-app-practicas/releases/latest/download/diverso.apk',
  notes: 'Ahora puedes comparar planes.',
  publishedAt: '2026-12-11',
  ...over,
});

let appState: ReturnType<typeof controlAppState>;

async function renderNotice() {
  await renderWithTheme(
    <AppUpdateProvider>
      <AppUpdateView />
    </AppUpdateProvider>,
  );
  // La consulta de la versión es asíncrona: se espera a que termine y a que la hoja termine de subir.
  await act(async () => {});
  await advanceTime(600);
}

const press = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await advanceTime(600);
};

beforeEach(() => {
  jest.useFakeTimers();
  appState = controlAppState();
  jest.mocked(installedVersionCode).mockReturnValue(2);
  jest.mocked(fetchVersionManifest).mockResolvedValue(manifest());
  jest.mocked(readPostponedVersionCode).mockResolvedValue(null);
  jest.mocked(postponeVersionCode).mockResolvedValue(undefined);
  jest.mocked(downloadApk).mockResolvedValue('file:///cache/diverso-3.apk');
  jest.mocked(openInstaller).mockResolvedValue(undefined);
});

afterEach(() => {
  appState.restore();
  jest.useRealTimers();
  jest.clearAllMocks();
});

describe('sin versión nueva', () => {
  test('no pinta nada', async () => {
    jest.mocked(installedVersionCode).mockReturnValue(3);
    await renderNotice();
    expect(screen.queryByText('Hay una versión nueva')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Actualizar' })).toBeNull();
  });

  test('con un manifiesto ignorado (null) tampoco', async () => {
    jest.mocked(fetchVersionManifest).mockResolvedValue(null);
    await renderNotice();
    expect(screen.queryByText('Hay una versión nueva')).toBeNull();
  });
});

describe('versión opcional', () => {
  test('hoja con el título, la versión, las notas y «Actualizar» / «Más tarde»', async () => {
    await renderNotice();
    expect(screen.getByTestId('app-update-sheet').props.role).toBe('dialog');
    expect(screen.getByRole('header', { name: 'Hay una versión nueva' })).toBeOnTheScreen();
    expect(screen.getByText('Versión 1.0.2')).toBeOnTheScreen();
    expect(screen.getByText('Ahora puedes comparar planes.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Actualizar' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Más tarde' })).toBeOnTheScreen();
    expect(screen.queryByTestId('app-update-blocking')).toBeNull();
  });

  test('«Más tarde» cierra la hoja y guarda esa versión en el dispositivo', async () => {
    await renderNotice();
    await press('Más tarde');
    expect(postponeVersionCode).toHaveBeenCalledWith(3);
    expect(screen.queryByText('Hay una versión nueva')).toBeNull();
  });

  test('el velo también pospone (equivale a «Más tarde»)', async () => {
    await renderNotice();
    await fireEvent.press(screen.getByTestId('app-update-sheet-scrim', { includeHiddenElements: true }));
    await advanceTime(600);
    expect(postponeVersionCode).toHaveBeenCalledWith(3);
  });

  test('«Actualizar» descarga y muestra el progreso en porcentaje, sin los botones', async () => {
    const gate = createGate<string>();
    let report: (percent: number) => void = () => {};
    jest.mocked(downloadApk).mockImplementation((_manifest, onProgress) => {
      report = onProgress;
      return gate.promise;
    });
    await renderNotice();
    await press('Actualizar');

    expect(screen.getByText('Hay una versión nueva')).toBeOnTheScreen();
    expect(screen.getByText('Descargando… 0%')).toBeOnTheScreen();

    await act(async () => report(42));
    expect(screen.getByText('Descargando… 42%')).toBeOnTheScreen();
    const bar = screen.getByRole('progressbar');
    expect(bar.props.accessibilityValue).toMatchObject({ min: 0, max: 100, now: 42 });
    expect(screen.queryByRole('button', { name: 'Actualizar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Más tarde' })).toBeNull();
  });

  test('al terminar la descarga dice que abre el instalador', async () => {
    jest.mocked(openInstaller).mockReturnValue(createGate().promise);
    await renderNotice();
    await press('Actualizar');
    expect(screen.getByText('Abriendo el instalador…')).toBeOnTheScreen();
    expect(openInstaller).toHaveBeenCalledWith('file:///cache/diverso-3.apk');
  });

  test('si el instalador se cierra sin instalar, vuelve «Actualizar»', async () => {
    await renderNotice();
    await press('Actualizar');
    expect(screen.getByRole('button', { name: 'Actualizar' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Más tarde' })).toBeOnTheScreen();
  });

  test('si falla la descarga: «No se pudo descargar la actualización.», «Reintentar» y «Más tarde»', async () => {
    jest.mocked(downloadApk).mockRejectedValueOnce(new Error('UnableToDownload'));
    await renderNotice();
    await press('Actualizar');

    expect(screen.getByText('No se pudo descargar la actualización.')).toBeOnTheScreen();
    expect(screen.getByText('Hay una versión nueva')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Más tarde' })).toBeOnTheScreen();

    await press('Reintentar');
    expect(downloadApk).toHaveBeenCalledTimes(2);
    expect(openInstaller).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('No se pudo descargar la actualización.')).toBeNull();
  });
});

describe('versión obligatoria', () => {
  beforeEach(() => {
    jest.mocked(fetchVersionManifest).mockResolvedValue(manifest({ minVersionCode: 3 }));
  });

  test('pantalla que bloquea con solo «Actualizar», sin «Más tarde»', async () => {
    await renderNotice();
    expect(screen.getByTestId('app-update-blocking')).toBeOnTheScreen();
    expect(screen.queryByTestId('app-update-sheet')).toBeNull();
    expect(screen.getByRole('header', { name: 'Hay una versión nueva' })).toBeOnTheScreen();
    expect(screen.getByText('Versión 1.0.2')).toBeOnTheScreen();
    expect(screen.getByText('Ahora puedes comparar planes.')).toBeOnTheScreen();
    expect(screen.getByText('Para seguir usando Diverso necesitas instalar esta versión.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Actualizar' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Más tarde' })).toBeNull();
  });

  test('el atrás de Android no la cierra', async () => {
    await renderNotice();
    const modal = screen.getByTestId('app-update-blocking');
    await act(async () => {
      modal.props.onRequestClose?.();
    });
    expect(postponeVersionCode).not.toHaveBeenCalled();
    expect(screen.getByTestId('app-update-blocking')).toBeOnTheScreen();
  });

  test('con la descarga muestra el progreso y, si falla, «Reintentar» sin «Más tarde»', async () => {
    const gate = createGate<string>();
    jest.mocked(downloadApk).mockReturnValue(gate.promise);
    await renderNotice();
    await press('Actualizar');
    expect(screen.getByText('Descargando… 0%')).toBeOnTheScreen();

    await act(async () => gate.reject(new Error('UnableToDownload')));
    expect(screen.getByText('No se pudo descargar la actualización.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Más tarde' })).toBeNull();
  });
});
