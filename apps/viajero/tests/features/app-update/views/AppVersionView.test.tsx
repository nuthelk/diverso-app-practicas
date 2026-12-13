import { act, fireEvent, screen } from '@testing-library/react-native';

import { downloadApk, openInstaller } from '@/features/app-update/device/apk-installer';
import { fetchVersionManifest } from '@/features/app-update/device/fetch-version-manifest';
import { installedVersionCode, installedVersionName } from '@/features/app-update/device/installed-version';
import { postponeVersionCode, readPostponedVersionCode } from '@/features/app-update/device/update-storage';
import { CHECK_INTERVAL_MS } from '@/features/app-update/model/update-rules';
import type { VersionManifest } from '@/features/app-update/model/version-manifest';
import { AppUpdateProvider } from '@/features/app-update/view-models/AppUpdateProvider';
import { AppUpdateView } from '@/features/app-update/views/AppUpdateView';
import { AppVersionView } from '@/features/app-update/views/AppVersionView';

import { controlAppState } from '../../../support/app-state';
import { createGate } from '../../../support/gate';
import { advanceTime } from '../../../support/reanimated';
import { renderWithTheme } from '../../../ui/support/render-with-theme';

jest.mock('@/features/app-update/device/apk-installer', () => ({ downloadApk: jest.fn(), openInstaller: jest.fn() }));
jest.mock('@/features/app-update/device/fetch-version-manifest', () => ({ fetchVersionManifest: jest.fn() }));
jest.mock('@/features/app-update/device/installed-version', () => ({ installedVersionCode: jest.fn(), installedVersionName: jest.fn() }));
jest.mock('@/features/app-update/device/update-storage', () => ({ postponeVersionCode: jest.fn(), readPostponedVersionCode: jest.fn() }));

/**
 * «Versión de la app» del Perfil: la versión instalada y «Buscar actualización». Se monta junto al
 * aviso (`AppUpdateView`), como en la app: los dos leen el mismo estado y no se estorban.
 */
const APK = 'file:///cache/diverso_1.0.5.apk';
const manifest = (over: Partial<VersionManifest> = {}): VersionManifest => ({
  version: '1.0.5',
  versionCode: 6,
  minVersionCode: 1,
  apkUrl: 'https://github.com/nuthelk/diverso-app-practicas/releases/download/v1.0.5/diverso.apk',
  notes: 'Reserva y paga en un solo paso.',
  publishedAt: '2026-12-13',
  ...over,
});

const SEARCH = 'Buscar actualización';
const RETRY = 'Reintentar';
const button = (name: string) => screen.queryByRole('button', { name });

let appState: ReturnType<typeof controlAppState>;

/** Arranca sin versión nueva (la consulta al abrir la app no avisa de nada) y deja lista [next] para la búsqueda. */
async function renderSection(next: VersionManifest | null = manifest(), onGrow?: () => void) {
  jest.mocked(fetchVersionManifest).mockResolvedValueOnce(manifest({ version: '1.0.4', versionCode: 5 }));
  await renderWithTheme(
    <AppUpdateProvider>
      <AppVersionView onGrow={onGrow} />
      <AppUpdateView />
    </AppUpdateProvider>,
  );
  await act(async () => {});
  jest.mocked(fetchVersionManifest).mockClear();
  jest.mocked(fetchVersionManifest).mockResolvedValue(next);
}

const press = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await advanceTime(600);
};

beforeEach(() => {
  jest.useFakeTimers();
  appState = controlAppState();
  jest.mocked(installedVersionCode).mockReturnValue(5);
  jest.mocked(installedVersionName).mockReturnValue('1.0.4');
  jest.mocked(readPostponedVersionCode).mockResolvedValue(null);
  jest.mocked(postponeVersionCode).mockResolvedValue(undefined);
  jest.mocked(downloadApk).mockResolvedValue(APK);
  jest.mocked(openInstaller).mockResolvedValue(undefined);
});

