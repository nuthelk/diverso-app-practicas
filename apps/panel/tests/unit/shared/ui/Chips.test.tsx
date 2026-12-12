import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Chips from '@/shared/ui/Chips';
import SegmentedControl from '@/shared/ui/SegmentedControl';

afterEach(cleanup);

const OPTIONS = [
  { value: 'prox', label: 'Próximas', count: 12 },
  { value: 'sal', label: 'Ya salieron', count: 0 },
  { value: 'todas', label: 'Todas' },
];

describe('Chips', () => {
  const renderControl = (value = 'prox') => {
    const onChange = vi.fn();
    render(<Chips options={OPTIONS} value={value} onChange={onChange} label="Qué salidas ver" />);
    return onChange;
  };

  it('es un grupo con nombre y un botón por opción', () => {
    renderControl();
    const group = screen.getByRole('group', { name: 'Qué salidas ver' });
    expect(group.querySelectorAll('button')).toHaveLength(3);
  });

  it('solo la opción elegida tiene aria-pressed="true" y se anuncia con su cantidad', () => {
    renderControl('sal');
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
    expect(screen.getByRole('button', { name: 'Próximas 12' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ya salieron 0' })).toBeTruthy(); // un cero real se muestra
    expect(screen.getByRole('button', { name: 'Todas' })).toBeTruthy(); // sin cantidad no inventa una
  });

  it('el clic avisa el valor elegido y no cambia solo (el padre decide)', async () => {
    const onChange = renderControl();
    await fireEvent.click(screen.getByRole('button', { name: 'Todas' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('todas');
    expect(screen.getByRole('button', { name: 'Próximas 12' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('es una pista segmentada (.seg); con size="sm" lleva la versión baja', () => {
    renderControl();
    const group = screen.getByRole('group', { name: 'Qué salidas ver' });
    expect(group.classList.contains('seg')).toBe(true);
    expect(group.classList.contains('seg-sm')).toBe(false);
    cleanup();
    render(<Chips options={OPTIONS} value="prox" onChange={() => {}} label="Qué salidas ver" size="sm" />);
    expect(screen.getByRole('group', { name: 'Qué salidas ver' }).classList.contains('seg-sm')).toBe(true);
  });
});

describe('Segmentado (radio group)', () => {
  const THEMES = [
    { value: 'system', label: 'Sistema' },
    { value: 'light', label: 'Claro' },
    { value: 'dark', label: 'Oscuro' },
  ];
  const renderControl = (value = 'system') => {
    const onChange = vi.fn();
    render(<SegmentedControl options={THEMES} value={value} onChange={onChange} label="Tema" />);
    return onChange;
  };

  it('es un radiogroup con nombre y tres radios; solo el elegido está marcado y es tabulable', () => {
    renderControl('light');
    expect(screen.getByRole('radiogroup', { name: 'Tema' })).toBeTruthy();
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.textContent?.trim())).toEqual(['Sistema', 'Claro', 'Oscuro']);
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false']);
    expect(radios.map((r) => r.tabIndex)).toEqual([-1, 0, -1]);
  });

  it('el clic elige', async () => {
    const onChange = renderControl();
    await fireEvent.click(screen.getByRole('radio', { name: 'Oscuro' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('dark');
  });

  it('es una pista segmentada (.seg); con size="sm" lleva la versión baja', () => {
    renderControl();
    const group = screen.getByRole('radiogroup', { name: 'Tema' });
    expect(group.classList.contains('seg')).toBe(true);
    expect(group.classList.contains('seg-sm')).toBe(false);
    cleanup();
    render(<SegmentedControl options={THEMES} value="system" onChange={() => {}} label="Tema" size="sm" />);
    expect(screen.getByRole('radiogroup', { name: 'Tema' }).classList.contains('seg-sm')).toBe(true);
  });

  it('las flechas eligen la vecina, con vuelta al principio y al final, y le pasan el foco', async () => {
    const onChange = renderControl('dark');
    const [system, light, dark] = screen.getAllByRole('radio');
    await fireEvent.keyDown(dark, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('system');
    expect(document.activeElement).toBe(system);
    await fireEvent.keyDown(dark, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith('light');
    expect(document.activeElement).toBe(light);
    await fireEvent.keyDown(dark, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith('light');
    await fireEvent.keyDown(system, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith('dark');
  });
});
