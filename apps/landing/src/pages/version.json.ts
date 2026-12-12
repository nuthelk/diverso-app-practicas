import type { APIRoute } from 'astro';
import { versionManifest } from '@/lib/version-manifest';

/** Se genera en el build como `dist/version.json`: la app del viajero lo consulta para avisar de una versión nueva. */
export const prerender = true;

export const GET: APIRoute = () =>
  new Response(JSON.stringify(versionManifest()), {
    headers: { 'Content-Type': 'application/json' },
  });
