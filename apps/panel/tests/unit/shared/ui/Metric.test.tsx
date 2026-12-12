import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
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
    expect(el.className).not.toContain('text-primary');
  });

  it('el tono «accent» conserva el color del acento', () => {
    const el = figure('accent');
    expect(el.className).toContain('text-primary');
    expect(el.className).not.toContain('text-ok');
  });

  it('el tono «warning» y el neutro no cambian', () => {
    expect(figure('warning').className).toContain('text-warn');
    const neutral = figure();
    expect(neutral.className).not.toMatch(/text-(ok|primary|warn)/);
  });

  it('sobre el monte oscuro (primary) el tono no tiñe la cifra', () => {
    expect(figure('ok', true).className).not.toMatch(/text-(ok|primary)/);
  });
});

describe('Metric · cifra, variación y tendencia', () => {
  const renderMetric = (props: Partial<Parameters<typeof Metric>[0]> = {}) =>
    render(
      <dl>
        <Metric label="Ventas pagadas" value="$ 9.504.000" {...props} />
      </dl>,
    );

  it('el signo de pesos va aparte, más pequeño, y el texto de la cifra no cambia', () => {
    const { container } = renderMetric();
    expect(container.querySelector('.figure')?.textContent).toBe('$ 9.504.000');
    expect(container.querySelector('.figure span')?.textContent).toBe('$');
  });

  it('un valor sin pesos (una cantidad, un porcentaje) se dibuja entero', () => {
    const { container } = renderMetric({ value: '46' });
    expect(container.querySelector('.figure')?.textContent).toBe('46');
    expect(container.querySelector('.figure span')).toBeNull();
  });

  it('la variación que sube se dice con palabras y va en verde', () => {
    renderMetric({ delta: '18 %', sub: 'vs. período anterior' });
    const delta = screen.getByText(/Subió/).closest('b')!;
    expect(delta.textContent).toBe('Subió 18 %');
    expect(delta.className).toContain('text-ok');
    expect(screen.getByText('vs. período anterior')).toBeTruthy();
  });

  it('la que baja se dice con palabras y va en rojo', () => {
    renderMetric({ delta: '3 pts', direction: 'down' });
    const delta = screen.getByText(/Bajó/).closest('b')!;
    expect(delta.textContent).toBe('Bajó 3 pts');
    expect(delta.className).toContain('text-bad');
  });

  it('sin variación no inventa una (ni ícono ni texto de sentido)', () => {
    const { container } = renderMetric({ sub: 'Neto de comisión (10 %)' });
    expect(container.querySelector('b')).toBeNull();
    expect(container.textContent).not.toMatch(/Subió|Bajó/);
  });

  it('la tendencia dibuja la línea decorativa dentro de la cifra; sin serie no hay línea', () => {
    const { container } = renderMetric({ trend: [4, 5, 4, 6, 5, 7] });
    expect(container.querySelector('dd svg[aria-hidden="true"][preserveAspectRatio="none"]')).toBeTruthy();
    cleanup();
    expect(renderMetric().container.querySelector('dd svg')).toBeNull();
  });
});

describe('variación y nota', () => {
  it('quedan separadas por un espacio también en el texto (no «18 %vs. período anterior»)', () => {
    const { container } = render(
      <dl>
        <Metric label="Ventas pagadas" value="$ 9.504.000" delta="18 %" sub="vs. período anterior" />
      </dl>,
    );
    expect(container.textContent).toContain('18 % vs. período anterior');
  });
});
