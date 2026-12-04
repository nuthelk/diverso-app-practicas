import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNominatimClient, formatAddress, reverseGeocode, type NominatimPlace } from '@/shared/api/nominatim';

const GUATAPE: NominatimPlace = {
  name: 'Parque Principal',
  display_name: 'Parque Principal, Calle 31, Guatapé, Oriente, Antioquia, 053840, Colombia',
  address: { leisure: 'Parque Principal', road: 'Calle 31', town: 'Guatapé', county: 'Oriente', state: 'Antioquia', postcode: '053840', country: 'Colombia' },
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Un cliente con su propia fila (sin esperas) y un fetch falso. */
function client(fetchImpl: (input: string, init?: RequestInit) => Promise<Response>) {
  const fetchMock = vi.fn(fetchImpl);
  const c = createNominatimClient({ fetch: fetchMock as unknown as typeof fetch, schedule: (task) => task() });
  return { fetchMock, c };
}

describe('formatAddress · la dirección corta para «Punto de encuentro»', () => {
  it('nombre del lugar, vía, barrio, municipio y departamento (sin código postal ni país)', () => {
    expect(formatAddress(GUATAPE)).toBe('Parque Principal, Calle 31, Guatapé, Antioquia');
  });

  it('la placa va con «#» como se escriben las direcciones en Colombia', () => {
    expect(formatAddress({ address: { road: 'Calle 10', house_number: '43-21', suburb: 'El Poblado', city: 'Medellín', state: 'Antioquia' } })).toBe(
      'Calle 10 # 43-21, El Poblado, Medellín, Antioquia',
    );
    expect(formatAddress({ address: { road: 'Calle 10', house_number: '#43-21', city: 'Medellín' } })).toBe('Calle 10 #43-21, Medellín');
  });

  it('no repite el nombre si es la misma vía, y sin datos usa display_name', () => {
    expect(formatAddress({ name: 'Calle 31', address: { road: 'Calle 31', village: 'Guatapé' } })).toBe('Calle 31, Guatapé');
    expect(formatAddress({ display_name: 'Vereda La Honda, Colombia', address: {} })).toBe('Vereda La Honda, Colombia');
    expect(formatAddress({})).toBeNull();
  });
});

describe('createNominatimClient · reverse', () => {
  it('pide la URL canónica de /reverse (jsonv2, español, zoom 18) con las coordenadas a 5 decimales', async () => {
    const { fetchMock, c } = client(async () => json(GUATAPE));
    await c.reverse({ latitude: 6.2338412, longitude: -75.1598123 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=6.23384&lon=-75.15981&accept-language=es&zoom=18',
    );
  });

  it('no esconde el Referer (identifica a la app) ni intenta fijar el User-Agent', async () => {
    const { fetchMock, c } = client(async () => json(GUATAPE));
    await c.reverse({ latitude: 6.1, longitude: -75.1 });
    const init = fetchMock.mock.calls[0][1]!;
    expect(init.referrerPolicy).toBe('strict-origin-when-cross-origin');
    expect(JSON.stringify(init.headers ?? {})).not.toMatch(/user-agent/i);
  });

  it('devuelve la dirección corta', async () => {
    const { c } = client(async () => json(GUATAPE));
    await expect(c.reverse({ latitude: 6.2, longitude: -75.2 })).resolves.toBe('Parque Principal, Calle 31, Guatapé, Antioquia');
  });

  it('un punto sin dirección (en el mar) devuelve null', async () => {
    const { c } = client(async () => json({ error: 'Unable to geocode' }));
    await expect(c.reverse({ latitude: 3, longitude: -80 })).resolves.toBeNull();
  });

  it.each([429, 403, 500])('una respuesta %s es un error', async (status) => {
    const { c } = client(async () => json({ error: 'nope' }, status));
    await expect(c.reverse({ latitude: 6.3, longitude: -75.3 })).rejects.toThrow(String(status));
  });

  it('sin conexión, el error del fetch sube tal cual', async () => {
    const { c } = client(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(c.reverse({ latitude: 6.4, longitude: -75.4 })).rejects.toThrow('Failed to fetch');
  });

  it('guarda en caché por coordenadas redondeadas a 5 decimales: el mismo punto no vuelve a pedirse', async () => {
    const { fetchMock, c } = client(async () => json(GUATAPE));
    await c.reverse({ latitude: 6.233841, longitude: -75.159812 });
    await c.reverse({ latitude: 6.2338412, longitude: -75.1598118 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await c.reverse({ latitude: 6.23385, longitude: -75.159812 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('también recuerda los puntos sin dirección, pero no los errores', async () => {
    let status = 429;
    const { fetchMock, c } = client(async () => (status === 429 ? json({}, 429) : json({ error: 'Unable to geocode' })));
    await expect(c.reverse({ latitude: 2, longitude: -79 })).rejects.toThrow();
    status = 200;
    await expect(c.reverse({ latitude: 2, longitude: -79 })).resolves.toBeNull();
    await expect(c.reverse({ latitude: 2, longitude: -79 })).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('pasa la señal al fetch para poder cancelarla', async () => {
    const { fetchMock, c } = client(async () => json(GUATAPE));
    const controller = new AbortController();
    await c.reverse({ latitude: 6.5, longitude: -75.5 }, { signal: controller.signal });
    expect(fetchMock.mock.calls[0][1]!.signal).toBe(controller.signal);
  });
});

describe('reverseGeocode · una sola fila para toda la app', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('dos pedidos seguidos (de cualquier parte de la app) salen con al menos un segundo entre sí', async () => {
    const times: number[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        times.push(Date.now());
        return json(GUATAPE);
      }),
    );
    const first = reverseGeocode({ latitude: 7.1, longitude: -73.1 });
    const second = reverseGeocode({ latitude: 7.2, longitude: -73.2 });
    await vi.advanceTimersByTimeAsync(0);
    expect(times).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(times).toHaveLength(2);
    expect(times[1] - times[0]).toBeGreaterThanOrEqual(1000);
    await expect(first).resolves.toBeTruthy();
    await expect(second).resolves.toBeTruthy();
  });
});
