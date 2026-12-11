import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { payoutAccountSummary } from '@tests/fixtures';

vi.mock('@/features/admin/api/advances.api', () => ({ paidAdvances: vi.fn() }));
vi.mock('@/features/settlements/api/settlements.api', () => ({ payoutAccountSummaries: vi.fn() }));

import { paidAdvances } from '@/features/admin/api/advances.api';
import { useAgencyAdvances } from '@/features/admin/hooks/useAgencyAdvances';
import { payoutAccountSummaries } from '@/features/settlements/api/settlements.api';
import { refreshAll } from '@/shared/lib/useLiveRefresh';

const advances = vi.mocked(paidAdvances);
const accounts = vi.mocked(payoutAccountSummaries);

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('useAgencyAdvances', () => {
  it('trae las cuentas para dispersiones y lo anticipado, y lo ofrece por agencia', async () => {
    accounts.mockResolvedValue([payoutAccountSummary({ agency_id: 'ag-1' })]);
    advances.mockResolvedValue([
      { agencyId: 'ag-1', amount: 1_000_000 },
      { agencyId: 'ag-1', amount: 200_000 },
    ]);
    const { result } = renderHook(() => useAgencyAdvances());
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.accountOf('ag-1')?.agency_id).toBe('ag-1');
    expect(result.current.accountOf('ag-2')).toBeUndefined();
    expect(result.current.advancedTo('ag-1')).toBe(1_200_000);
    expect(result.current.advancedTo('ag-2')).toBe(0);
    expect(result.current.error).toBe('');
  });

  it('si falla dice el error y «reload» vuelve a pedirlo', async () => {
    accounts.mockRejectedValueOnce(new Error('sin permisos'));
    advances.mockResolvedValue([]);
    const { result } = renderHook(() => useAgencyAdvances());
    await waitFor(() => expect(result.current.error).toBe('sin permisos'));
    expect(result.current.loading).toBe(false);

    accounts.mockResolvedValue([payoutAccountSummary({ agency_id: 'ag-1' })]);
    act(() => {
      result.current.reload();
    });
    await waitFor(() => expect(result.current.accountOf('ag-1')).toBeTruthy());
    expect(result.current.error).toBe('');
  });

  it('«Actualizar datos» lo vuelve a leer sin mostrar la carga; si falla, se queda con lo que tenía', async () => {
    accounts.mockResolvedValue([]);
    advances.mockResolvedValue([{ agencyId: 'ag-1', amount: 100 }]);
    const { result } = renderHook(() => useAgencyAdvances());
    await waitFor(() => expect(result.current.advancedTo('ag-1')).toBe(100));

    advances.mockResolvedValue([{ agencyId: 'ag-1', amount: 300 }]);
    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 0 });
    });
    expect(result.current.advancedTo('ag-1')).toBe(300);
    expect(result.current.loading).toBe(false);

    advances.mockRejectedValue(new Error('sin red'));
    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 1 });
    });
    expect(result.current.advancedTo('ag-1')).toBe(300);
    expect(result.current.error).toBe('');
  });
});
