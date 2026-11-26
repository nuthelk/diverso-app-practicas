import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import ActivityCalendar from '@/features/overview/components/ActivityCalendar';
import { activityByDay } from '@/features/overview/model/calendar';
import {
  dayPeriod,
  rangePeriod,
  weekPeriod,
  initialPeriod,
  presetPeriod,
  type Period,
} from '@/features/overview/model/period';
import { text } from '@tests/fixtures';

/** Miércoles 11-nov-2026, 12:00 en Bogotá. */
const TODAY_DATE = new Date(Date.UTC(2026, 10, 11, 17, 0, 0));

/** Jueves 5: dos salidas (5 + 7 = 12 viajeros, nivel 2); lunes 9: 24 (nivel 3); jueves 12: 4 (nivel 1); sábado 14: sin reservas. */
const activity = activityByDay([
  { date: '2026-11-05', booked: 5 },
  { date: '2026-11-05', booked: 7 },
  { date: '2026-11-09', booked: 24 },
  { date: '2026-11-12', booked: 4 },
  { date: '2026-11-14', booked: 0 },
  { date: '2026-12-02', booked: 9 },
]);

afterEach(cleanup);

function renderCalendar(period: Period = initialPeriod(TODAY_DATE)) {
  const onSelect = vi.fn();
  const r = render(<ActivityCalendar period={period} activity={activity} today={TODAY_DATE} onSelect={onSelect} />);
  return { ...r, onSelect };
}

const day = (iso: string) => document.querySelector(`[data-dia="${iso}"]`) as HTMLButtonElement;
const week = (monday: string) => document.querySelector(`[data-semana="${monday}"]`) as HTMLButtonElement;
const travelers = (iso: string) => day(iso).querySelector('[data-viajeros]');
const dayNumber = (iso: string) => text(day(iso).firstElementChild);

