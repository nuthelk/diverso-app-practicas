import { describe, expect, it } from 'vitest';
import {
  avisoVerificacion,
  conteosAgencias,
  filtrarAgencias,
  requiereAtencion,
  textoVigencia,
} from '@/features/agencias/model/verificacion';
import { agency, TODAY } from '@tests/fixtures';

const lista = [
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

const ids = (a: typeof lista) => a.map((x) => x.id);

describe('requiereAtencion', () => {
  it('solo las verificadas con RNT no vigente', () => {
    expect(lista.filter((a) => requiereAtencion(a, TODAY)).map((a) => a.id)).toEqual(['x', 's', 'o']);
  });
});

describe('conteosAgencias', () => {
  it('cuenta cada cola', () => {
    expect(conteosAgencias(lista, TODAY)).toEqual({
      pendientes: 1,
      atencion: 3,
      verificadas: 4,
      rechazadas: 1,
      todas: 6,
    });
  });

  it('sin agencias todo es cero', () => {
    expect(conteosAgencias([], TODAY)).toEqual({
      pendientes: 0,
      atencion: 0,
      verificadas: 0,
      rechazadas: 0,
      todas: 0,
    });
  });
});

describe('filtrarAgencias', () => {
  it.each([
    ['pendientes', ['p']],
    ['atencion', ['x', 's', 'o']],
    ['verificadas', ['v', 'x', 's', 'o']],
    ['rechazadas', ['r']],
    ['todas', ['v', 'p', 'x', 'r', 's', 'o']],
  ] as const)('cola %s', (filtro, esperado) => {
    expect(ids(filtrarAgencias(lista, filtro, '', TODAY))).toEqual(esperado);
  });

  it('busca por nombre, RNT o ciudad sin distinguir mayúsculas ni espacios de borde', () => {
    expect(ids(filtrarAgencias(lista, 'todas', '  JARDÍN ', TODAY))).toEqual(['x']);
    expect(ids(filtrarAgencias(lista, 'todas', '555', TODAY))).toEqual(['p']);
    expect(ids(filtrarAgencias(lista, 'todas', 'rechazada', TODAY))).toEqual(['r']);
    expect(ids(filtrarAgencias(lista, 'todas', 'zzz', TODAY))).toEqual([]);
  });

  it('la búsqueda se combina con la cola', () => {
    expect(ids(filtrarAgencias(lista, 'pendientes', 'verde', TODAY))).toEqual([]);
  });
});

describe('avisoVerificacion · RNT por vencer', () => {
  it('el día del vencimiento dice «vence hoy», no «en 0 días»', () => {
    const aviso = avisoVerificacion(agency({ rnt_vigente_hasta: '2026-10-25' }), TODAY);
    expect(aviso).toEqual({
      tono: 'warning',
      texto: 'Tu RNT vence hoy. Renuévalo hoy mismo para no dejar de vender.',
    });
  });

  it('con un día de margen, singular; con más, plural', () => {
    expect(avisoVerificacion(agency({ rnt_vigente_hasta: '2026-10-26' }), TODAY)!.texto).toBe(
      'Tu RNT vence el 26 de octubre de 2026 (en 1 día). Renuévalo a tiempo para no dejar de vender.',
    );
    expect(avisoVerificacion(agency({ rnt_vigente_hasta: '2026-11-14' }), TODAY)!.texto).toBe(
      'Tu RNT vence el 14 de noviembre de 2026 (en 20 días). Renuévalo a tiempo para no dejar de vender.',
    );
  });
});

describe('textoVigencia', () => {
  it('vencida: días en singular y plural', () => {
    expect(textoVigencia(agency({ rnt_vigente_hasta: '2026-10-24' }), TODAY)).toEqual({
      texto: 'RNT vencido hace 1 día',
      clase: 'text-heliconia',
    });
    expect(textoVigencia(agency({ rnt_vigente_hasta: '2026-10-20' }), TODAY).texto).toBe(
      'RNT vencido hace 5 días',
    );
  });

  it('por vencer: hoy, 1 día y varios', () => {
    expect(textoVigencia(agency({ rnt_vigente_hasta: '2026-10-25' }), TODAY)).toEqual({
      texto: 'RNT vence hoy',
      clase: 'text-prueba-ink',
    });
    expect(textoVigencia(agency({ rnt_vigente_hasta: '2026-10-26' }), TODAY).texto).toBe(
      'RNT vence en 1 día',
    );
    expect(textoVigencia(agency({ rnt_vigente_hasta: '2026-11-04' }), TODAY).texto).toBe(
      'RNT vence en 10 días',
    );
  });

  it('sin vigencia registrada', () => {
    expect(textoVigencia(agency({ rnt_vigente_hasta: null }), TODAY)).toEqual({
      texto: 'Sin vigencia registrada',
      clase: 'text-tinta-2',
    });
  });

  it('vigente: fecha en texto', () => {
    expect(textoVigencia(agency({ rnt_vigente_hasta: '2027-03-31' }), TODAY)).toEqual({
      texto: 'RNT vigente hasta el 31 de marzo de 2027',
      clase: 'text-helecho',
    });
  });
});
