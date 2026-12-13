import { act, renderHook } from '@testing-library/react-native';

import { downloadApk, openInstaller } from '@/features/app-update/device/apk-installer';
import { fetchVersionManifest } from '@/features/app-update/device/fetch-version-manifest';
import { installedVersionCode } from '@/features/app-update/device/installed-version';
import { postponeVersionCode, readPostponedVersionCode } from '@/features/app-update/device/update-storage';
import { CHECK_INTERVAL_MS } from '@/features/app-update/model/update-rules';
import type { VersionManifest } from '@/features/app-update/model/version-manifest';
import { useAppUpdateViewModel } from '@/features/app-update/view-models/useAppUpdateViewModel';

import { controlAppState } from '../../../support/app-state';
import { createGate } from '../../../support/gate';

jest.mock('@/features/app-update/device/apk-installer', () => ({ downloadApk: jest.fn(), openInstaller: jest.fn() }));
jest.mock('@/features/app-update/device/fetch-version-manifest', () => ({ fetchVersionManifest: jest.fn() }));
jest.mock('@/features/app-update/device/installed-version', () => ({ installedVersionCode: jest.fn() }));
jest.mock('@/features/app-update/device/update-storage', () => ({ postponeVersionCode: jest.fn(), readPostponedVersionCode: jest.fn() }));

/**
 * Estados del aviso de versión: `idle` → `available` → `downloading` (con progreso) → `installing` /
 * `error` (→ reintentar). Los dispositivos (red, módulos nativos, almacenamiento) son dobles.
 */
const manifest = (over: Partial<VersionManifest> = {}): VersionManifest => ({
  version: '1.0.2',
  versionCode: 3,
  minVersionCode: 1,
  apkUrl: 'https://github.com/nuthelk/diverso-app-practicas/releases/latest/download/diverso.apk',
  notes: 'Notas',
  publishedAt: '2026-12-11',
  ...over,
});

let appState: ReturnType<typeof controlAppState>;
let now: number;

beforeEach(() => {
  appState = controlAppState();
  now = 1_000_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  jest.mocked(installedVersionCode).mockReturnValue(2);
  jest.mocked(fetchVersionManifest).mockResolvedValue(manifest());
  jest.mocked(readPostponedVersionCode).mockResolvedValue(null);
  jest.mocked(postponeVersionCode).mockResolvedValue(undefined);
  jest.mocked(downloadApk).mockResolvedValue('file:///cache/diverso-3.apk');
  jest.mocked(openInstaller).mockResolvedValue(undefined);
});

afterEach(() => {
  appState.restore();
  jest.restoreAllMocks();
  jest.resetAllMocks();
});

async function mount() {
  const hook = await renderHook(() => useAppUpdateViewModel());
  await act(async () => {});
  return hook;
}

describe('al abrir la app', () => {
  test('con una versión nueva opcional queda `available`, con el manifiesto a la vista', async () => {
    const { result } = await mount();
    expect(result.current.phase).toBe('available');
    expect(result.current.mandatory).toBe(false);
    expect(result.current.manifest).toEqual(manifest());
    expect(result.current.progress).toBe(0);
  });

  test('si el instalado es menor que minVersionCode la actualización es obligatoria', async () => {
    jest.mocked(fetchVersionManifest).mockResolvedValue(manifest({ minVersionCode: 3 }));
    const { result } = await mount();
    expect(result.current.phase).toBe('available');
    expect(result.current.mandatory).toBe(true);
  });

  test('con la misma versión instalada no avisa', async () => {
    jest.mocked(installedVersionCode).mockReturnValue(3);
    const { result } = await mount();
    expect(result.current.phase).toBe('idle');
    expect(result.current.manifest).toBeNull();
  });

  test('fuera de Android (sin versionCode) no consulta nada', async () => {
    jest.mocked(installedVersionCode).mockReturnValue(null);
    const { result } = await mount();
    expect(fetchVersionManifest).not.toHaveBeenCalled();
    expect(result.current.phase).toBe('idle');
  });

  test('sin red o con un manifiesto inválido (null) no avisa ni falla', async () => {
    jest.mocked(fetchVersionManifest).mockResolvedValue(null);
    const { result } = await mount();
    expect(result.current.phase).toBe('idle');
  });

  test('la versión pospuesta no se avisa, pero una obligatoria sí aunque se haya pospuesto', async () => {
    jest.mocked(readPostponedVersionCode).mockResolvedValue(3);
    const optional = await mount();
    expect(optional.result.current.phase).toBe('idle');

    jest.mocked(fetchVersionManifest).mockResolvedValue(manifest({ minVersionCode: 3 }));
    const mandatory = await mount();
    expect(mandatory.result.current.phase).toBe('available');
    expect(mandatory.result.current.mandatory).toBe(true);
  });

  test('una versión más nueva que la pospuesta sí se avisa', async () => {
    jest.mocked(readPostponedVersionCode).mockResolvedValue(3);
    jest.mocked(fetchVersionManifest).mockResolvedValue(manifest({ versionCode: 4, version: '1.0.3' }));
    const { result } = await mount();
    expect(result.current.phase).toBe('available');
  });
});

