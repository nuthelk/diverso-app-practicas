import { describe, expect, it } from 'vitest';
import { sale } from '@tests/fixtures';
import { methodLabel, methodShares, paymentMethodShares, walletShare } from '@/features/statistics/model/payment-methods';

describe('métodos de pago de las reservas pagadas', () => {
  const shares = paymentMethodShares([
    sale({ booking_id: 'a', metodo: 'tarjeta' }),
    sale({ booking_id: 'b', metodo: 'nequi' }),
    sale({ booking_id: 'c', metodo: 'tarjeta', booking_estado: 'completada' }),
    sale({ booking_id: 'd', metodo: 'pse' }),
    sale({ booking_id: 'e', metodo: null }),
    sale({ booking_id: 'f', metodo: 'daviplata', booking_estado: 'cancelada' }),
    sale({ booking_id: 'g', metodo: null, booking_estado: 'pendiente_pago', pago_estado: null }),
    sale({ booking_id: 'a', metodo: 'tarjeta' }),
  ]);

  it('cuántas y qué parte de las pagadas usó cada método, de más a menos; sin dato al final', () => {
    expect(shares).toEqual([
      { method: 'tarjeta', label: 'Tarjeta', count: 2, share: 0.4 },
      { method: 'nequi', label: 'Nequi', count: 1, share: 0.2 },
      { method: 'pse', label: 'PSE', count: 1, share: 0.2 },
      { method: null, label: 'Sin dato', count: 1, share: 0.2 },
    ]);
  });

  it('un método desconocido se muestra tal cual', () => {
    expect(paymentMethodShares([sale({ booking_id: 'a', metodo: 'bancolombia' })])[0].label).toBe('bancolombia');
  });

  it('sin reservas pagadas no hay métodos', () => {
    expect(paymentMethodShares([sale({ booking_id: 'a', booking_estado: 'cancelada' })])).toEqual([]);
  });
});

describe('billeteras del celular', () => {
  it('Nequi y Daviplata juntas', () => {
    const shares = paymentMethodShares([
      sale({ booking_id: 'a', metodo: 'nequi' }),
      sale({ booking_id: 'b', metodo: 'daviplata' }),
      sale({ booking_id: 'c', metodo: 'tarjeta' }),
      sale({ booking_id: 'd', metodo: 'tarjeta' }),
    ]);
    expect(walletShare(shares)).toBe(0.5);
    expect(walletShare([])).toBe(0);
  });
});

describe('métodos de una lista de pagos ya filtrada', () => {
  it('cuenta cada método tal cual llega, de más a menos; el que falta va como «Sin dato» tras los demás de su cantidad', () => {
    expect(methodShares(['nequi', 'tarjeta', 'nequi', null, undefined])).toEqual([
      { method: 'nequi', label: 'Nequi', count: 2, share: 0.4 },
      { method: null, label: 'Sin dato', count: 2, share: 0.4 },
      { method: 'tarjeta', label: 'Tarjeta', count: 1, share: 0.2 },
    ]);
  });

  it('sin pagos no hay métodos', () => {
    expect(methodShares([])).toEqual([]);
  });
});

describe('nombre de un método', () => {
  it('los del enum con su nombre, uno desconocido tal cual y el que falta «Sin dato»', () => {
    expect(['tarjeta', 'nequi', 'pse', 'daviplata', 'bancolombia', null].map(methodLabel)).toEqual([
      'Tarjeta',
      'Nequi',
      'PSE',
      'Daviplata',
      'bancolombia',
      'Sin dato',
    ]);
  });
});
