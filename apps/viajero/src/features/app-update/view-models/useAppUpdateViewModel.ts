import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { downloadApk, openInstaller } from '../device/apk-installer';
import { fetchVersionManifest } from '../device/fetch-version-manifest';
import { installedVersionCode } from '../device/installed-version';
import { postponeVersionCode, readPostponedVersionCode } from '../device/update-storage';
import { shouldCheck, updateKind } from '../model/update-rules';
import type { VersionManifest } from '../model/version-manifest';

/**
 * - `idle`: nada que avisar (o la persona dijo «Más tarde»).
 * - `available`: hay una versión nueva y se muestra el aviso.
 * - `downloading`: bajando el APK ([AppUpdateViewModel.progress] en %).
 * - `installing`: abriendo el instalador de Android.
 * - `error`: falló la descarga o no se pudo abrir el instalador; «Reintentar» lo vuelve a intentar.
 */
export type UpdatePhase = 'idle' | 'available' | 'downloading' | 'installing' | 'error';

export interface AppUpdateViewModel {
  readonly phase: UpdatePhase;
  /** La versión de la que se avisa; sigue ahí mientras el aviso se cierra. null si nunca hubo. */
  readonly manifest: VersionManifest | null;
  /** No se puede posponer: el instalado es menor que `minVersionCode`. */
  readonly mandatory: boolean;
  /** Porcentaje descargado, 0–100. */
  readonly progress: number;
  /** «Actualizar» y «Reintentar»: descarga el APK y abre el instalador. */
  update: () => Promise<void>;
  /** «Más tarde»: oculta esa versión en el dispositivo. No hace nada si es obligatoria o está en curso. */
  postpone: () => Promise<void>;
}

interface State {
  phase: UpdatePhase;
  manifest: VersionManifest | null;
  mandatory: boolean;
  progress: number;
}

const initialState: State = { phase: 'idle', manifest: null, mandatory: false, progress: 0 };

/** Una consulta nueva solo cambia lo que se ve si no hay una descarga o instalación en curso. */
const isQuiet = (phase: UpdatePhase) => phase === 'idle' || phase === 'available';

/**
 * Aviso de versión nueva de la app (solo Android): consulta el `version.json` de la landing al abrir
 * la app y al volver a primer plano (como máximo cada 6 horas), compara con el `versionCode` instalado
 * y lleva la descarga y la instalación. Todo fallo de la consulta es silencioso.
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
      if (!isQuiet(current.phase)) return current;
      if (kind === null) return { ...initialState };
      return { phase: 'available', manifest, mandatory: kind === 'mandatory', progress: 0 };
    });
  }, []);

  useEffect(() => {
    void check(true);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void check(false);
    });
    return () => subscription.remove();
  }, [check]);

  const update = useCallback(async () => {
    const { manifest, phase } = state;
    if (manifest === null || working.current || (phase !== 'available' && phase !== 'error')) return;
    working.current = true;
    setState((current) => ({ ...current, phase: 'downloading', progress: 0 }));
    try {
      const fileUri = await downloadApk(manifest, (progress) =>
        setState((current) => (current.phase === 'downloading' ? { ...current, progress } : current)),
      );
      setState((current) => ({ ...current, phase: 'installing', progress: 100 }));
      await openInstaller(fileUri);
      // El instalador se cerró y la app sigue viva: la persona no instaló. El aviso queda para intentarlo otra vez.
      setState((current) => ({ ...current, phase: 'available', progress: 0 }));
    } catch {
      setState((current) => ({ ...current, phase: 'error' }));
    } finally {
      working.current = false;
    }
  }, [state]);

  const postpone = useCallback(async () => {
    const { manifest, phase, mandatory } = state;
    if (manifest === null || mandatory || (phase !== 'available' && phase !== 'error')) return;
    setState((current) => ({ ...current, phase: 'idle', progress: 0 }));
    await postponeVersionCode(manifest.versionCode);
  }, [state]);

  return { ...state, update, postpone };
}
