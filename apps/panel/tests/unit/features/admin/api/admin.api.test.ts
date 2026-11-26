import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recorded, reset } from '@tests/fake-supabase';
import {
  bloquearAnticipo,
  ejecutarLiquidacion,
  generarAnticipos,
  generarLiquidaciones,
} from '@/features/admin/api/admin.api';

vi.mock('@/shared/api/supabase', () => import('@tests/fake-supabase'));

beforeEach(reset);

describe('dispersión de prueba (admin)', () => {
  it('generarLiquidaciones pide la semana elegida', async () => {
    recorded.rpcResponse = {
      data: { periodo_inicio: '2026-02-02', periodo_fin: '2026-02-08', liquidaciones: 2, items: 5 },
      error: null,
    };
    const r = await generarLiquidaciones('2026-02-02');
    expect(recorded.rpc).toEqual([['generar_liquidaciones', { p_semana: '2026-02-02' }]]);
    expect(r.liquidaciones).toBe(2);
  });

  it('generarAnticipos y ejecutarLiquidacion llaman a sus funciones', async () => {
    recorded.rpcResponse = { data: { liquidaciones: 1, items: 3 }, error: null };
    expect(await generarAnticipos()).toEqual({ liquidaciones: 1, items: 3 });
    recorded.rpcResponse = { data: { referencia_prueba: 'PRUEBA-20260209-ABC' }, error: null };
    expect((await ejecutarLiquidacion('liq-1')).referencia_prueba).toBe('PRUEBA-20260209-ABC');
    expect(recorded.rpc).toEqual([
      ['generar_anticipos', undefined],
      ['ejecutar_liquidacion', { p_id: 'liq-1' }],
    ]);
  });

  it('un error de la función se propaga para mostrarlo', async () => {
    recorded.rpcResponse = { data: null, error: new Error('SEMANA_NO_TERMINADA') };
    await expect(generarLiquidaciones('2026-02-09')).rejects.toThrow('SEMANA_NO_TERMINADA');
  });

  it('bloquear y desbloquear el anticipo actualiza la agencia', async () => {
    await bloquearAnticipo('ag-1', true);
    expect(recorded.table).toBe('agencies');
    expect(recorded.update).toEqual({ anticipo_bloqueado: true });
    expect(recorded.eq).toEqual([['id', 'ag-1']]);
    await bloquearAnticipo('ag-1', false);
    expect(recorded.update).toEqual({ anticipo_bloqueado: false });
  });
});
