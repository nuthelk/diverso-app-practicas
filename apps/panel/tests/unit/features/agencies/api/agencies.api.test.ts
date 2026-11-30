import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Lo que el panel le manda a Supabase (sin red), en orden. */
const rec = vi.hoisted(() => ({
  steps: [] as string[],
  uploads: [] as { path: string; options: unknown }[],
  update: null as unknown,
  eq: [] as [string, unknown][],
  table: '',
  uploadError: null as unknown,
  errorUpdate: null as unknown,
  deleteError: null as unknown,
}));

vi.mock('@/shared/api/supabase', () => ({
  supabase: {
    storage: {
      from: (bucket: string) => ({
        upload: (path: string, _file: unknown, options: unknown) => {
          rec.steps.push(`upload ${bucket}/${path}`);
          rec.uploads.push({ path, options });
          return Promise.resolve({ data: { path }, error: rec.uploadError });
        },
        getPublicUrl: (path: string) => ({
          data: { publicUrl: `http://127.0.0.1:54331/storage/v1/object/public/${bucket}/${path}` },
        }),
        remove: (paths: string[]) => {
          rec.steps.push(`remove ${bucket}/${paths.join(',')}`);
          return Promise.resolve({ data: [], error: rec.deleteError });
        },
      }),
    },
    from: (table: string) => {
      rec.table = table;
      return {
        update: (row: unknown) => {
          rec.update = row;
          return {
            eq: (col: string, val: unknown) => {
              rec.eq.push([col, val]);
              rec.steps.push(`update ${JSON.stringify(row)}`);
              return Promise.resolve({ error: rec.errorUpdate });
            },
          };
        },
      };
    },
  },
}));

import { errorMessage } from '@/shared/api/errors';
import { updateAgencyDetails, removeLogo, uploadLogo } from '@/features/agencies/api/agencies.api';
import type { SavableAgencyDetails } from '@/features/agencies/model/agency-details';

const URL = (path: string) => `http://127.0.0.1:54331/storage/v1/object/public/agency-logos/${path}`;
const file = (type = 'image/png', size = 1000) =>
  new File([new Uint8Array(size)], 'mi logo.png', { type });

beforeEach(() => {
  rec.steps = [];
  rec.uploads = [];
  rec.update = null;
  rec.eq = [];
  rec.table = '';
  rec.uploadError = rec.errorUpdate = rec.deleteError = null;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(1_800_000_000_000);
});

describe('subirLogo', () => {
  it('sube a la carpeta de la agencia, guarda la URL pública y devuelve esa URL', async () => {
    const url = await uploadLogo({ id: 'ag-1', logo_url: null }, file());

    expect(rec.uploads).toHaveLength(1);
    const path = rec.uploads[0]!.path;
    expect(path).toMatch(/^ag-1\/logo-[a-z0-9]+\.png$/);
    expect(rec.uploads[0]!.options).toMatchObject({ contentType: 'image/png', upsert: false });
    expect(url).toBe(URL(path));
    expect(rec.table).toBe('agencies');
    expect(rec.update).toEqual({ logo_url: url });
    expect(rec.eq).toEqual([['id', 'ag-1']]);
    expect(rec.steps).toEqual([`upload agency-logos/${path}`, `update ${JSON.stringify({ logo_url: url })}`]);
  });

  it('al reemplazar guarda la nueva URL y recién entonces borra el objeto anterior', async () => {
    const url = await uploadLogo({ id: 'ag-1', logo_url: URL('ag-1/logo-viejo.png') }, file('image/webp'));
    const path = rec.uploads[0]!.path;
    expect(path).toMatch(/\.webp$/);
    expect(rec.steps).toEqual([
      `upload agency-logos/${path}`,
      `update ${JSON.stringify({ logo_url: url })}`,
      'remove agency-logos/ag-1/logo-viejo.png',
    ]);
  });

  it('no borra un logo anterior que no sea de su carpeta (URL externa o de otra agencia)', async () => {
    await uploadLogo({ id: 'ag-1', logo_url: 'https://logos.test/heredado.png' }, file());
    await uploadLogo({ id: 'ag-1', logo_url: URL('ag-2/logo.png') }, file());
    expect(rec.steps.filter((p) => p.startsWith('remove'))).toEqual([]);
  });

  it('un archivo inválido se rechaza antes de tocar la red', async () => {
    await expect(uploadLogo({ id: 'ag-1', logo_url: null }, file('image/gif'))).rejects.toThrow(
      'El logo debe ser una imagen PNG, JPG o WebP.',
    );
    await expect(uploadLogo({ id: 'ag-1', logo_url: null }, file('image/png', 3 * 1024 * 1024))).rejects.toThrow(
      /pesa 3\.0 MB y el máximo es 2 MB/,
    );
    expect(rec.steps).toEqual([]);
  });

  it('si la subida falla, no cambia logo_url ni borra nada', async () => {
    rec.uploadError = new Error('boom');
    await expect(uploadLogo({ id: 'ag-1', logo_url: URL('ag-1/logo-viejo.png') }, file())).rejects.toThrow('boom');
    expect(rec.steps).toHaveLength(1);
    expect(rec.update).toBeNull();
  });

  it('si no puede guardar logo_url, borra el objeto recién subido y conserva el anterior', async () => {
    rec.errorUpdate = new Error('LOGO_URL_INVALIDO');
    await expect(uploadLogo({ id: 'ag-1', logo_url: URL('ag-1/logo-viejo.png') }, file())).rejects.toThrow(
      'LOGO_URL_INVALIDO',
    );
    const path = rec.uploads[0]!.path;
    expect(rec.steps.at(-1)).toBe(`remove agency-logos/${path}`);
    expect(rec.steps.join('\n')).not.toContain('logo-viejo');
  });

  it('si no logra borrar el objeto anterior, igual cuenta como subido', async () => {
    rec.deleteError = new Error('no se pudo');
    const url = await uploadLogo({ id: 'ag-1', logo_url: URL('ag-1/logo-viejo.png') }, file());
    expect(url).toMatch(/\/ag-1\/logo-[a-z0-9]+\.png$/);
  });
});