describe('al volver a primer plano', () => {
  test('no consulta antes de 6 horas, y sí a las 6 horas', async () => {
    await mount();
    expect(fetchVersionManifest).toHaveBeenCalledTimes(1);

    now += CHECK_INTERVAL_MS - 1;
    await appState.goToBackgroundAndBack();
    expect(fetchVersionManifest).toHaveBeenCalledTimes(1);

    now += 1;
    await appState.goToBackgroundAndBack();
    expect(fetchVersionManifest).toHaveBeenCalledTimes(2);
  });

  test('solo al pasar a `active` (no al ir a segundo plano)', async () => {
    await mount();
    now += CHECK_INTERVAL_MS;
    await appState.emit('background');
    expect(fetchVersionManifest).toHaveBeenCalledTimes(1);
    await appState.emit('active');
    expect(fetchVersionManifest).toHaveBeenCalledTimes(2);
  });

  test('una consulta sin respuesta no cuenta para el intervalo: al volver se reintenta', async () => {
    jest.mocked(fetchVersionManifest).mockResolvedValueOnce(null);
    const { result } = await mount();
    expect(result.current.phase).toBe('idle');

    await appState.goToBackgroundAndBack();
    expect(fetchVersionManifest).toHaveBeenCalledTimes(2);
    expect(result.current.phase).toBe('available');
  });

  test('al abrir la app (montar de nuevo) siempre consulta aunque haya pasado poco', async () => {
    await mount();
    await mount();
    expect(fetchVersionManifest).toHaveBeenCalledTimes(2);
  });

  test('deja de escuchar el ciclo de vida al desmontar', async () => {
    const { unmount } = await mount();
    expect(appState.listenerCount).toBe(1);
    await unmount();
    expect(appState.listenerCount).toBe(0);
  });

  test('mientras descarga, una consulta nueva no pisa el estado', async () => {
    const gate = createGate<string>();
    jest.mocked(downloadApk).mockReturnValue(gate.promise);
    const { result } = await mount();
    await act(async () => {
      void result.current.update();
    });
    expect(result.current.phase).toBe('downloading');

    now += CHECK_INTERVAL_MS;
    jest.mocked(installedVersionCode).mockReturnValue(3);
    await appState.goToBackgroundAndBack();
    expect(result.current.phase).toBe('downloading');
    expect(result.current.manifest).toEqual(manifest());
  });
});

