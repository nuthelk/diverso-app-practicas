import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RAIL_STORAGE_KEY, initRail, rail, readRailOpen, setRailOpen } from '@/shared/lib/rail';

/** Hace fallar el almacenamiento como en un navegador con las cookies bloqueadas. */
function breakStorage() {
  const broken = () => {
    throw new Error('bloqueado');
  };
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(broken);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(broken);
}

beforeEach(() => {
  localStorage.clear();
  rail.set({ open: false });
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('rail · clave y lectura', () => {
  it('la clave guardada en el dispositivo es «diverso-panel-rail»', () => {
    expect(RAIL_STORAGE_KEY).toBe('diverso-panel-rail');
  });

  it.each([
    ['open', true],
    ['closed', false],
    [null, false],
    ['', false],
    ['true', false],
    ['basura', false],
  ])('readRailOpen(%j) → %s', (stored, expected) => {
    expect(readRailOpen(stored)).toBe(expected);
  });
});

describe('rail · setRailOpen', () => {
  it('abrir cambia el estado y lo guarda en el dispositivo', () => {
    setRailOpen(true);
    expect(rail.get().open).toBe(true);
    expect(localStorage.getItem(RAIL_STORAGE_KEY)).toBe('open');
  });

  it('contraer cambia el estado y guarda que quedó cerrado', () => {
    setRailOpen(true);
    setRailOpen(false);
    expect(rail.get().open).toBe(false);
    expect(localStorage.getItem(RAIL_STORAGE_KEY)).toBe('closed');
  });

  it('avisa a quien escucha el store', () => {
    const listener = vi.fn();
    const stop = rail.subscribe(listener);
    setRailOpen(true);
    stop();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('sin almacenamiento el estado cambia igual, solo esta sesión', () => {
    breakStorage();
    expect(() => setRailOpen(true)).not.toThrow();
    expect(rail.get().open).toBe(true);
  });
});

describe('rail · initRail', () => {
  it('recupera lo guardado: abierto', () => {
    localStorage.setItem(RAIL_STORAGE_KEY, 'open');
    initRail();
    expect(rail.get().open).toBe(true);
  });

  it('recupera lo guardado: cerrado', () => {
    rail.set({ open: true });
    localStorage.setItem(RAIL_STORAGE_KEY, 'closed');
    initRail();
    expect(rail.get().open).toBe(false);
  });

  it('sin nada guardado arranca contraído', () => {
    rail.set({ open: true });
    initRail();
    expect(rail.get().open).toBe(false);
  });

  it('un valor desconocido se trata como contraído', () => {
    localStorage.setItem(RAIL_STORAGE_KEY, 'quizás');
    initRail();
    expect(rail.get().open).toBe(false);
  });

  it('con el almacenamiento bloqueado arranca contraído y no falla', () => {
    breakStorage();
    expect(() => initRail()).not.toThrow();
    expect(rail.get().open).toBe(false);
  });
});