afterEach(() => {
  appState.restore();
  jest.useRealTimers();
  jest.clearAllMocks();
  // `clearAllMocks` no vacía los `…Once`: fuera de Android nadie consume el de la consulta al abrir.
  jest.mocked(fetchVersionManifest).mockReset();
});

test('dice la versión instalada y ofrece buscar una actualización', async () => {
  await renderSection();
  expect(screen.getByLabelText('Versión instalada: 1.0.4')).toBeOnTheScreen();
  expect(button(SEARCH)).toBeEnabled();
  expect(screen.queryByRole('progressbar')).toBeNull();
});

test('fuera de Android: la versión y por qué no se actualiza desde aquí, sin botón', async () => {
  jest.mocked(installedVersionCode).mockReturnValue(null);
  await renderSection();
  expect(screen.getByLabelText('Versión instalada: 1.0.4')).toBeOnTheScreen();
  expect(screen.getByText('La app solo se actualiza desde aquí en Android.')).toBeOnTheScreen();
  expect(button(SEARCH)).toBeNull();
});

test('mientras busca, el botón queda ocupado', async () => {
  await renderSection();
  const gate = createGate<VersionManifest | null>();
  jest.mocked(fetchVersionManifest).mockReturnValue(gate.promise);
  await press(SEARCH);
  expect(button(SEARCH)).toBeDisabled();
  expect(button(SEARCH)).toBeBusy();

  await act(async () => gate.resolve(null));
  expect(button(SEARCH)).toBeNull();
});

test('si no hay nada nuevo, lo dice y se puede buscar otra vez', async () => {
  await renderSection(manifest({ version: '1.0.4', versionCode: 5 }));
  await press(SEARCH);
  expect(screen.getByText('Ya tienes la versión más reciente.')).toBeOnTheScreen();
  expect(button(SEARCH)).toBeEnabled();
  expect(downloadApk).not.toHaveBeenCalled();
});

test('con una versión nueva la descarga ahí mismo, con la barra y sin abrir el aviso encima', async () => {
  await renderSection();
  const gate = createGate<string>();
  let report: (percent: number) => void = () => {};
  jest.mocked(downloadApk).mockImplementation((_manifest, onProgress) => {
    report = onProgress;
    return gate.promise;
  });
  const installer = createGate();
  jest.mocked(openInstaller).mockReturnValue(installer.promise);
  await press(SEARCH);

  expect(screen.getByText('Versión 1.0.5')).toBeOnTheScreen();
  expect(screen.getByText('Reserva y paga en un solo paso.')).toBeOnTheScreen();
  expect(screen.getByRole('progressbar', { name: 'Descargando… 0%' })).toBeOnTheScreen();
  expect(button(SEARCH)).toBeNull();
  expect(screen.queryByText('Hay una versión nueva')).toBeNull();

  await act(async () => report(42));
  expect(screen.getByRole('progressbar').props.accessibilityValue).toMatchObject({ now: 42 });
  expect(screen.getByText('Descargando… 42%')).toBeOnTheScreen();

  await act(async () => gate.resolve(APK));
  expect(openInstaller).toHaveBeenCalledWith(APK);
  const installing = screen.getByRole('progressbar', { name: 'Instalando…' });
  // La instalación la hace Android: sin un porcentaje inventado.
  expect(installing.props.accessibilityValue?.now).toBeUndefined();
  expect(screen.queryByText(/%/)).toBeNull();
  expect(screen.getByText('Confirma en la ventana de Android. Diverso se cierra para actualizarse.')).toBeOnTheScreen();

  await act(async () => installer.resolve());
});

test('si la persona no instala o Android no dio permiso, lo explica y deja reintentar sin volver a buscar', async () => {
  await renderSection();
  await press(SEARCH);
  expect(
    screen.getByText(
      'La actualización no se instaló. Si Android te pidió permiso, permite que Diverso instale apps y vuelve a intentarlo.',
    ),
  ).toBeOnTheScreen();
  expect(screen.queryByText('Hay una versión nueva')).toBeNull();

  await press(RETRY);
  expect(openInstaller).toHaveBeenCalledTimes(2);
  expect(fetchVersionManifest).toHaveBeenCalledTimes(1);
});