describe('CalendarioActividad · estructura', () => {
  it('es una cuadrícula con el mes por nombre, encabezados de columna y una fila por semana', () => {
    renderCalendar();
    const grid = screen.getByRole('grid', { name: 'Noviembre de 2026' });
    const header = within(grid).getAllByRole('columnheader').map((c) => c.getAttribute('aria-label') ?? text(c));
    expect(header).toEqual(['Semana', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']);
    expect(within(grid).getAllByRole('row')).toHaveLength(1 + 6); // encabezado + 6 semanas
    expect(within(grid).getAllByRole('gridcell')).toHaveLength(42);
    expect(within(grid).getAllByRole('rowheader')).toHaveLength(6);
  });

  it('los atajos Hoy / Esta semana / Este mes / Próximos 30 días, con el del período marcado', () => {
    renderCalendar();
    const group = screen.getByRole('group', { name: 'Períodos rápidos' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons.map((b) => [text(b), b.getAttribute('aria-pressed')])).toEqual([
      ['Hoy', 'false'],
      ['Esta semana', 'false'],
      ['Este mes', 'true'],
      ['Próximos 30 días', 'false'],
    ]);
  });

  it('la leyenda explica los tres niveles y la marca de la semana', () => {
    renderCalendar();
    const legend = text(document.querySelector('[data-leyenda]'));
    for (const part of ['Viajeros por día:', '1–9', '10–19', '20 o más', 'Hoy', 'Semana con salidas: total de viajeros']) expect(legend).toContain(part);
  });
});

describe('CalendarioActividad · actividad', () => {
  it('cada día con salidas muestra sus viajeros y su nivel; los días sin salidas, nada', () => {
    renderCalendar();
    expect([dayNumber('2026-11-05'), text(travelers('2026-11-05')), travelers('2026-11-05')!.getAttribute('data-nivel')]).toEqual(['5', '12', '2']);
    expect([text(travelers('2026-11-09')), travelers('2026-11-09')!.getAttribute('data-nivel')]).toEqual(['24', '3']);
    expect([text(travelers('2026-11-12')), travelers('2026-11-12')!.getAttribute('data-nivel')]).toEqual(['4', '1']);
    expect([text(travelers('2026-11-14')), travelers('2026-11-14')!.getAttribute('data-nivel')]).toEqual(['0', '0']); // salida sin reservas
    expect(travelers('2026-11-06')).toBeNull();
    expect(text(day('2026-11-06'))).toBe('6');
  });

  it('el nombre de cada día dice sus salidas y viajeros (no depende del color), y marca hoy', () => {
    renderCalendar();
    expect(day('2026-11-05').getAttribute('aria-label')).toBe('Jueves 5 de noviembre: 2 salidas, 12 viajeros');
    expect(day('2026-11-06').getAttribute('aria-label')).toBe('Viernes 6 de noviembre: sin salidas');
    expect(day('2026-11-11').getAttribute('aria-label')).toBe('Miércoles 11 de noviembre, hoy: sin salidas');
  });

  it('cada semana muestra el total de viajeros; la que no tiene salidas, una raya', () => {
    renderCalendar();
    expect(text(week('2026-11-02').querySelector('[data-total]'))).toBe('12');
    expect(text(week('2026-11-09').querySelector('[data-total]'))).toBe('28');
    expect(text(week('2026-11-09'))).toContain('viaj.');
    expect(week('2026-11-02').getAttribute('aria-label')).toBe('Semana del 2 al 8 de noviembre: 2 salidas, 12 viajeros');
    expect(text(week('2026-11-16'))).toBe('—');
    expect(week('2026-11-16').getAttribute('aria-label')).toBe('Semana del 16 al 22 de noviembre: sin salidas');
  });

  it('los días del mes vecino que caen en la semana también se ven', () => {
    renderCalendar();
    expect(day('2026-12-02')).not.toBeNull();
    expect(day('2026-12-02').getAttribute('aria-label')).toBe('Miércoles 2 de diciembre: 1 salida, 9 viajeros');
  });
});

describe('CalendarioActividad · elegir', () => {
  it('un atajo elige ese período', async () => {
    const { onSelect } = renderCalendar();
    await fireEvent.click(screen.getByRole('button', { name: 'Esta semana' }));
    expect(onSelect).toHaveBeenCalledWith(presetPeriod('thisWeek', TODAY_DATE));
    await fireEvent.click(screen.getByRole('button', { name: 'Próximos 30 días' }));
    expect(onSelect).toHaveBeenLastCalledWith(presetPeriod('next30', TODAY_DATE));
  });

  it('un día elige un período de un día', async () => {
    const { onSelect } = renderCalendar();
    await fireEvent.click(day('2026-11-05'));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(dayPeriod('2026-11-05'));
  });

  it('la semana elige de lunes a domingo', async () => {
    const { onSelect } = renderCalendar();
    await fireEvent.click(week('2026-11-09'));
    expect(onSelect).toHaveBeenCalledWith(weekPeriod('2026-11-09'));
  });

  it('un rango: se activa «Elegir un rango de días», el primer clic lo ancla y el segundo lo cierra, en cualquier orden', async () => {
    const { onSelect } = renderCalendar();
    const mode = screen.getByRole('button', { name: 'Elegir un rango de días' });
    expect(mode.getAttribute('aria-pressed')).toBe('false');
    await fireEvent.click(mode);
    expect(mode.getAttribute('aria-pressed')).toBe('true');
    expect(text(screen.getByRole('status'))).toBe('Elige el primer día del rango.');

    await fireEvent.click(day('2026-11-12'));
    expect(onSelect).not.toHaveBeenCalled();
    expect(text(screen.getByRole('status'))).toBe('Primer día: jue 12 nov. Elige el último día del rango.');
    expect(day('2026-11-12').getAttribute('aria-pressed')).toBe('true');
    expect(day('2026-11-11').getAttribute('aria-pressed')).toBe('false');

    await fireEvent.click(day('2026-11-05'));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(rangePeriod('2026-11-05', '2026-11-12'));
  });

  it('el rango elegido se ve marcado, con los extremos distintos y los días de dentro seleccionados', () => {
    renderCalendar(rangePeriod('2026-11-05', '2026-11-07'));
    expect(['2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08'].map((f) => day(f).getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
      'true',
      'true',
      'false',
    ]);
    expect(day('2026-11-05').hasAttribute('data-extremo')).toBe(true);
    expect(day('2026-11-06').hasAttribute('data-extremo')).toBe(false);
    expect(day('2026-11-07').hasAttribute('data-extremo')).toBe(true);
  });

  it('una semana elegida marca su fila', () => {
    renderCalendar(weekPeriod('2026-11-10'));
    expect(week('2026-11-09').getAttribute('aria-pressed')).toBe('true');
    expect(week('2026-11-02').getAttribute('aria-pressed')).toBe('false');
  });

  it('el estado dice el período y cuánto suma', () => {
    renderCalendar(presetPeriod('thisWeek', TODAY_DATE));
    expect(text(screen.getByRole('status'))).toBe('Esta semana · 9–15 nov 3 salidas · 28 viajeros');
  });
});

describe('CalendarioActividad · quitar filtro', () => {
  it('sin filtro activo no hace nada y lo explica', async () => {
    const { onSelect } = renderCalendar();
    const clear = screen.getByRole('button', { name: 'Quitar filtro' });
    expect(clear.getAttribute('aria-disabled')).toBe('true');
    expect(clear.getAttribute('title')).toBe('No hay un filtro de fecha activo');
    await fireEvent.click(clear);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('con un filtro vuelve al período por defecto', async () => {
    const { onSelect } = renderCalendar(presetPeriod('today', TODAY_DATE));
    const clear = screen.getByRole('button', { name: 'Quitar filtro' });
    expect(clear.getAttribute('aria-disabled')).toBeNull();
    await fireEvent.click(clear);
    expect(onSelect).toHaveBeenCalledWith(initialPeriod(TODAY_DATE));
  });
});

describe('CalendarioActividad · meses', () => {
  it('arranca en el mes del período (aunque sea otro) y los botones cambian de mes', async () => {
    renderCalendar(dayPeriod('2027-01-14'));
    expect(screen.getByRole('grid', { name: 'Enero de 2027' })).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Mes anterior' }));
    expect(screen.getByRole('grid', { name: 'Diciembre de 2026' })).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }));
    expect(screen.getByRole('grid', { name: 'Febrero de 2027' })).toBeTruthy();
  });

  it('cambiar de mes no elige nada ni cambia el período', async () => {
    const { onSelect } = renderCalendar();
    await fireEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }));
    expect(onSelect).not.toHaveBeenCalled();
    expect(day('2026-12-02').getAttribute('aria-label')).toContain('1 salida, 9 viajeros');
  });
});

