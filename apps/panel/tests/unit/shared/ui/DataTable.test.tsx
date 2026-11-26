import { afterEach, describe, expect, it } from 'vitest';
import type { ComponentProps } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import DataTable, { type Column } from '@/shared/ui/DataTable';
import Metric from '@/shared/ui/Metric';
import MetricsStrip from '@/shared/ui/MetricsStrip';

afterEach(cleanup);

type Row = { id: string; plan: string; travelers: number; sold: string };
const ROWS: Row[] = [
  { id: 'a', plan: 'Guatapé', travelers: 14, sold: '$ 2.310.000' },
  { id: 'b', plan: 'Río Claro', travelers: 0, sold: '$ 0' },
];
const COLUMNS = [
  { key: 'plan', title: 'Plan', primary: true },
  { key: 'travelers', title: 'Viajeros', num: true },
  { key: 'sold', title: 'Vendido', num: true },
];

// El componente es genérico en la fila; aquí las filas son `Row`.
const base = { caption: 'Salidas del período', columns: COLUMNS, rows: ROWS, rowKey: (f: Row) => f.id };
const table = (extra: Partial<ComponentProps<typeof DataTable<Row>>> = {}) => <DataTable<Row> {...base} {...extra} />;

describe('TablaDatos', () => {
  it('es una tabla con título accesible, cabeceras de columna y una fila por registro', () => {
    render(table());
    const t = screen.getByRole('table', { name: 'Salidas del período' });
    expect(within(t).getAllByRole('columnheader').map((h) => h.textContent?.trim())).toEqual(['Plan', 'Viajeros', 'Vendido']);
    expect(within(t).getAllByRole('row')).toHaveLength(3); // cabecera + 2
    expect(within(t).getByRole('cell', { name: 'Guatapé' })).toBeTruthy();
  });

  it('muestra los valores tal cual, también el cero', () => {
    render(table());
    expect(screen.getAllByRole('cell').map((c) => c.textContent?.trim())).toEqual(['Guatapé', '14', '$ 2.310.000', 'Río Claro', '0', '$ 0']);
  });

  it('cada celda lleva su título en data-th (así se arma la tarjeta en pantallas angostas) y la principal se marca', () => {
    render(table());
    const cells = screen.getAllByRole('cell');
    expect(cells.slice(0, 3).map((c) => c.getAttribute('data-th'))).toEqual(['Plan', 'Viajeros', 'Vendido']);
    expect(cells.map((c) => c.hasAttribute('data-principal'))).toEqual([true, false, false, true, false, false]);
  });

  it('las columnas numéricas se alinean con la clase num', () => {
    render(table());
    expect(screen.getByRole('columnheader', { name: 'Vendido' }).classList.contains('num')).toBe(true);
    expect(screen.getByRole('cell', { name: '14' }).classList.contains('num')).toBe(true);
    expect(screen.getByRole('columnheader', { name: 'Plan' }).classList.contains('num')).toBe(false);
  });

  it('una celda se puede dibujar a medida', () => {
    const cell = (row: Row, col: Column) =>
      col.key === 'plan' ? <button type="button">Ver {row.plan}</button> : <span>{String(row[col.key as keyof Row])}</span>;
    render(table({ cell }));
    expect(screen.getByRole('button', { name: 'Ver Guatapé' })).toBeTruthy();
  });

  it('sin filas muestra el estado vacío que entregue la pantalla, ocupando todas las columnas', () => {
    const { container } = render(table({ rows: [], empty: <span>No hay salidas en este período</span> }));
    expect(screen.getByText('No hay salidas en este período')).toBeTruthy();
    expect(container.querySelector('td[colspan="3"]')).toBeTruthy();
  });

  it('el pie (totales) va dentro de un tfoot', () => {
    const footer = (
      <tr>
        <th scope="row">Total</th>
        <td>14</td>
        <td>$ 2.310.000</td>
      </tr>
    );
    const { container } = render(table({ footer }));
    expect(container.querySelector('tfoot')?.textContent).toContain('Total');
  });

  it('su envoltura lleva .tabla-datos, la que activa la vista de tarjetas', () => {
    const { container } = render(table());
    expect(container.querySelector('.tabla-datos table.tabla')).toBeTruthy();
  });
});

describe('Metrica y FranjaMetricas', () => {
  const renderMetric = (props: Partial<ComponentProps<typeof Metric>>) =>
    render(<Metric label="Vendido" value="$ 2.310.000" {...props} />);

  it('muestra etiqueta (dt) y valor (dd); la nota de apoyo solo si hay', () => {
    const { container } = renderMetric({});
    expect(container.querySelector('dt')?.textContent).toBe('Vendido');
    expect(container.querySelector('dd')?.textContent).toContain('$ 2.310.000');
    expect(container.querySelector('dd')?.textContent).not.toContain('Comisión');
    cleanup();
    const withSub = renderMetric({ sub: 'Comisión incluida' });
    expect(withSub.container.querySelector('dd')?.textContent).toContain('Comisión incluida');
  });

  it('un cero real se muestra', () => {
    const { container } = renderMetric({ value: '0' });
    expect(container.querySelector('dd')?.textContent).toContain('0');
  });

  it('la principal va sobre el monte oscuro', () => {
    const { container } = renderMetric({ primary: true });
    const root = container.firstElementChild!;
    expect(root.classList.contains('monte')).toBe(true);
    expect(root.className).toContain('bg-bosque');
  });

  it('FranjaMetricas es una lista de definiciones que envuelve sus cifras', () => {
    const { container } = render(
      <MetricsStrip>
        <div className="tarjeta">
          <dt>Salidas</dt>
          <dd>9</dd>
        </div>
      </MetricsStrip>,
    );
    const dl = container.querySelector('dl.franja')!;
    expect(dl).toBeTruthy();
    expect(dl.textContent).toContain('Salidas');
  });

  it('FranjaMetricas acepta el número de columnas de escritorio', () => {
    const { container } = render(
      <MetricsStrip columns={4}>
        <div className="tarjeta"></div>
      </MetricsStrip>,
    );
    expect((container.querySelector('dl') as HTMLElement).style.getPropertyValue('--franja-columnas')).toBe('4');
  });
});
