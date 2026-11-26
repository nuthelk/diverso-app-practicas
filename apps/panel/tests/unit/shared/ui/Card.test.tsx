import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import Card from '@/shared/ui/Card';

const content = <p>cuerpo</p>;
const link = <a href="#/ventas">Ver todo</a>;

afterEach(cleanup);

describe('Tarjeta', () => {
  it('con título es una región nombrada por su h2 y muestra la descripción', () => {
    render(
      <Card title="Este mes" description="Por fecha de viaje">
        {content}
      </Card>,
    );
    const region = screen.getByRole('region', { name: 'Este mes' });
    expect(region.querySelector('h2')?.textContent).toBe('Este mes');
    expect(region.textContent).toContain('Por fecha de viaje');
    expect(region.textContent).toContain('cuerpo');
  });

  it('sin título se nombra con `etiqueta` y no inventa un encabezado', () => {
    render(<Card label="Totales">{content}</Card>);
    const region = screen.getByRole('region', { name: 'Totales' });
    expect(region.querySelector('h2')).toBeNull();
  });

  it('la acción va junto al título; sin título no se dibuja', () => {
    render(
      <Card title="Este mes" action={link}>
        {content}
      </Card>,
    );
    expect(screen.getByRole('link', { name: 'Ver todo' })).toBeTruthy();
    cleanup();
    render(
      <Card label="Totales" action={link}>
        {content}
      </Card>,
    );
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('dos tarjetas con título no comparten el id de su encabezado', () => {
    render(<Card title="Uno">{content}</Card>);
    render(<Card title="Dos">{content}</Card>);
    const ids = screen.getAllByRole('heading', { level: 2 }).map((h) => h.id);
    expect(new Set(ids).size).toBe(2);
    expect(screen.getByRole('region', { name: 'Dos' })).toBeTruthy();
  });
});
