import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import PageHeader from '@/shared/ui/PageHeader';

afterEach(cleanup);

describe('PageHeader', () => {
  it('es el h1 de la pantalla, con su línea de contexto y la acción principal', () => {
    render(
      <PageHeader
        title="Mis planes"
        context={<span>3 planes · 2 publicados</span>}
        action={<a href="#/planes/nuevo">Nuevo plan</a>}
      />,
    );
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Mis planes');
    expect(screen.getByText('3 planes · 2 publicados')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Nuevo plan' }).getAttribute('href')).toBe('#/planes/nuevo');
  });

  it('sin contexto ni acción solo dibuja el título', () => {
    const { container } = render(<PageHeader title="Mis planes" />);
    expect(container.querySelector('p')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('el enlace de volver apunta a la lista y va antes del título', () => {
    render(<PageHeader title="Editar plan" back={{ href: '#/planes', text: 'Volver' }} />);
    const backLink = screen.getByRole('link', { name: 'Volver' });
    expect(backLink.getAttribute('href')).toBe('#/planes');
    expect(backLink.compareDocumentPosition(screen.getByRole('heading', { level: 1 })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('el sobretítulo (eyebrow) va sobre el título y solo aparece si se da', () => {
    render(<PageHeader title="Resumen" eyebrow="Viernes, 11 de diciembre" />);
    const eyebrow = screen.getByText('Viernes, 11 de diciembre');
    expect(eyebrow.compareDocumentPosition(screen.getByRole('heading', { level: 1 })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    cleanup();
    const { container } = render(<PageHeader title="Resumen" />);
    expect(container.querySelector('p')).toBeNull();
  });

  it('en el orden de lectura: volver, sobretítulo, título, contexto y acciones', () => {
    const { container } = render(
      <PageHeader title="Salida" back={{ href: '#/planes', text: 'Planes' }} eyebrow="Sábado" context="9 de 12 cupos" action={<button>Descargar</button>} />,
    );
    expect(container.querySelector('header')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Planes Sábado Salida 9 de 12 cupos Descargar');
  });

  it('lo que va «junto» al título (una píldora de estado) queda dentro de la misma cabecera', () => {
    const { container } = render(<PageHeader title="Liquidación" beside={<span>Pendiente</span>} />);
    expect(container.querySelector('header')?.textContent).toContain('Pendiente');
  });
});