test('sin internet al buscar: lo explica, y reintentar vuelve a buscar', async () => {
  await renderSection(null);
  await press(SEARCH);
  expect(screen.getByText('No pudimos buscar la actualización. Revisa tu conexión a internet e intenta de nuevo.')).toBeOnTheScreen();
  expect(button(SEARCH)).toBeNull();

  jest.mocked(fetchVersionManifest).mockResolvedValue(manifest({ version: '1.0.4', versionCode: 5 }));
  await press(RETRY);
  expect(screen.getByText('Ya tienes la versión más reciente.')).toBeOnTheScreen();
});

describe('sin internet al buscar, y al volver a la app ya hay conexión', () => {
  const SEARCH_FAILED = 'No pudimos buscar la actualización. Revisa tu conexión a internet e intenta de nuevo.';
  async function searchOfflineAndReturn(next: VersionManifest) {
    await renderSection(null);
    await press(SEARCH);
    expect(screen.getByText(SEARCH_FAILED)).toBeOnTheScreen();
    jest.mocked(fetchVersionManifest).mockResolvedValue(next);
    jest.setSystemTime(Date.now() + CHECK_INTERVAL_MS);
    await appState.goToBackgroundAndBack();
    await advanceTime(600);
  }

  test('con una versión nueva sale el aviso, y la tarjeta ya no dice que falló', async () => {
    await searchOfflineAndReturn(manifest());
    expect(screen.getByText('Hay una versión nueva')).toBeOnTheScreen();
    expect(screen.queryByText(SEARCH_FAILED, { includeHiddenElements: true })).toBeNull();
  });

  test('sin versión nueva, la tarjeta lo dice y deja buscar otra vez', async () => {
    await searchOfflineAndReturn(manifest({ version: '1.0.4', versionCode: 5 }));
    expect(screen.getByText('Ya tienes la versión más reciente.')).toBeOnTheScreen();
    expect(screen.queryByText(SEARCH_FAILED)).toBeNull();
    expect(button(SEARCH)).toBeEnabled();
    expect(screen.queryByText('Hay una versión nueva')).toBeNull();
  });
});

test('si la descarga se corta: lo explica, y reintentar descarga de nuevo', async () => {
  await renderSection();
  jest.mocked(downloadApk).mockRejectedValueOnce(new Error('UnableToDownload'));
  await press(SEARCH);
  expect(
    screen.getByText('No pudimos descargar la actualización. Revisa tu conexión y el espacio libre del celular, e intenta de nuevo.'),
  ).toBeOnTheScreen();
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(screen.queryByText('Hay una versión nueva')).toBeNull();

  await press(RETRY);
  expect(downloadApk).toHaveBeenCalledTimes(2);
  expect(openInstaller).toHaveBeenCalledTimes(1);
});

test('si Android no puede abrir el instalador, lo dice', async () => {
  await renderSection();
  jest.mocked(openInstaller).mockRejectedValueOnce(new Error('ActivityNotFound'));
  await press(SEARCH);
  expect(screen.getByText('No pudimos abrir el instalador de Android. Intenta de nuevo.')).toBeOnTheScreen();
  expect(button(RETRY)).toBeEnabled();
});

test('avisa cuando crece por una búsqueda, para que el Perfil la traiga a la vista; no por otros cambios de alto', async () => {
  const onGrow = jest.fn();
  await renderSection(manifest(), onGrow);
  const layout = (height: number) =>
    fireEvent(screen.getByTestId('app-version-layout'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 320, height } } });

  await layout(150);
  // Girar el teléfono la hace más alta sin que nadie haya buscado nada.
  await layout(170);
  expect(onGrow).not.toHaveBeenCalled();

  jest.mocked(downloadApk).mockReturnValue(createGate<string>().promise);
  await press(SEARCH);
  await layout(240);
  expect(onGrow).toHaveBeenCalledTimes(1);
  await layout(200);
  expect(onGrow).toHaveBeenCalledTimes(1);
});
