import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import Metric from '@/shared/ui/Metric';

afterEach(cleanup);

// La cifra es el único `span.figure` de la tarjeta; su clase de tinta dice de qué lado de la plata está.
function figure(tone?: 'neutral' | 'accent' | 'warning' | 'ok', primary = false): HTMLElement {
  const { container } = render(
    <dl>
      <Metric label="Dispersado" value="$ 1.200.000" tone={tone} primary={primary} />
    </dl>,
  );
  return container.querySelector('.figure') as HTMLElement;
}

describe('Metric', () => {
  it('el tono «ok» usa el token de éxito, no el del acento', () => {
    const el = figure('ok');
    expect(el.className).toContain('text-ok');
    expect(el.className).not.toContain('text-fern');
  });

  it('el tono «accent» conserva el color del acento', () => {
    const el = figure('accent');
    expect(el.className).toContain('text-fern');
    expect(el.className).not.toContain('text-ok');
  });

  it('el tono «warning» y el neutro no cambian', () => {
    expect(figure('warning').className).toContain('text-sandbox-ink');
    const neutral = figure();
    expect(neutral.className).not.toMatch(/text-(ok|fern|sandbox-ink)/);
  });

  it('sobre el monte oscuro (primary) el tono no tiñe la cifra', () => {
    expect(figure('ok', true).className).not.toMatch(/text-(ok|fern)/);
  });
});
