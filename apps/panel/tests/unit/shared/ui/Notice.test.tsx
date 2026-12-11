import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import Notice from '@/shared/ui/Notice';
import { ICONS } from '@/shared/ui/icons';

const content = <span>Revisa tu RNT</span>;
const button = <button>Ver</button>;
const iconPath = (c: HTMLElement) => c.querySelector('svg path')?.getAttribute('d');

afterEach(cleanup);

describe('Aviso', () => {
  it('muestra el mensaje y pasa el rol que le den (nota, alerta…)', () => {
    render(<Notice role="note">{content}</Notice>);
    expect(screen.getByRole('note').textContent).toContain('Revisa tu RNT');
  });

  it.each([
    ['info', ICONS.info],
    ['warning', ICONS.warning],
    ['error', ICONS.warning],
  ] as const)('el tono «%s» lleva su ícono: una información no se dibuja como advertencia', (tone, expected) => {
    const { container } = render(<Notice tone={tone}>{content}</Notice>);
    expect(iconPath(container)).toBe(expected);
  });

  it.each([
    ['info', 'bg-surface-2', 'border-line'],
    ['warning', 'bg-warn-soft', 'text-warn'],
    ['error', 'bg-bad-soft', 'text-bad'],
  ] as const)('el tono «%s» se pinta con su fondo suave', (tone, ...classes) => {
    render(<Notice tone={tone} role="note">{content}</Notice>);
    for (const cls of classes) expect(screen.getByRole('note').classList.contains(cls)).toBe(true);
  });

  it('la acción aparece solo si se entrega', () => {
    render(<Notice>{content}</Notice>);
    expect(screen.queryByRole('button')).toBeNull();
    cleanup();
    render(<Notice action={button}>{content}</Notice>);
    expect(screen.getByRole('button', { name: 'Ver' })).toBeTruthy();
  });
});
