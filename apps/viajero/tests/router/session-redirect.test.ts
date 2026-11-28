import { ConsentState } from '@/features/legal/view-models/consent-view-model';
import { encodeQueryComponent, safeDestination, isScreenVisible, sessionRedirect } from '@/router';
import { isStickyScreen } from '@/router/session-redirect';

/**
 * La decisión del redirect es una función pura: sesión + consentimiento + ubicación. Port 1:1 de
 * `sesion_redirect_test.dart` (+ `isScreenVisible`, que en Expo Router decide si una pantalla del
 * stack se monta).
 */

function redirect(
  location: string,
  { session = true, consent = ConsentState.accepted }: { session?: boolean; consent?: ConsentState } = {},
) {
  return sessionRedirect({ hasSession: session, consent, location });
}

const allStates = Object.values(ConsentState);

describe('sin sesión', () => {
  test('cualquier pantalla privada va a /login', () => {
    for (const location of ['/', '/reservas', '/plan/p1', '/comparar', '/consentimiento']) {
      expect([location, redirect(location, { session: false })]).toEqual([location, '/login']);
    }
  });

  test('/login y los documentos legales se pueden ver', () => {
    expect(redirect('/login', { session: false })).toBeNull();
    expect(redirect('/legal/privacidad', { session: false })).toBeNull();
  });

  test('el estado del consentimiento no importa', () => {
    for (const state of allStates) {
      expect(redirect('/', { session: false, consent: state })).toBe('/login');
    }
  });
});

describe('con sesión y consentimiento al día', () => {
  test('se queda donde está', () => {
    for (const location of ['/', '/reservas', '/plan/p1', '/pago/resultado', '/legal/x']) {
      expect([location, redirect(location)]).toEqual([location, null]);
    }
  });

  test('/login lleva al inicio', () => {
    expect(redirect('/login')).toBe('/');
  });

  test('/consentimiento sin destino lleva al inicio', () => {
    expect(redirect('/consentimiento')).toBe('/');
  });
});

describe('con sesión y consentimiento sin confirmar (verificando, pendiente o error)', () => {
  for (const state of [ConsentState.checking, ConsentState.pending, ConsentState.error]) {
    describe(state, () => {
      test('todo lleva a /consentimiento recordando la ubicación original', () => {
        expect(redirect('/', { consent: state })).toBe('/consentimiento?desde=%2F');
        expect(redirect('/login', { consent: state })).toBe('/consentimiento?desde=%2Flogin');
        expect(redirect('/reservas/b-1', { consent: state })).toBe('/consentimiento?desde=%2Freservas%2Fb-1');
      });

      test('la query de la ubicación original viaja codificada', () => {
        expect(redirect('/comparar?ids=a,b', { consent: state })).toBe(
          '/consentimiento?desde=%2Fcomparar%3Fids%3Da%2Cb',
        );
        expect(redirect('/pago/resultado?reserva=r1&x=2', { consent: state })).toBe(
          '/consentimiento?desde=%2Fpago%2Fresultado%3Freserva%3Dr1%26x%3D2',
        );
      });

      test('/consentimiento (con o sin desde) y los legales se quedan', () => {
        expect(redirect('/consentimiento', { consent: state })).toBeNull();
        expect(redirect('/consentimiento?desde=%2Freservas', { consent: state })).toBeNull();
        expect(redirect('/legal/terminos-viajeros', { consent: state })).toBeNull();
      });
    });
  }
});

describe('al quedar aceptado en /consentimiento', () => {
  const acceptedFrom = (value: string) => redirect(`/consentimiento?desde=${encodeQueryComponent(value)}`);

  test('vuelve a la ubicación original, con su query', () => {
    expect(acceptedFrom('/reservas/b-1')).toBe('/reservas/b-1');
    expect(acceptedFrom('/comparar?ids=a,b')).toBe('/comparar?ids=a,b');
    expect(acceptedFrom('/plan/p1')).toBe('/plan/p1');
  });

  test('un destino que no es interno y seguro se ignora y va al inicio', () => {
    for (const bad of [
      '//evil.com',
      '//evil.com/x',
      'https://x',
      'https://x.com/reservas',
      'javascript:alert(1)',
      '/\\evil.com',
      'reservas',
      '',
      '/login',
      '/login?x=1',
      '/consentimiento',
      '/consentimiento?desde=%2Freservas',
    ]) {
      expect([bad, acceptedFrom(bad)]).toEqual([bad, '/']);
    }
  });

  test('sin parámetro desde va al inicio', () => {
    expect(redirect('/consentimiento?otro=1')).toBe('/');
  });
});

