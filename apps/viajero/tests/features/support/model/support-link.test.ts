import {
  Agency,
  bogotaInstant,
  Booking,
  BookingStatus,
  ExperienceCategory,
  localDate,
  Payment,
  PaymentMethodOption,
  PaymentStatus,
  Plan,
  PlanDate,
  PlanStatus,
  VerificationStatus,
} from '@/core';
import {
  accountDeletionHelpMessage,
  bookingHelpMessage,
  chatFailedMessage,
  displayPhone,
  generalHelpMessage,
  whatsAppUrl,
} from '@/features/support/model/support-link';

/**
 * Ayuda por WhatsApp (D-h): el enlace `wa.me` con el mensaje ya escrito. Mensajes mínimos (código,
 * plan y fecha), nunca datos de la persona. La suite corre en Asia/Tokio: las salidas se leen en
 * Bogotá.
 */

const NUMBER = '573001234567';

function plan(title = 'Fin de semana en Guatapé') {
  return new Plan({
    id: 'plan-1',
    agencyId: 'ag',
    title,
    destination: 'Guatapé',
    category: ExperienceCategory.nature,
    priceCop: 165000,
    status: PlanStatus.published,
    meetingPoint: 'Parque El Poblado',
    agency: new Agency({ id: 'ag', name: 'EcoAndes Viajes', rntNumber: '12345', commercialRegistration: '999', verificationStatus: VerificationStatus.verified }),
  });
}

function booking({
  withPlan = plan(),
  departureAt = bogotaInstant(2026, 11, 29, 7, 0),
  planDate = null,
}: { withPlan?: Plan | null; departureAt?: Date | null; planDate?: Date | null } = {}) {
  return new Booking({
    id: 'res-1',
    code: 'DIV-AB12CD34',
    planDateId: 'pd',
    travelerId: 'viajera-ana-uuid',
    pax: 2,
    totalAmount: 330000,
    status: BookingStatus.confirmed,
    createdAt: new Date(2026, 10, 1),
    departureAt,
    planDate: planDate ? new PlanDate({ id: 'pd', planId: 'plan-1', date: planDate, totalSpots: 10, availableSpots: 4 }) : null,
    plan: withPlan,
    payments: [
      new Payment({
        id: 'pay',
        bookingId: 'res-1',
        method: PaymentMethodOption.nequi,
        status: PaymentStatus.approved,
        amount: 330000,
        reference: 'SIM-DIV-AB12CD34',
        provider: 'wompi',
        simulated: true,
      }),
    ],
  });
}

/** El texto que llega a WhatsApp (lo que hay después de `?text=`, decodificado). */
function textOf(url: string): string {
  return decodeURIComponent(url.slice(url.indexOf('?text=') + '?text='.length));
}

