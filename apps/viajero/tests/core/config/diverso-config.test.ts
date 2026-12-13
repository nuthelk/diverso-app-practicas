import { configFrom, LANDING_URL, metroHost, SUPPORT_WHATSAPP, whatsAppNumber } from '@/core/config/diverso-config';

describe('configFrom', () => {
  test('sin variables usa la instancia local de Supabase (puerto 54331)', () => {
    const c = configFrom({});
    expect(c.supabaseUrl).toBe('http://127.0.0.1:54331');
    expect(c.supabaseKey).toMatch(/^sb_publishable_/);
  });

  test('EXPO_PUBLIC_SUPABASE_URL / _KEY sobreescriben los valores; vacío cuenta como ausente', () => {
    expect(configFrom({ url: 'http://10.0.2.2:54331', key: 'k' })).toMatchObject({
      supabaseUrl: 'http://10.0.2.2:54331',
      supabaseKey: 'k',
    });
    expect(configFrom({ url: '', key: '' }).supabaseUrl).toBe('http://127.0.0.1:54331');
  });

  test('en desarrollo en un dispositivo, el Supabase local se busca en el host de Metro (emulador, simulador o celular)', () => {
    expect(configFrom({ devHost: '192.168.1.4' }).supabaseUrl).toBe('http://192.168.1.4:54331');
    // La variable explícita siempre gana.
    expect(configFrom({ url: 'https://x.supabase.co', devHost: '192.168.1.4' }).supabaseUrl).toBe('https://x.supabase.co');
    // Sin host (web, tests, producción) queda el valor local de siempre.
    expect(configFrom({ devHost: '' }).supabaseUrl).toBe('http://127.0.0.1:54331');
  });

  test('metroHost saca el host de `hostUri` de Expo', () => {
    expect(metroHost('192.168.1.4:8081')).toBe('192.168.1.4');
    expect(metroHost('127.0.0.1:8083')).toBe('127.0.0.1');
    expect(metroHost('[::1]:8081')).toBe('[::1]');
    expect(metroHost(undefined)).toBeUndefined();
    expect(metroHost('')).toBeUndefined();
  });

  test('rutas de retorno del pago', () => {
    const c = configFrom({});
    expect(c.paymentResultPath).toBe('/pago/resultado');
    expect(c.mobilePaymentReturnUrl).toBe('https://diverso.app/pago/resultado');
  });

  test('el manifiesto de versiones es el version.json de la landing', () => {
    expect(LANDING_URL).toBe('https://diverso-landing.vercel.app');
    expect(configFrom({}).versionManifestUrl).toBe('https://diverso-landing.vercel.app/version.json');
  });

  test('el WhatsApp de ayuda es la constante del repo, ya normalizada (null mientras no haya número)', () => {
    expect(configFrom({}).supportWhatsApp).toBe(whatsAppNumber(SUPPORT_WHATSAPP));
  });
});

describe('SUPPORT_WHATSAPP (OK-2)', () => {
  test('es null o un número válido: uno mal escrito escondería la ayuda sin avisar', () => {
    if (SUPPORT_WHATSAPP !== null) expect(whatsAppNumber(SUPPORT_WHATSAPP)).not.toBeNull();
  });
});

describe('whatsAppNumber: el número de wa.me (indicativo 57 + 10 dígitos, sin «+» ni espacios)', () => {
  test.each([
    ['573001234567', '573001234567'],
    ['+57 300 123 4567', '573001234567'],
    ['+57 (300) 123-4567', '573001234567'],
    ['57.300.123.4567', '573001234567'],
    ['  573001234567  ', '573001234567'],
    // Fijo de los nuevos (601 Bogotá, 604 Antioquia…): también puede tener WhatsApp Business.
    ['+57 604 444 5555', '576044445555'],
  ])('«%s» → %s', (raw, number) => {
    expect(whatsAppNumber(raw)).toBe(number);
  });

  test.each([
    [null],
    [undefined],
    [''],
    ['   '],
    // Sin indicativo: wa.me lo leería como otro país (+30 es Grecia).
    ['3001234567'],
    ['300 123 4567'],
    // Otro país, un dígito de más o de menos, letras.
    ['+1 555 123 4567'],
    ['5730012345678'],
    ['57300123456'],
    ['57300123456a'],
    ['57 300 123 4567 ext 2'],
    // Fijo viejo de 7 dígitos y celular que no empieza por 3.
    ['5744445555'],
    ['575001234567'],
    // Un «+» que no va al principio.
    ['57+3001234567'],
  ])('«%s» no sirve → null (sin número no hay botones de ayuda)', (raw) => {
    expect(whatsAppNumber(raw)).toBeNull();
  });
});
