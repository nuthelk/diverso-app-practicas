import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { text } from '@tests/fixtures';
import CancellationsPanel from '@/features/statistics/components/CancellationsPanel';
import NetRevenueChart from '@/features/statistics/components/NetRevenueChart';
import type { StatisticsView } from '@/features/statistics/model/statistics';

afterEach(cleanup);

const cancellations = (partial: Partial<StatisticsView['cancellations']> = {}): StatisticsView['cancellations'] => ({
  paid: 20,
  cancelled: 4,
  rate: 0.2,
  traveler: 3,
  departure: 1,
  unpaid: 2,
  refunds: { total: 1_200_000, approved: 2, pending: 1, rejected: 1 },
  previousRate: null,
  change: { trend: 'none', text: '—' },
  cancelledDepartures: [],
  ...partial,
});

describe('panel de cancelaciones', () => {
  it('nombra hasta tres salidas canceladas y cuenta las demás', () => {
    render(
      <CancellationsPanel
        cancellations={cancellations({
          cancelledDepartures: [
            { planTitle: 'Río Claro', date: '2026-09-13' },
            { planTitle: 'Guatapé', date: '2026-10-03' },
            { planTitle: 'Santa Fe', date: '2026-10-10' },
            { planTitle: 'Parapente', date: '2026-10-17' },
          ],
        })}
      />,
    );
    const section = screen.getByRole('region', { name: 'Cancelaciones' });
    expect(text(section)).toContain('Salidas canceladas: Río Claro, dom 13 sep; Guatapé, sáb 3 oct; Santa Fe, sáb 10 oct y 1 más.');
  });

  it('dos salidas se unen con «y»; los reembolsos dicen cada estado y las sin pagar van en plural', () => {
    render(
      <CancellationsPanel
        cancellations={cancellations({
          cancelledDepartures: [
            { planTitle: 'Río Claro', date: '2026-09-13' },
            { planTitle: 'Guatapé', date: '2026-10-03' },
          ],
        })}
      />,
    );
    const section = text(screen.getByRole('region', { name: 'Cancelaciones' }));
    expect(section).toContain('Salidas canceladas: Río Claro, dom 13 sep y Guatapé, sáb 3 oct.');
    expect(section).toContain('Reembolsos: $1,2 M · 2 aprobados, 1 pendiente, 1 rechazado.');
    expect(section).toContain('Aparte, 2 reservas vencieron o se cancelaron sin pagarse y no cuentan aquí.');
    expect(section).toContain('sin ventas antes');
  });

  it('canceladas sin reembolso lo dicen; sin reservas pagadas, no hay tasa', () => {
    render(<CancellationsPanel cancellations={cancellations({ refunds: { total: 0, approved: 0, pending: 0, rejected: 0 }, unpaid: 0 })} />);
    expect(text(screen.getByRole('region', { name: 'Cancelaciones' }))).toContain('Sin reembolsos.');
    cleanup();
    render(<CancellationsPanel cancellations={cancellations({ paid: 0, cancelled: 0, rate: null, traveler: 0, departure: 0, unpaid: 0 })} />);
    expect(screen.getByText('No hay reservas pagadas en este período.')).toBeTruthy();
    expect(screen.queryByTestId('cancellation-rate')).toBeNull();
  });
});

describe('gráfico de ingresos netos', () => {
  const bucket = (from: string, net: number, bookings: number) => ({
    from,
    to: from,
    label: from,
    spokenLabel: from,
    net,
    bookings,
    travelers: bookings,
  });

  it('sin ventas en el período anterior: sin línea de referencia, y lo dice', () => {
    render(
      <NetRevenueChart
        revenue={{ unit: 'month', buckets: [bucket('2026-10-01', 500_000, 1)], total: 500_000, previousTotal: 0, reference: 0 }}
      />,
    );
    const svg = screen.getByRole('img', { name: /^Gráfico de barras/ });
    expect(svg.querySelector('[data-reference]')).toBeNull();
    expect(svg.getAttribute('aria-label')).toContain('Sin ventas en el período anterior.');
    expect(screen.getByText('Sin ventas en el período anterior para comparar')).toBeTruthy();
  });

  it('sin reservas pagadas no dibuja barras vacías', () => {
    render(<NetRevenueChart revenue={{ unit: 'week', buckets: [bucket('2026-10-05', 0, 0)], total: 0, previousTotal: 0, reference: 0 }} />);
    expect(screen.getByRole('heading', { name: 'Ingresos netos por semana' })).toBeTruthy();
    expect(screen.getByText('No hubo reservas pagadas con viaje en este período.')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('una barra corta lleva su valor encima, no adentro', () => {
    render(
      <NetRevenueChart
        revenue={{
          unit: 'month',
          buckets: [bucket('2026-10-01', 10_000_000, 5), bucket('2026-11-01', 100_000, 1)],
          total: 10_100_000,
          previousTotal: 0,
          reference: 0,
        }}
      />,
    );
    const values = [...document.querySelectorAll('[data-bar-value]')];
    expect(values[0].getAttribute('class')).toBe('fill-on-primary');
    expect(values[1].getAttribute('class')).toBe('fill-ink');
  });
});
