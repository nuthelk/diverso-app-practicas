import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import ActionItems from '@/features/overview/components/ActionItems';

afterEach(cleanup);

describe('ActionItems', () => {
  it('sin avisos, «Todo al día» lleva el check con el color de éxito', () => {
    const { container } = render(<ActionItems notices={[]} />);
    const clear = container.querySelector('[data-all-clear]') as HTMLElement;
    expect(clear.textContent).toContain('Todo al día');
    expect(clear.querySelector('svg')!.getAttribute('class')).toContain('text-ok');
  });
});
