import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { downloadApk, openInstaller } from '../device/apk-installer';
import { fetchVersionManifest } from '../device/fetch-version-manifest';
import { installedVersionCode } from '../device/installed-version';
import { postponeVersionCode, readPostponedVersionCode } from '../device/update-storage';
import { shouldCheck, updateKind, type UpdateFailure } from '../model/update-rules';
import type { VersionManifest } from '../model/version-manifest';

/**
 * - `idle`: nada que avisar (o la persona dijo «Más tarde»).
 * - `checking`: buscando porque la persona lo pidió (la consulta automática es silenciosa).
 * - `current`: la persona buscó y ya tiene la última versión.
 * - `available`: hay una versión nueva sin instalar.
 * - `downloading`: bajando el APK ([AppUpdateViewModel.progress] en %).
 * - `installing`: el instalador de Android está abierto. No informa su avance a la app.
 * - `error`: falló el paso que dice [AppUpdateViewModel.failure]; se puede reintentar.
 */
export type UpdatePhase = 'idle' | 'checking' | 'current' | 'available' | 'downloading' | 'installing' | 'error';

export interface AppUpdateViewModel {
  readonly phase: UpdatePhase;
  /** La versión de la que se avisa; sigue ahí mientras el aviso se cierra. null si nunca hubo. */
  readonly manifest: VersionManifest | null;
  /** No se puede posponer: el instalado es menor que `minVersionCode`. */
  readonly mandatory: boolean;
  /** Porcentaje descargado, 0–100. */
  readonly progress: number;
  /** Por qué no terminó el último intento; null si no hubo o si hay uno en curso. */
  readonly failure: UpdateFailure | null;
  /**
   * El aviso (la hoja o la pantalla que bloquea) está abierto. Lo abre la consulta automática; una búsqueda
   * desde Perfil se sigue ahí mismo y solo lo abre si la versión es obligatoria.
   */
  readonly noticeOpen: boolean;
  /** Este dispositivo puede instalar un APK (solo Android). */
  readonly supported: boolean;
  /** «Buscar actualización»: consulta ahora y, si hay una versión nueva, la descarga y abre el instalador. */
  search: () => Promise<void>;
  /** «Actualizar» y «Reintentar»: descarga el APK y abre el instalador. */
  update: () => Promise<void>;
  /** «Más tarde»: oculta esa versión en el dispositivo. No hace nada si es obligatoria o está en curso. */
  postpone: () => Promise<void>;
}

type State = Pick<AppUpdateViewModel, 'phase' | 'manifest' | 'mandatory' | 'progress' | 'failure' | 'noticeOpen'>;

const initialState: State = {
  phase: 'idle',
  manifest: null,
  mandatory: false,
  progress: 0,
  failure: null,
  noticeOpen: false,
};

/**
 * Una consulta automática solo cambia lo que se ve si no hay nada a medias: una búsqueda, descarga o instalación
 * en curso, o una versión que no se pudo descargar o instalar. Una búsqueda que falló no dejó nada a medias.
 */
const isQuiet = ({ phase, failure }: State) =>
  phase === 'idle' || phase === 'current' || phase === 'available' || (phase === 'error' && failure === 'check');

/**
 * Actualización de la app (solo Android): consulta el `version.json` de la landing al abrir la app, al
 * volver a primer plano (como máximo cada 6 horas) y cuando la persona lo pide; compara con el
 * `versionCode` instalado y lleva la descarga y la instalación. Un fallo de la consulta automática es
 * silencioso; el de una búsqueda se explica hasta que otra consulta responda. Hay una sola instancia, en
 * `AppUpdateProvider`.
 */
export function useAppUpdateViewModel(): AppUpdateViewModel {
  const [state, setState] = useState<State>(initialState);
  const lastCheckAt = useRef<number | null>(null);
  const working = useRef(false);

  const check = useCallback(async (atStart: boolean) => {
    const installed = installedVersionCode();
    if (installed === null) return;
    const now = Date.now();
    if (!shouldCheck({ now, lastCheckAt: lastCheckAt.current, atStart })) return;
    const manifest = await fetchVersionManifest();
    // Sin respuesta (sin red, inválida) no cuenta como consulta: al volver a primer plano se reintenta.
    if (manifest === null) return;
    lastCheckAt.current = now;
    const kind = updateKind({ manifest, installedVersionCode: installed, postponedVersionCode: await readPostponedVersionCode() });
    setState((current) => {
      if (!isQuiet(current)) return current;
      if (kind === null) {
        // «Ya tienes la versión más reciente» sigue siendo cierto: no se borra.
        if (current.phase === 'current') return current;
        // La búsqueda que falló ya tiene respuesta. Si hay una versión nueva que dejó para «Más tarde», no está
        // al día: solo se quita el error.
        const upToDate = manifest.versionCode <= installed;
        return current.failure === 'check' && upToDate ? { ...initialState, phase: 'current' } : initialState;
      }
      return { ...initialState, phase: 'available', manifest, mandatory: kind === 'mandatory', noticeOpen: true };
    });
  }, []);

  useEffect(() => {
    void check(true);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void check(false);
    });
    return () => subscription.remove();
  }, [check]);

  const install = useCallback(async (manifest: VersionManifest) => {
    let step: UpdateFailure = 'download';
    setState((current) => ({ ...current, phase: 'downloading', progress: 0, failure: null }));
    try {
      const fileUri = await downloadApk(manifest, (progress) =>
        setState((current) => (current.phase === 'downloading' && current.progress !== progress ? { ...current, progress } : current)),
      );
      step = 'installer';
      setState((current) => ({ ...current, phase: 'installing', progress: 100 }));
      await openInstaller(fileUri);
      // El instalador se cerró y la app sigue viva: no se instaló. La versión queda para intentarlo otra vez.
      setState((current) => ({ ...current, phase: 'available', progress: 0, failure: 'not-installed' }));
    } catch {
      setState((current) => ({ ...current, phase: 'error', failure: step }));
    }
  }, []);

  const search = useCallback(async () => {
    const installed = installedVersionCode();
    if (installed === null || working.current) return;
    working.current = true;
    try {
      setState((current) => ({ ...current, phase: 'checking', failure: null }));
      const manifest = await fetchVersionManifest();
      if (manifest === null) {
        setState((current) => ({ ...current, phase: 'error', failure: 'check' }));
        return;
      }
      lastCheckAt.current = Date.now();
      // La persona la está pidiendo: cuenta también la que había dejado para más tarde.
      const kind = updateKind({ manifest, installedVersionCode: installed, postponedVersionCode: null });
      if (kind === null) {
        setState({ ...initialState, phase: 'current' });
        return;
      }
      const mandatory = kind === 'mandatory';
      setState({ ...initialState, phase: 'available', manifest, mandatory, noticeOpen: mandatory });
      await install(manifest);
    } finally {
      working.current = false;
    }
  }, [install]);

  const update = useCallback(async () => {
    const { manifest, phase } = state;
    if (manifest === null || working.current || (phase !== 'available' && phase !== 'error')) return;
    working.current = true;
    try {
      await install(manifest);
    } finally {
      working.current = false;
    }
  }, [state, install]);

  const postpone = useCallback(async () => {
    const { manifest, phase, mandatory } = state;
    if (manifest === null || mandatory || (phase !== 'available' && phase !== 'error')) return;
    setState((current) => ({ ...current, phase: 'idle', progress: 0, failure: null, noticeOpen: false }));
    await postponeVersionCode(manifest.versionCode);
  }, [state]);

  return { ...state, supported: installedVersionCode() !== null, search, update, postpone };
}
