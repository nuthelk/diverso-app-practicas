import { diversoConfig } from '@/core';

import { parseVersionManifest, type VersionManifest } from '../model/version-manifest';

/** Si la landing no responde en este tiempo se deja para otra vez. */
const TIMEOUT_MS = 10_000;

/**
 * Consulta el `version.json` de la landing. Nunca lanza: sin red, sin respuesta a tiempo, con un error
 * HTTP o con un JSON que no cumple el contrato devuelve null y la app sigue como si nada.
 */
export async function fetchVersionManifest(): Promise<VersionManifest | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(diversoConfig.versionManifestUrl, { signal: controller.signal, cache: 'no-store' });
    if (!response.ok) return null;
    return parseVersionManifest(await response.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