describe('actualizar', () => {
  test('descarga con progreso y luego abre el instalador', async () => {
    const gate = createGate<string>();
    let report: (percent: number) => void = () => {};
    jest.mocked(downloadApk).mockImplementation((_manifest, onProgress) => {
      report = onProgress;
      return gate.promise;
    });
    const installer = createGate();
    jest.mocked(openInstaller).mockReturnValue(installer.promise);

    const { result } = await mount();
    await act(async () => {
      void result.current.update();
    });
    expect(downloadApk).toHaveBeenCalledWith(manifest(), expect.any(Function));
    expect(result.current.phase).toBe('downloading');
    expect(result.current.progress).toBe(0);

    await act(async () => report(42));
    expect(result.current.phase).toBe('downloading');
    expect(result.current.progress).toBe(42);

    await act(async () => gate.resolve('file:///cache/diverso-3.apk'));
    expect(result.current.phase).toBe('installing');
    expect(openInstaller).toHaveBeenCalledWith('file:///cache/diverso-3.apk');

    // El instalador se cerró sin instalar (la persona canceló): el aviso sigue para intentarlo de nuevo.
    await act(async () => installer.resolve());
    expect(result.current.phase).toBe('available');
    expect(result.current.manifest).toEqual(manifest());
  });

  test('si la descarga falla queda `error` sin perder el aviso, y reintentar descarga de nuevo', async () => {
    jest.mocked(downloadApk).mockRejectedValueOnce(new Error('UnableToDownload'));
    const { result } = await mount();
    await act(async () => {
      await result.current.update();
    });
    expect(result.current.phase).toBe('error');
    expect(result.current.manifest).toEqual(manifest());
    expect(openInstaller).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.update();
    });
    expect(downloadApk).toHaveBeenCalledTimes(2);
    expect(openInstaller).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toBe('available');
  });

  test('si no se puede abrir el instalador queda `error` y se puede reintentar', async () => {
    jest.mocked(openInstaller).mockRejectedValueOnce(new Error('ActivityNotFound'));
    const { result } = await mount();
    await act(async () => {
      await result.current.update();
    });
    expect(result.current.phase).toBe('error');
  });

  test('una actualización obligatoria sigue siendo obligatoria tras un error', async () => {
    jest.mocked(fetchVersionManifest).mockResolvedValue(manifest({ minVersionCode: 3 }));
    jest.mocked(downloadApk).mockRejectedValueOnce(new Error('x'));
    const { result } = await mount();
    await act(async () => {
      await result.current.update();
    });
    expect(result.current.phase).toBe('error');
    expect(result.current.mandatory).toBe(true);
  });

  test('dos toques seguidos no inician dos descargas', async () => {
    const gate = createGate<string>();
    jest.mocked(downloadApk).mockReturnValue(gate.promise);
    const { result } = await mount();
    await act(async () => {
      void result.current.update();
      void result.current.update();
    });
    expect(downloadApk).toHaveBeenCalledTimes(1);
  });

  test('sin aviso no hace nada', async () => {
    jest.mocked(installedVersionCode).mockReturnValue(3);
    const { result } = await mount();
    await act(async () => {
      await result.current.update();
    });
    expect(downloadApk).not.toHaveBeenCalled();
  });
});

describe('«Más tarde»', () => {
  test('oculta el aviso y guarda el versionCode en el dispositivo', async () => {
    const { result } = await mount();
    await act(async () => {
      await result.current.postpone();
    });
    expect(postponeVersionCode).toHaveBeenCalledWith(3);
    expect(result.current.phase).toBe('idle');
  });

  test('también desde el error de una opcional', async () => {
    jest.mocked(downloadApk).mockRejectedValueOnce(new Error('x'));
    const { result } = await mount();
    await act(async () => {
      await result.current.update();
    });
    await act(async () => {
      await result.current.postpone();
    });
    expect(postponeVersionCode).toHaveBeenCalledWith(3);
    expect(result.current.phase).toBe('idle');
  });

  test('una actualización obligatoria no se puede posponer', async () => {
    jest.mocked(fetchVersionManifest).mockResolvedValue(manifest({ minVersionCode: 3 }));
    const { result } = await mount();
    await act(async () => {
      await result.current.postpone();
    });
    expect(postponeVersionCode).not.toHaveBeenCalled();
    expect(result.current.phase).toBe('available');
  });

  test('mientras descarga no se puede posponer', async () => {
    jest.mocked(downloadApk).mockReturnValue(createGate<string>().promise);
    const { result } = await mount();
    await act(async () => {
      void result.current.update();
    });
    await act(async () => {
      await result.current.postpone();
    });
    expect(postponeVersionCode).not.toHaveBeenCalled();
    expect(result.current.phase).toBe('downloading');
  });
});

