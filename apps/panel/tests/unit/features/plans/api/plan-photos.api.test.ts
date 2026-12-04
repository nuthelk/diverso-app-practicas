import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Lo que el panel le manda al Storage de Supabase (sin red), en orden. */
const rec = vi.hoisted(() => ({
  steps: [] as string[],
  uploads: [] as { bucket: string; path: string; body: unknown; options: unknown }[],
  /** Error de la subida de una ruta que termina así (p. ej. `-640.webp`). */
  failUploadEnding: '' as string,
  removeError: null as unknown,
  removeThrows: false,
}));

vi.mock('@/shared/api/supabase', () => ({
  supabase: {
    storage: {
      from: (bucket: string) => ({
        upload: (path: string, body: unknown, options: unknown) => {
          rec.steps.push(`upload ${bucket}/${path}`);
          rec.uploads.push({ bucket, path, body, options });
          const error = rec.failUploadEnding && path.endsWith(rec.failUploadEnding) ? new Error('Failed to fetch') : null;
          return Promise.resolve({ data: error ? null : { path }, error });
        },
        getPublicUrl: (path: string) => ({
          data: { publicUrl: `http://127.0.0.1:54331/storage/v1/object/public/${bucket}/${path}` },
        }),
        remove: (paths: string[]) => {
          rec.steps.push(`remove ${bucket}/${paths.join(',')}`);
          if (rec.removeThrows) return Promise.reject(new Error('Failed to fetch'));
          return Promise.resolve({ data: [], error: rec.removeError });
        },
      }),
    },
  },
}));

import { removePlanPhotos, uploadPlanPhoto } from '@/features/plans/api/plan-photos.api';
import type { CompressedPhoto } from '@/features/plans/model/photo-compression';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ID = '0b9f3c1e-6a4d-4c2b-9f1e-2d3c4b5a6f70';
const URL_OF = (path: string) => `http://127.0.0.1:54331/storage/v1/object/public/plan-photos/${path}`;

function compressed(type: 'image/webp' | 'image/jpeg' = 'image/webp'): CompressedPhoto {
  return {
    extension: type === 'image/webp' ? 'webp' : 'jpg',
    contentType: type,
    main: { blob: new Blob(['principal'], { type }), width: 1600, height: 1200 },
    card: { blob: new Blob(['tarjeta'], { type }), width: 960, height: 640 },
  };
}

beforeEach(() => {
  rec.steps = [];
  rec.uploads = [];
  rec.failUploadEnding = '';
  rec.removeError = null;
  rec.removeThrows = false;
});

describe('uploadPlanPhoto', () => {
  it('sube la principal y la copia de tarjeta con el mismo uuid a la carpeta de la agencia y devuelve la URL principal', async () => {
    const photo = compressed();
    const url = await uploadPlanPhoto('ag-1', photo);

    expect(rec.uploads.map((u) => u.bucket)).toEqual(['plan-photos', 'plan-photos']);
    const [main, card] = rec.uploads.map((u) => u.path);
    const match = /^ag-1\/(.+)\.webp$/.exec(main!);
    expect(match?.[1]).toMatch(UUID);
    expect(card).toBe(`ag-1/${match![1]}-640.webp`);
    expect(rec.uploads[0]!.body).toBe(photo.main.blob);
    expect(rec.uploads[1]!.body).toBe(photo.card.blob);
    expect(url).toBe(URL_OF(main!));
  });

  it('sube con su tipo, caché de un año (los nombres no se repiten) y sin sobrescribir', async () => {
    await uploadPlanPhoto('ag-1', compressed('image/jpeg'));
    expect(rec.uploads.map((u) => u.path)).toEqual([expect.stringMatching(/\.jpg$/), expect.stringMatching(/-640\.jpg$/)]);
    for (const u of rec.uploads) {
      expect(u.options).toEqual({ contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
    }
  });

  it('cada foto tiene un uuid nuevo', async () => {
    await uploadPlanPhoto('ag-1', compressed());
    await uploadPlanPhoto('ag-1', compressed());
    expect(new Set(rec.uploads.map((u) => u.path)).size).toBe(4);
  });

  it('si falla una de las dos subidas, borra la que sí subió y lanza el error', async () => {
    rec.failUploadEnding = '-640.webp';
    await expect(uploadPlanPhoto('ag-1', compressed())).rejects.toThrow('Failed to fetch');
    const main = rec.uploads[0]!.path;
    expect(rec.steps.at(-1)).toBe(`remove plan-photos/${main}`);
  });

  it('si fallan las dos, no intenta borrar nada', async () => {
    rec.failUploadEnding = '.webp';
    await expect(uploadPlanPhoto('ag-1', compressed())).rejects.toThrow('Failed to fetch');
    expect(rec.steps.filter((s) => s.startsWith('remove'))).toEqual([]);
  });
});

describe('removePlanPhotos (limpieza, sin errores hacia afuera)', () => {
  it('borra las dos copias de cada foto nuestra en una sola llamada', async () => {
    const other = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
    await removePlanPhotos('ag-1', [URL_OF(`ag-1/${ID}.webp`), URL_OF(`ag-1/${other}.jpg`)]);
    expect(rec.steps).toEqual([
      `remove plan-photos/ag-1/${ID}.webp,ag-1/${ID}-640.webp,ag-1/${other}.jpg,ag-1/${other}-640.jpg`,
    ]);
  });

  it('no toca URLs externas ni de otra agencia; sin nada propio no llama al Storage', async () => {
    await removePlanPhotos('ag-1', ['https://picsum.photos/seed/x/800/600', URL_OF(`ag-2/${ID}.webp`)]);
    expect(rec.steps).toEqual([]);
  });

  it('un error al borrar no se propaga (queda un archivo huérfano, nada más)', async () => {
    rec.removeError = new Error('denied');
    await expect(removePlanPhotos('ag-1', [URL_OF(`ag-1/${ID}.webp`)])).resolves.toBeUndefined();
    rec.removeThrows = true;
    await expect(removePlanPhotos('ag-1', [URL_OF(`ag-1/${ID}.webp`)])).resolves.toBeUndefined();
  });
});