describe('whatsAppUrl', () => {
  test('https://wa.me/<número sin «+»>?text=<mensaje codificado>', () => {
    expect(whatsAppUrl(NUMBER, 'Hola')).toBe('https://wa.me/573001234567?text=Hola');
  });

  test('un número con «+», espacios o guiones queda solo en dígitos', () => {
    expect(whatsAppUrl('+57 300 123-4567', 'Hola')).toBe('https://wa.me/573001234567?text=Hola');
  });

  test('tildes, eñes, espacios, paréntesis y signos van codificados (UTF-8, el espacio como %20)', () => {
    const url = whatsAppUrl(NUMBER, '¿Señal? Guatapé (dom 29 nov) & más #1 + 50 %')!;
    const query = url.slice(url.indexOf('?text=') + '?text='.length);
    expect(query).toBe(
      '%C2%BFSe%C3%B1al%3F%20Guatap%C3%A9%20%28dom%2029%20nov%29%20%26%20m%C3%A1s%20%231%20%2B%2050%20%25',
    );
    // Nada que corte el enlace o se lea como otro parámetro.
    expect(query).not.toMatch(/[ ()&#+?!'*]/);
    expect(textOf(url)).toBe('¿Señal? Guatapé (dom 29 nov) & más #1 + 50 %');
  });

  test('sin número, o con uno que no sirve, no hay enlace (null)', () => {
    expect(whatsAppUrl(null, 'Hola')).toBeNull();
    expect(whatsAppUrl('', 'Hola')).toBeNull();
    expect(whatsAppUrl('3001234567', 'Hola')).toBeNull();
  });
});

describe('mensajes', () => {
  test('general, desde Perfil', () => {
    expect(generalHelpMessage()).toBe('Hola, Diverso. Necesito ayuda con la app.');
  });

  test('desde una reserva: código, plan y día de la salida en Bogotá', () => {
    expect(bookingHelpMessage(booking())).toBe(
      'Hola, Diverso. Necesito ayuda con mi reserva DIV-AB12CD34 (Fin de semana en Guatapé, dom 29 nov).',
    );
    // 30 nov 02:00 UTC = sáb 29 nov 21:00 en Bogotá (en Tokio ya es el domingo 30).
    expect(bookingHelpMessage(booking({ departureAt: new Date('2026-11-30T02:00:00Z') }))).toContain('(Fin de semana en Guatapé, dom 29 nov)');
  });

  test('sin salida congelada usa la fecha del plan; sin plan ni fecha queda solo el código', () => {
    expect(bookingHelpMessage(booking({ departureAt: null, planDate: localDate(2026, 12, 5) }))).toBe(
      'Hola, Diverso. Necesito ayuda con mi reserva DIV-AB12CD34 (Fin de semana en Guatapé, sáb 5 dic).',
    );
    expect(bookingHelpMessage(booking({ withPlan: null }))).toBe('Hola, Diverso. Necesito ayuda con mi reserva DIV-AB12CD34 (dom 29 nov).');
    expect(bookingHelpMessage(booking({ withPlan: null, departureAt: null }))).toBe('Hola, Diverso. Necesito ayuda con mi reserva DIV-AB12CD34.');
  });

  test('no lleva datos de la persona: ni su id, ni la referencia del pago, ni la agencia', () => {
    const text = bookingHelpMessage(booking());
    for (const data of ['viajera-ana-uuid', 'SIM-DIV-AB12CD34', 'EcoAndes', '@', '330']) expect(text).not.toContain(data);
  });

  test('el enlace de una reserva lleva el código en el texto', () => {
    const url = whatsAppUrl(NUMBER, bookingHelpMessage(booking()))!;
    expect(url.startsWith('https://wa.me/573001234567?text=')).toBe(true);
    expect(textOf(url)).toContain('DIV-AB12CD34');
  });

  test('eliminar la cuenta (T8): sin datos de la persona; con reembolsos rechazados, solo sus códigos', () => {
    expect(accountDeletionHelpMessage()).toBe('Hola, Diverso. Necesito ayuda para eliminar mi cuenta.');
    expect(accountDeletionHelpMessage([])).toBe('Hola, Diverso. Necesito ayuda para eliminar mi cuenta.');
    expect(accountDeletionHelpMessage(['DIV-RECH1'])).toBe(
      'Hola, Diverso. Quiero eliminar mi cuenta y tengo un reembolso rechazado (DIV-RECH1).',
    );
    expect(accountDeletionHelpMessage(['DIV-RECH1', 'DIV-RECH2'])).toBe(
      'Hola, Diverso. Quiero eliminar mi cuenta y tengo reembolsos rechazados (DIV-RECH1 y DIV-RECH2).',
    );
  });
});

describe('el número para leer', () => {
  test('displayPhone agrupa como el teléfono del perfil: «+57 300 123 4567»', () => {
    expect(displayPhone(NUMBER)).toBe('+57 300 123 4567');
    expect(displayPhone('+57 604 444 5555')).toBe('+57 604 444 5555');
  });

  test('si WhatsApp no abre, el aviso da el número para escribir a mano', () => {
    expect(chatFailedMessage(NUMBER)).toBe('No pudimos abrir WhatsApp. Escríbenos al +57 300 123 4567.');
  });
});
