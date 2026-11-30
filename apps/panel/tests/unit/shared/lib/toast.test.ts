import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { notify, toast } from '@/shared/lib/toast';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  toast.set({ message: '' });
});

describe('notify', () => {
  it('muestra el mensaje y lo borra solo a los 3,2 s', () => {
    notify('Plan guardado.');
    expect(toast.get().message).toBe('Plan guardado.');
    vi.advanceTimersByTime(3199);
    expect(toast.get().message).toBe('Plan guardado.');
    vi.advanceTimersByTime(1);
    expect(toast.get().message).toBe('');
  });

  it('un mensaje largo puede quedarse más tiempo para alcanzar a leerlo', () => {
    notify('Salida cancelada. 2 reembolsos de prueba aprobados. 1 quedó pendiente: reintenta desde Fechas y cupos.', 8000);
    vi.advanceTimersByTime(7999);
    expect(toast.get().message).toContain('Salida cancelada.');
    vi.advanceTimersByTime(1);
    expect(toast.get().message).toBe('');
  });

  it('un mensaje nuevo reemplaza al anterior y reinicia la cuenta', () => {
    notify('Uno.', 8000);
    vi.advanceTimersByTime(5000);
    notify('Dos.');
    vi.advanceTimersByTime(3199);
    expect(toast.get().message).toBe('Dos.');
    vi.advanceTimersByTime(1);
    expect(toast.get().message).toBe('');
  });
});