describe('pausa de la pantalla de acceso (holdAuthScreen, D-l)', () => {
  const held = (location: string, consent: ConsentState = ConsentState.accepted, session = true) =>
    sessionRedirect({ hasSession: session, consent, location, holdAuthScreen: true });

  test('con la pausa, quien ya tiene sesión se queda en /login (sea cual sea el consentimiento)', () => {
    for (const state of allStates) {
      expect([state, held('/login', state)]).toEqual([state, null]);
    }
  });

  test('sin la pausa, el mismo /login con sesión redirige como siempre', () => {
    expect(redirect('/login')).toBe('/');
    expect(sessionRedirect({ hasSession: true, consent: ConsentState.accepted, location: '/login', holdAuthScreen: false })).toBe(
      '/',
    );
    expect(redirect('/login', { consent: ConsentState.checking })).toBe('/consentimiento?desde=%2Flogin');
  });

  test('la pausa solo frena en la pantalla de acceso: el resto sigue igual', () => {
    expect(held('/')).toBeNull();
    expect(held('/consentimiento')).toBe('/');
    expect(held('/', ConsentState.checking)).toBe('/consentimiento?desde=%2F');
    expect(held('/reservas', ConsentState.pending)).toBe('/consentimiento?desde=%2Freservas');
  });

  test('sin sesión la pausa no cambia nada', () => {
    expect(held('/login', ConsentState.checking, false)).toBeNull();
    expect(held('/', ConsentState.accepted, false)).toBe('/login');
  });

  test('isScreenVisible: con la pausa el login sigue montado aunque ya haya sesión', () => {
    for (const state of allStates) {
      expect(isScreenVisible({ hasSession: true, consent: state, routeName: 'login', holdAuthScreen: true })).toBe(true);
      expect(isScreenVisible({ hasSession: true, consent: state, routeName: 'login' })).toBe(false);
    }
    expect(isScreenVisible({ hasSession: true, consent: ConsentState.checking, routeName: '(tabs)', holdAuthScreen: true })).toBe(
      false,
    );
  });
});

describe('isStickyScreen (qué pantallas siguen montadas mientras el guard las saca)', () => {
  test('las de acceso y el consentimiento, que no muestran datos protegidos (D-l, T21)', () => {
    for (const path of ['/login', '/registro', '/consentimiento']) {
      expect([path, isStickyScreen(path)]).toEqual([path, true]);
    }
  });

  test('ninguna protegida: esas pasan al fondo vacío en cuanto el guard las saca', () => {
    for (const path of ['/', '/agencias', '/reservas', '/perfil', '/plan/p1', '/registro/datos', '/comparar', '/pago/resultado']) {
      expect([path, isStickyScreen(path)]).toEqual([path, false]);
    }
  });
});

describe('safeDestination', () => {
  test('conserva ubicaciones internas', () => {
    expect(safeDestination('/reservas/b-1')).toBe('/reservas/b-1');
    expect(safeDestination('/')).toBe('/');
    expect(safeDestination('/comparar?ids=a,b')).toBe('/comparar?ids=a,b');
  });

  test('descarta lo demás', () => {
    for (const bad of [null, undefined, '', '//evil.com', 'https://x', '/login', '/consentimiento']) {
      expect([bad, safeDestination(bad)]).toEqual([bad, null]);
    }
  });

  test('una ubicación mal codificada (no parsea) también se descarta', () => {
    expect(safeDestination('/plan/%E0%A4%A')).toBeNull();
  });
});

describe('isScreenVisible (qué pantallas del stack se montan)', () => {
  const visible = (route: string, params: Record<string, unknown> = {}, options: { session?: boolean; consent?: ConsentState } = {}) =>
    isScreenVisible({
      hasSession: options.session ?? true,
      consent: options.consent ?? ConsentState.accepted,
      routeName: route,
      params,
    });

  test('con sesión y al día se montan las protegidas, no el login ni el consentimiento', () => {
    expect(visible('(tabs)')).toBe(true);
    expect(visible('plan/[id]', { id: 'p1' })).toBe(true);
    expect(visible('+not-found')).toBe(true);
    expect(visible('login')).toBe(false);
    expect(visible('consentimiento')).toBe(false);
    expect(visible('legal/[doc]', { doc: 'privacidad' })).toBe(true);
  });

  test('sin confirmar el consentimiento NINGUNA protegida se monta (gotcha 3)', () => {
    for (const state of [ConsentState.checking, ConsentState.pending, ConsentState.error]) {
      for (const route of ['(tabs)', 'plan/[id]', 'reservas/[bookingId]', 'comparar', '+not-found', 'login']) {
        expect([state, route, visible(route, { id: 'x', bookingId: 'x' }, { consent: state })]).toEqual([state, route, false]);
      }
      expect(visible('consentimiento', {}, { consent: state })).toBe(true);
      expect(visible('legal/[doc]', { doc: 'privacidad' }, { consent: state })).toBe(true);
    }
  });

  test('sin sesión solo el login y los legales', () => {
    expect(visible('login', {}, { session: false })).toBe(true);
    expect(visible('legal/[doc]', { doc: 'x' }, { session: false })).toBe(true);
    expect(visible('consentimiento', {}, { session: false })).toBe(false);
    expect(visible('(tabs)', {}, { session: false })).toBe(false);
  });
});

