import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import ChangeText from '@/features/statistics/components/ChangeText';

afterEach(cleanup);

// El primer `span` con `font-bold` lleva la tinta del cambio (bueno: éxito; malo: bad; sin movimiento: neutra).
function tone(trend: 'up' | 'down' | 'flat' | 'none', goodWhen?: 'up' | 'down'): string {
  const { container } = render(<ChangeText change={{ trend, text: '+12 %' }} before="antes $39,1 M" goodWhen={goodWhen} />);
  return (container.querySelector('.font-bold') as HTMLElement).className;
}

describe('ChangeText', () => {
  it('un cambio en la dirección buena usa el color de éxito', () => {
    expect(tone('up')).toContain('text-ok');
    expect(tone('down', 'down')).toContain('text-ok');
    expect(tone('up')).not.toContain('text-primary');
  });

  it('un cambio en la dirección mala sigue en bad', () => {
    expect(tone('down')).toContain('text-bad');
    expect(tone('up', 'down')).toContain('text-bad');
  });

  it('sin movimiento queda en tinta secundaria', () => {
    expect(tone('flat')).toContain('text-ink-2');
    expect(tone('none')).toContain('text-ink-2');
  });
});