describe('quitarLogo', () => {
  it('pone logo_url en null y recién entonces borra el objeto', async () => {
    await removeLogo({ id: 'ag-1', logo_url: URL('ag-1/logo-abc.png') });
    expect(rec.table).toBe('agencies');
    expect(rec.update).toEqual({ logo_url: null });
    expect(rec.eq).toEqual([['id', 'ag-1']]);
    expect(rec.steps).toEqual([`update ${JSON.stringify({ logo_url: null })}`, 'remove agency-logos/ag-1/logo-abc.png']);
  });

  it('con un logo_url heredado (externo) solo lo limpia', async () => {
    await removeLogo({ id: 'ag-1', logo_url: 'https://logos.test/heredado.png' });
    expect(rec.steps).toEqual([`update ${JSON.stringify({ logo_url: null })}`]);
  });

  it('si no puede limpiar logo_url, lanza el error y no borra el objeto', async () => {
    rec.errorUpdate = new Error('sin permiso');
    await expect(removeLogo({ id: 'ag-1', logo_url: URL('ag-1/logo-abc.png') })).rejects.toThrow('sin permiso');
    expect(rec.steps.filter((p) => p.startsWith('remove'))).toEqual([]);
  });
});

describe('actualizarDatosAgencia', () => {
  const details: SavableAgencyDetails = {
    name: 'Aventuras Antioquia',
    description: 'Tours de grafiti y café.',
    city: 'Medellín',
    phone: '3001234567',
    email: 'hola@aventuras.co',
    whatsapp: null,
  };
  const row = {
    nombre: 'Aventuras Antioquia',
    descripcion: 'Tours de grafiti y café.',
    ciudad: 'Medellín',
    telefono: '3001234567',
    email: 'hola@aventuras.co',
    whatsapp: null,
  };

  it('actualiza solo nombre, descripción, ciudad, teléfono, correo y WhatsApp de esa agencia', async () => {
    await updateAgencyDetails('ag-1', details);
    expect(rec.table).toBe('agencies');
    expect(rec.update).toEqual(row);
    expect(Object.keys(rec.update as object).sort()).toEqual(
      ['ciudad', 'descripcion', 'email', 'nombre', 'telefono', 'whatsapp'],
    );
    expect(rec.eq).toEqual([['id', 'ag-1']]);
  });

  it('aunque le lleguen más campos (RNT, matrícula, estado, comisión, logo) no los envía', async () => {
    const withExtras = {
      ...details,
      numero_rnt: '1',
      matricula_camara_comercio: '2',
      estado_verificacion: 'verificado',
      comision_pct: 0,
      logo_url: 'x',
    };
    await updateAgencyDetails('ag-1', withExtras);
    expect(Object.keys(rec.update as object).sort()).toEqual(
      ['ciudad', 'descripcion', 'email', 'nombre', 'telefono', 'whatsapp'],
    );
  });

  it('manda un WhatsApp escrito tal cual', async () => {
    await updateAgencyDetails('ag-1', { ...details, whatsapp: '+573009876543' });
    expect(rec.update).toMatchObject({ whatsapp: '+573009876543' });
  });

  it('si Supabase responde con error, lo lanza tal cual', async () => {
    const failure = new Error('sin permiso');
    rec.errorUpdate = failure;
    await expect(updateAgencyDetails('ag-1', details)).rejects.toBe(failure);
  });
});

describe('mensajeError con el logo', () => {
  it.each([
    ['LOGO_URL_INVALIDO', 'No pudimos guardar el logo: la imagen no es válida. Súbela de nuevo.'],
    ['The object exceeded the maximum allowed size', 'La imagen supera el máximo de 2 MB.'],
    ['mime type image/gif is not supported', 'Solo se admiten imágenes PNG, JPG o WebP.'],
  ])('%s', (raw, expected) => {
    expect(errorMessage(new Error(raw))).toBe(expected);
  });
});