describe('registro: /registro y /registro/datos (T17, D-j)', () => {
  test('sin sesión /registro se ve (como /login); /registro/datos no (hace falta la cuenta)', () => {
    for (const state of allStates) {
      expect(redirect('/registro', { session: false, consent: state })).toBeNull();
    }
    expect(redirect('/registro/datos', { session: false })).toBe('/login');
    expect(redirect('/registro/datos?desde=%2Fcheckout%2Fp1%2Ff1', { session: false })).toBe('/login');
  });

  test('con sesión y al día, /registro lleva a «Completa tus datos» y esta se queda', () => {
    expect(redirect('/registro')).toBe('/registro/datos');
    expect(redirect('/registro/datos')).toBeNull();
    expect(redirect('/registro/datos?desde=%2Fcheckout%2Fp1%2Ff1')).toBeNull();
  });

  test('con sesión y el consentimiento pendiente o sin verificar, /registro va al consentimiento y de ahí a los datos', () => {
    for (const state of [ConsentState.pending, ConsentState.error]) {
      expect(redirect('/registro', { consent: state })).toBe('/consentimiento?desde=%2Fregistro%2Fdatos');
    }
    for (const state of [ConsentState.checking, ConsentState.pending, ConsentState.error]) {
      expect(redirect('/registro/datos', { consent: state })).toBe('/consentimiento?desde=%2Fregistro%2Fdatos');
    }
    expect(redirect('/consentimiento?desde=%2Fregistro%2Fdatos')).toBe('/registro/datos');
  });

  test('recién creada la cuenta, mientras se verifica el consentimiento /registro se queda a la vista (T21)', () => {
    // Sin pasar por el progreso de /consentimiento: con la respuesta va directo a los datos o a la autorización.
    expect(redirect('/registro', { consent: ConsentState.checking })).toBeNull();
    expect(isScreenVisible({ hasSession: true, consent: ConsentState.checking, routeName: 'registro/index' })).toBe(true);
    // Lo protegido sigue esperando, y el login (que ya no tiene nada que mostrar al soltar su pausa) va al progreso.
    expect(isScreenVisible({ hasSession: true, consent: ConsentState.checking, routeName: 'registro/datos' })).toBe(false);
    expect(redirect('/login', { consent: ConsentState.checking })).toBe('/consentimiento?desde=%2Flogin');
  });

  test('la pausa del guard también vale en /registro (es pantalla de acceso)', () => {
    expect(sessionRedirect({ hasSession: true, consent: ConsentState.accepted, location: '/registro', holdAuthScreen: true })).toBeNull();
    expect(isScreenVisible({ hasSession: true, consent: ConsentState.accepted, routeName: 'registro/index', holdAuthScreen: true })).toBe(true);
  });

  test('isScreenVisible: el registro sin sesión; los datos solo con sesión y al día', () => {
    const visible = (routeName: string, session: boolean, consent: ConsentState = ConsentState.accepted) =>
      isScreenVisible({ hasSession: session, consent, routeName });
    expect(visible('registro/index', false)).toBe(true);
    expect(visible('registro/index', true)).toBe(false);
    expect(visible('registro/datos', true)).toBe(true);
    expect(visible('registro/datos', false)).toBe(false);
    expect(visible('registro/datos', true, ConsentState.pending)).toBe(false);
  });

  test('safeDestination descarta /registro (pantalla de acceso) pero no los datos', () => {
    expect(safeDestination('/registro')).toBeNull();
    expect(safeDestination('/registro?x=1')).toBeNull();
    expect(safeDestination('/registro/datos')).toBe('/registro/datos');
  });
});