describe('«Buscar actualización» (desde Perfil)', () => {
  /** Arranca al día (la consulta al abrir no encuentra nada) y deja [next] para la búsqueda. */
  async function mountUpToDate(next: VersionManifest | null = manifest()) {
    jest.mocked(fetchVersionManifest).mockResolvedValueOnce(manifest({ versionCode: 2, version: '1.0.1' }));
    const hook = await mount();
    expect(hook.result.current.phase).toBe('idle');
    jest.mocked(fetchVersionManifest).mockResolvedValue(next);
    return hook;
  }
  const search = (hook: Awaited<ReturnType<typeof mount>>) =>
    act(async () => {
      await hook.result.current.search();
    });

  test('si hay una versión nueva la descarga y abre el instalador, sin abrir el aviso', async () => {
    const hook = await mountUpToDate();
    const check = createGate<VersionManifest | null>();
    const download = createGate<string>();
    const installer = createGate();
    jest.mocked(fetchVersionManifest).mockReturnValue(check.promise);
    jest.mocked(downloadApk).mockReturnValue(download.promise);
    jest.mocked(openInstaller).mockReturnValue(installer.promise);

    await act(async () => {
      void hook.result.current.search();
    });
    expect(hook.result.current.phase).toBe('checking');

    await act(async () => check.resolve(manifest()));
    expect(hook.result.current).toMatchObject({ phase: 'downloading', manifest: manifest(), noticeOpen: false });
    expect(downloadApk).toHaveBeenCalledWith(manifest(), expect.any(Function));

    await act(async () => download.resolve('file:///cache/diverso_1.0.2.apk'));
    expect(hook.result.current).toMatchObject({ phase: 'installing', noticeOpen: false });

    await act(async () => installer.resolve());
    expect(hook.result.current).toMatchObject({ phase: 'available', failure: 'not-installed', noticeOpen: false });
  });

  test('encuentra también la versión que se pospuso con «Más tarde»: la persona la está pidiendo', async () => {
    jest.mocked(readPostponedVersionCode).mockResolvedValue(3);
    const hook = await mountUpToDate();
    await search(hook);
    expect(downloadApk).toHaveBeenCalledTimes(1);
  });

  test('con la última versión instalada queda `current`, y volver a la app no lo borra', async () => {
    const hook = await mountUpToDate(manifest({ versionCode: 2 }));
    await search(hook);
    expect(hook.result.current).toMatchObject({ phase: 'current', failure: null });
    expect(downloadApk).not.toHaveBeenCalled();

    now += CHECK_INTERVAL_MS;
    await appState.goToBackgroundAndBack();
    expect(hook.result.current.phase).toBe('current');
  });

  test('sin respuesta queda `error` de la búsqueda y se puede buscar otra vez', async () => {
    const hook = await mountUpToDate(null);
    await search(hook);
    expect(hook.result.current).toMatchObject({ phase: 'error', failure: 'check', noticeOpen: false });

    jest.mocked(fetchVersionManifest).mockResolvedValue(manifest());
    await search(hook);
    expect(downloadApk).toHaveBeenCalledTimes(1);
  });

  describe('una búsqueda que falló no calla la consulta automática al volver a la app', () => {
    /** Busca sin conexión y vuelve a la app cuando ya toca consultar, con [next] como respuesta. */
    async function searchOfflineAndReturn(next: VersionManifest | null) {
      const hook = await mountUpToDate(null);
      await search(hook);
      expect(hook.result.current).toMatchObject({ phase: 'error', failure: 'check' });
      jest.mocked(fetchVersionManifest).mockResolvedValue(next);
      now += CHECK_INTERVAL_MS;
      await appState.goToBackgroundAndBack();
      return hook;
    }

    test.each([
      ['opcional', manifest(), false],
      ['obligatoria', manifest({ minVersionCode: 3 }), true],
    ])('si hay una versión nueva %s, abre el aviso y quita el error', async (_kind, next, mandatory) => {
      const hook = await searchOfflineAndReturn(next);
      expect(hook.result.current).toMatchObject({ phase: 'available', manifest: next, mandatory, failure: null, noticeOpen: true });
      expect(downloadApk).not.toHaveBeenCalled();
    });

    test('si ya tiene la última versión, responde lo que la persona había preguntado', async () => {
      const hook = await searchOfflineAndReturn(manifest({ versionCode: 2 }));
      expect(hook.result.current).toMatchObject({ phase: 'current', failure: null, noticeOpen: false });
    });

    test('si la nueva es la que dejó para «Más tarde», quita el error sin avisar ni decir que está al día', async () => {
      jest.mocked(readPostponedVersionCode).mockResolvedValue(3);
      const hook = await searchOfflineAndReturn(manifest());
      expect(hook.result.current).toMatchObject({ phase: 'idle', failure: null, noticeOpen: false });
    });

    test('si sigue sin respuesta, el error se queda', async () => {
      const hook = await searchOfflineAndReturn(null);
      expect(hook.result.current).toMatchObject({ phase: 'error', failure: 'check', noticeOpen: false });
    });
  });

  test.each([
    ['download', () => jest.mocked(downloadApk).mockRejectedValueOnce(new Error('UnableToDownload'))],
    ['installer', () => jest.mocked(openInstaller).mockRejectedValueOnce(new Error('ActivityNotFound'))],
  ] as const)('el error de `%s` no lo tapa la consulta automática: hay una versión a medio instalar', async (failure, breakStep) => {
    const hook = await mountUpToDate();
    breakStep();
    await search(hook);
    expect(hook.result.current).toMatchObject({ phase: 'error', failure });

    now += CHECK_INTERVAL_MS;
    await appState.goToBackgroundAndBack();
    expect(hook.result.current).toMatchObject({ phase: 'error', failure, manifest: manifest(), noticeOpen: false });
  });

  test('distingue la descarga que falla del instalador que no abre; reintentar descarga sin volver a buscar', async () => {
    const hook = await mountUpToDate();
    jest.mocked(downloadApk).mockRejectedValueOnce(new Error('UnableToDownload'));
    await search(hook);
    expect(hook.result.current).toMatchObject({ phase: 'error', failure: 'download', noticeOpen: false });

    const checks = jest.mocked(fetchVersionManifest).mock.calls.length;
    jest.mocked(openInstaller).mockRejectedValueOnce(new Error('ActivityNotFound'));
    await act(async () => {
      await hook.result.current.update();
    });
    expect(hook.result.current).toMatchObject({ phase: 'error', failure: 'installer', noticeOpen: false });
    expect(fetchVersionManifest).toHaveBeenCalledTimes(checks);
  });

  test('dos toques seguidos hacen una sola búsqueda', async () => {
    const hook = await mountUpToDate();
    jest.mocked(fetchVersionManifest).mockClear();
    await act(async () => {
      void hook.result.current.search();
      void hook.result.current.search();
    });
    expect(fetchVersionManifest).toHaveBeenCalledTimes(1);
    expect(downloadApk).toHaveBeenCalledTimes(1);
  });

  test('cuenta para el intervalo de 6 horas: al volver del instalador no aparece el aviso encima', async () => {
    jest.mocked(fetchVersionManifest).mockResolvedValueOnce(null);
    const hook = await mount();
    await search(hook);
    expect(fetchVersionManifest).toHaveBeenCalledTimes(2);

    await appState.goToBackgroundAndBack();
    expect(fetchVersionManifest).toHaveBeenCalledTimes(2);
    expect(hook.result.current).toMatchObject({ phase: 'available', noticeOpen: false });
  });

  test('la consulta al abrir la app que responde tarde no pisa la búsqueda', async () => {
    const late = createGate<VersionManifest | null>();
    jest.mocked(fetchVersionManifest).mockReturnValueOnce(late.promise);
    const hook = await mount();
    jest.mocked(downloadApk).mockReturnValue(createGate<string>().promise);
    await act(async () => {
      void hook.result.current.search();
    });
    expect(hook.result.current.phase).toBe('downloading');

    await act(async () => late.resolve(manifest()));
    expect(hook.result.current).toMatchObject({ phase: 'downloading', noticeOpen: false });
  });

  test('si la versión resulta obligatoria, la pantalla que bloquea toma el control', async () => {
    const hook = await mountUpToDate(manifest({ minVersionCode: 3 }));
    await search(hook);
    expect(hook.result.current).toMatchObject({ mandatory: true, noticeOpen: true });
  });

  test('fuera de Android no se puede: no consulta nada', async () => {
    jest.mocked(installedVersionCode).mockReturnValue(null);
    const hook = await mount();
    expect(hook.result.current.supported).toBe(false);
    await search(hook);
    expect(fetchVersionManifest).not.toHaveBeenCalled();
    expect(hook.result.current.phase).toBe('idle');
  });
});

test('el aviso se abre solo con la consulta automática y se cierra con «Más tarde»', async () => {
  const { result } = await mount();
  expect(result.current).toMatchObject({ supported: true, phase: 'available', noticeOpen: true });
  await act(async () => {
    await result.current.postpone();
  });
  expect(result.current.noticeOpen).toBe(false);
});