describe('CalendarioActividad · teclado', () => {
  it('un solo día entra con Tab: el primero del período', () => {
    renderCalendar(presetPeriod('today', TODAY_DATE));
    const tabbable = [...document.querySelectorAll<HTMLElement>('[data-dia]')].filter((d) => d.tabIndex === 0);
    expect(tabbable.map((d) => d.getAttribute('data-dia'))).toEqual(['2026-11-11']);
  });

  it('las flechas mueven el foco por días y semanas', async () => {
    renderCalendar(presetPeriod('today', TODAY_DATE));
    day('2026-11-11').focus();
    await fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    await waitFor(() => expect(document.activeElement).toBe(day('2026-11-12')));
    expect(day('2026-11-12').tabIndex).toBe(0);
    expect(day('2026-11-11').tabIndex).toBe(-1);
    await fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    await waitFor(() => expect(document.activeElement).toBe(day('2026-11-19')));
    await fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    await waitFor(() => expect(document.activeElement).toBe(day('2026-11-18')));
    await fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    await waitFor(() => expect(document.activeElement).toBe(day('2026-11-11')));
  });

  it('Inicio y Fin van al lunes y al domingo de la semana', async () => {
    renderCalendar(presetPeriod('today', TODAY_DATE));
    day('2026-11-11').focus();
    await fireEvent.keyDown(document.activeElement!, { key: 'End' });
    await waitFor(() => expect(document.activeElement).toBe(day('2026-11-15')));
    await fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    await waitFor(() => expect(document.activeElement).toBe(day('2026-11-09')));
  });

  it('PageDown y PageUp cambian de mes y llevan el foco al mismo día del otro mes', async () => {
    renderCalendar(presetPeriod('today', TODAY_DATE));
    day('2026-11-11').focus();
    await fireEvent.keyDown(document.activeElement!, { key: 'PageDown' });
    await waitFor(() => expect(screen.getByRole('grid', { name: 'Diciembre de 2026' })).toBeTruthy());
    await waitFor(() => expect(document.activeElement).toBe(day('2026-12-11')));
    await fireEvent.keyDown(document.activeElement!, { key: 'PageUp' });
    await fireEvent.keyDown(document.activeElement!, { key: 'PageUp' });
    await waitFor(() => expect(screen.getByRole('grid', { name: 'Octubre de 2026' })).toBeTruthy());
    await waitFor(() => expect(document.activeElement).toBe(day('2026-10-11')));
  });

  it('una flecha al borde del mes pasa al mes vecino', async () => {
    renderCalendar(dayPeriod('2026-11-30'));
    day('2026-11-30').focus();
    await fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    await waitFor(() => expect(screen.getByRole('grid', { name: 'Diciembre de 2026' })).toBeTruthy());
    await waitFor(() => expect(document.activeElement).toBe(day('2026-12-01')));
  });

  it('las flechas solo mueven el foco: no eligen nada; Tab y otras teclas siguen su camino', async () => {
    const { onSelect } = renderCalendar(presetPeriod('today', TODAY_DATE));
    day('2026-11-11').focus();
    await fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(onSelect).not.toHaveBeenCalled();
    expect(await fireEvent.keyDown(document.activeElement!, { key: 'Tab' })).toBe(true); // true: no se canceló
    expect(await fireEvent.keyDown(document.activeElement!, { key: 'Enter' })).toBe(true);
  });
});
