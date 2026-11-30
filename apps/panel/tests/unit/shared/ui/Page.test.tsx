import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import Page, { DATA_WIDTH } from '@/shared/ui/Page';
import PageSkeleton from '@/shared/ui/PageSkeleton';

const content = <p>cuerpo</p>;
const maxWidthOf = (c: HTMLElement) => (c.querySelector('.mx-auto') as HTMLElement).style.maxWidth;

afterEach(cleanup);

describe('Pagina', () => {
  it('las pantallas de datos llenan el ancho: sin tope por debajo de 1920 px', () => {
    expect(DATA_WIDTH).toBe(1920);
    const { container } = render(<Page>{content}</Page>);
    expect(maxWidthOf(container)).toBe('1920px');
  });

  it('un formulario o texto de lectura pasa su propio ancho legible', () => {
    const { container } = render(<Page width={760}>{content}</Page>);
    expect(maxWidthOf(container)).toBe('760px');
  });

  it('el esqueleto de carga ocupa el mismo ancho que la pantalla (no salta al cargar)', () => {
    expect(maxWidthOf(render(<PageSkeleton />).container)).toBe('1920px');
    cleanup();
    expect(maxWidthOf(render(<PageSkeleton width={640} />).container)).toBe('640px');
  });
});
