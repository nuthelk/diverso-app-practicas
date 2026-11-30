import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import StatusPill from '@/shared/ui/StatusPill';

function renderPill(status: string): HTMLElement {
  const { container } = render(<StatusPill status={status} />);
  return container.querySelector('span') as HTMLElement;
}

describe('StatusPill', () => {
  it.each([
    ['verificado', 'Verificada', 'pill-ok'],
    ['rechazado', 'Rechazada', 'pill-error'],
    ['pendiente', 'Pendiente', 'pill-warning'],
    ['en_verificacion', 'En verificación', 'pill-warning'],
    ['confirmada', 'Confirmada', 'pill-ok'],
    ['pendiente_pago', 'Pendiente', 'pill-warning'],
    ['cancelada', 'Cancelada', 'pill-error'],
    ['completada', 'Completada', 'pill-neutral'],
    ['publicado', 'Publicado', 'pill-ok'],
    ['borrador', 'Borrador', 'pill-neutral'],
    ['aprobado', 'Aprobado', 'pill-ok'],
    ['reembolsado', 'Reembolsado', 'pill-neutral'],
    ['pagada_prueba', 'Pagada (prueba)', 'pill-ok'],
    ['anulada', 'Anulada', 'pill-neutral'],
    ['compensada', 'Compensada', 'pill-neutral'],
    ['sin_saldo', 'Sin saldo', 'pill-neutral'],
    ['valid', 'RNT vigente', 'pill-ok'],
    ['expiring', 'RNT por vencer', 'pill-warning'],
    ['expired', 'RNT vencido', 'pill-error'],
    ['missing', 'Sin vigencia', 'pill-error'],
  ])('«%s» se muestra como «%s» con su color', (status, text, color) => {
    const el = renderPill(status);
    expect(el.textContent?.trim()).toBe(text);
    expect(el.className).toContain(color);
  });

  it('un estado desconocido se muestra tal cual en tono neutro', () => {
    const el = renderPill('en_revision');
    expect(el.textContent?.trim()).toBe('en_revision');
    expect(el.className).toContain('pill-neutral');
  });
});
