import { describe, expect, it } from 'vitest';
import {
  verificationNotice,
  agencyCounts,
  filterAgencies,
  needsAttention,
  validityText,
} from '@/features/agencies/model/verification';
import { agency, TODAY } from '@tests/fixtures';

const list = [
  agency({ id: 'v', nombre: 'Verde Vigente' }),
  agency({
    id: 'p',
    nombre: 'Pendiente Plan',
    estado_verificacion: 'pendiente',
    rnt_vigente_hasta: null,
    numero_rnt: '555',
  }),
  agency({ id: 'x', nombre: 'Por Vencer', rnt_vigente_hasta: '2026-11-04', ciudad: 'Jardín' }),
  agency({ id: 'r', nombre: 'Rechazada Ltda', estado_verificacion: 'rechazado', rnt_vigente_hasta: null }),
  agency({ id: 's', nombre: 'Sin Vigencia', rnt_vigente_hasta: null }),
  agency({ id: 'o', nombre: 'Ya Vencida', rnt_vigente_hasta: '2026-10-20' }),
];

const ids = (a: typeof list) => a.map((x) => x.id);

describe('requiereAtencion', () => {
  it('solo las verificadas con RNT no vigente', () => {
    expect(list.filter((a) => needsAttention(a, TODAY)).map((a) => a.id)).toEqual(['x', 's', 'o']);
  });
});

describe('conteosAgencias', () => {
  it('cuenta cada cola', () => {
    expect(agencyCounts(list, TODAY)).toEqual({
      pending: 1,
      attention: 3,
      verified: 4,
      rejected: 1,
      all: 6,
    });
  });

  it('sin agencias todo es cero', () => {
    expect(agencyCounts([], TODAY)).toEqual({
      pending: 0,
      attention: 0,
      verified: 0,
      rejected: 0,
      all: 0,
    });
  });
});

describe('filtrarAgencias', () => {
  it.each([
    ['pending', ['p']],
    ['attention', ['x', 's', 'o']],
    ['verified', ['v', 'x', 's', 'o']],
    ['rejected', ['r']],
    ['all', ['v', 'p', 'x', 'r', 's', 'o']],
  ] as const)('cola %s', (filter, expected) => {
    expect(ids(filterAgencies(list, filter, '', TODAY))).toEqual(expected);
  });

  it('busca por nombre, RNT o ciudad sin distinguir mayúsculas ni espacios de borde', () => {
    expect(ids(filterAgencies(list, 'all', '  JARDÍN ', TODAY))).toEqual(['x']);
    expect(ids(filterAgencies(list, 'all', '555', TODAY))).toEqual(['p']);
    expect(ids(filterAgencies(list, 'all', 'rechazada', TODAY))).toEqual(['r']);
    expect(ids(filterAgencies(list, 'all', 'zzz', TODAY))).toEqual([]);
  });

  it('la búsqueda se combina con la cola', () => {
    expect(ids(filterAgencies(list, 'pending', 'verde', TODAY))).toEqual([]);
  });
});

describe('avisoVerificacion · RNT por vencer', () => {
  it('el día del vencimiento dice «vence hoy», no «en 0 días»', () => {
    const notice = verificationNotice(agency({ rnt_vigente_hasta: '2026-10-25' }), TODAY);
    expect(notice).toEqual({
      tone: 'warning',
      text: 'Tu RNT vence hoy. Renuévalo hoy mismo para no dejar de vender.',
    });
  });

  it('con un día de margen, singular; con más, plural', () => {
    expect(verificationNotice(agency({ rnt_vigente_hasta: '2026-10-26' }), TODAY)!.text).toBe(
      'Tu RNT vence el 26 de octubre de 2026 (en 1 día). Renuévalo a tiempo para no dejar de vender.',
    );
    expect(verificationNotice(agency({ rnt_vigente_hasta: '2026-11-14' }), TODAY)!.text).toBe(
      'Tu RNT vence el 14 de noviembre de 2026 (en 20 días). Renuévalo a tiempo para no dejar de vender.',
    );
  });
});

describe('textoVigencia', () => {
  it('vencida: días en singular y plural', () => {
    expect(validityText(agency({ rnt_vigente_hasta: '2026-10-24' }), TODAY)).toEqual({
      text: 'RNT vencido hace 1 día',
      className: 'text-heliconia',
    });
    expect(validityText(agency({ rnt_vigente_hasta: '2026-10-20' }), TODAY).text).toBe(
      'RNT vencido hace 5 días',
    );
  });

  it('por vencer: hoy, 1 día y varios', () => {
    expect(validityText(agency({ rnt_vigente_hasta: '2026-10-25' }), TODAY)).toEqual({
      text: 'RNT vence hoy',
      className: 'text-prueba-ink',
    });
    expect(validityText(agency({ rnt_vigente_hasta: '2026-10-26' }), TODAY).text).toBe(
      'RNT vence en 1 día',
    );
    expect(validityText(agency({ rnt_vigente_hasta: '2026-11-04' }), TODAY).text).toBe(
      'RNT vence en 10 días',
    );
  });

  it('sin vigencia registrada', () => {
    expect(validityText(agency({ rnt_vigente_hasta: null }), TODAY)).toEqual({
      text: 'Sin vigencia registrada',
      className: 'text-tinta-2',
    });
  });

  it('vigente: fecha en texto', () => {
    expect(validityText(agency({ rnt_vigente_hasta: '2027-03-31' }), TODAY)).toEqual({
      text: 'RNT vigente hasta el 31 de marzo de 2027',
      className: 'text-helecho',
    });
  });
});
