import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState, type ComponentProps } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { text } from '@tests/fixtures';
import TimeField from '@/shared/ui/TimeField';
import Dialog from '@/shared/ui/Dialog';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type Extra = Partial<ComponentProps<typeof TimeField>>;

/** El campo controlado como lo usa un formulario: guarda lo que emite y lo vuelve a pasar. */
function Harness({ initial, onChange, ...extra }: { initial: string; onChange: (next: string) => void } & Extra) {
  const [value, setValue] = useState(initial);
  return (
    <div>
      <label htmlFor="departure">Hora de salida</label>
      <TimeField
        id="departure"
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
        {...extra}
      />
      <button type="button">Siguiente campo</button>
    </div>
  );
}

function renderField(initial = '07:30', extra: Extra = {}) {
  const onChange = vi.fn();
  const onCommit = vi.fn();
  const r = render(<Harness initial={initial} onChange={onChange} onCommit={onCommit} {...extra} />);
  return {
    ...r,
    onChange,
    onCommit,
    input: () => screen.getByLabelText('Hora de salida') as HTMLInputElement,
    clock: () => screen.getByRole('button', { name: 'Elegir hora' }),
    popover: () => screen.queryByRole('dialog', { name: 'Elegir hora' }),
    hours: () => screen.getByRole('listbox', { name: 'Hora' }),
    minutes: () => screen.getByRole('listbox', { name: 'Minutos' }),
    next: () => screen.getByRole('button', { name: 'Siguiente campo' }),
  };
}

const option = (list: HTMLElement, name: string) => within(list).getByRole('option', { name });
const selectedIn = (list: HTMLElement) =>
  within(list)
    .getAllByRole('option')
    .filter((o) => o.getAttribute('aria-selected') === 'true')
    .map((o) => text(o));

/** Mueve el foco como la persona (jsdom dispara blur/focusout con el destino). */
const focus = (el: HTMLElement) => act(() => el.focus());

describe('TimeField · el campo', () => {
  it('se ve como los demás campos de hora: texto con la hora en cifras tabulares y el reloj como botón', () => {
    const { input, clock } = renderField('07:30');
    expect(input().value).toBe('07:30');
    expect(input().type).toBe('text');
    expect(input().getAttribute('inputmode')).toBe('numeric');
    expect(input().className).toContain('field');
    expect(input().className).toContain('figure');
    expect(clock().querySelector('svg')).toBeTruthy();
    expect(clock().getAttribute('aria-haspopup')).toBe('dialog');
    expect(clock().getAttribute('aria-expanded')).toBe('false');
    expect(clock().getAttribute('aria-controls')).toBeNull();
  });

  it('el campo anuncia que abre un selector (combobox) y si está abierto', () => {
    const { input } = renderField();
    expect(input().getAttribute('role')).toBe('combobox');
    expect(input().getAttribute('aria-haspopup')).toBe('dialog');
    expect(input().getAttribute('aria-expanded')).toBe('false');
  });

  it('pasa al <input> el id, los aria-*, required y los data-* (las etiquetas y el resumen de errores siguen funcionando)', () => {
    render(
      <>
        <span id="help">Hora de Colombia</span>
        <TimeField
          id="field-x"
          value=""
          onChange={() => {}}
          aria-label="Hora del paso 1"
          aria-describedby="help"
          aria-invalid="true"
          required
          data-field="departureTime"
          data-step-control="time"
        />
      </>,
    );
    const input = screen.getByLabelText('Hora del paso 1') as HTMLInputElement;
    expect(input.id).toBe('field-x');
    expect(input.getAttribute('aria-describedby')).toBe('help');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.required).toBe(true);
    expect(input.dataset.field).toBe('departureTime');
    expect(input.dataset.stepControl).toBe('time');
  });

  it('`invalid` marca el campo; `disabled` desactiva el campo y el reloj', () => {
    render(<TimeField value="" onChange={() => {}} aria-label="Hora" invalid disabled />);
    const input = screen.getByLabelText('Hora') as HTMLInputElement;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Elegir hora' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('si el valor cambia desde afuera, el campo lo muestra', () => {
    const { rerender } = render(<TimeField value="07:30" onChange={() => {}} aria-label="Hora" />);
    rerender(<TimeField value="09:15" onChange={() => {}} aria-label="Hora" />);
    expect((screen.getByLabelText('Hora') as HTMLInputElement).value).toBe('09:15');
  });
});

describe('TimeField · escribir la hora', () => {
  it('las cifras se vuelven HH:MM (730 → 07:30, 1945 → 19:45), acepta 7:30 y emite al estar completa', () => {
    const { input, onChange } = renderField('');
    fireEvent.change(input(), { target: { value: '730' } });
    expect(input().value).toBe('07:30');
    expect(onChange).toHaveBeenLastCalledWith('07:30');
    fireEvent.change(input(), { target: { value: '1945' } });
    expect(input().value).toBe('19:45');
    expect(onChange).toHaveBeenLastCalledWith('19:45');
    fireEvent.change(input(), { target: { value: '7:30' } });
    expect(input().value).toBe('07:30');
    expect(onChange).toHaveBeenLastCalledWith('07:30');
  });

  it('lo ambiguo o incompleto no se emite mientras se escribe; al salir del campo se completa', async () => {
    const { input, onChange, onCommit, next } = renderField('');
    await focus(input());
    fireEvent.change(input(), { target: { value: '123' } });
    expect(input().value).toBe('123');
    expect(onChange).not.toHaveBeenCalled();
    await focus(next());
    expect(input().value).toBe('01:23');
    expect(onChange).toHaveBeenLastCalledWith('01:23');
    expect(onCommit).toHaveBeenCalledExactlyOnceWith(next());
  });

  it('solo la hora («19») se entiende en punto al salir del campo', async () => {
    const { input, onChange, next } = renderField('');
    await focus(input());
    fireEvent.change(input(), { target: { value: '19' } });
    expect(onChange).not.toHaveBeenCalled();
    await focus(next());
    expect(input().value).toBe('19:00');
    expect(onChange).toHaveBeenLastCalledWith('19:00');
  });

  it('una hora inválida muestra el aviso al salir, marca el campo y no se emite (el valor queda vacío)', async () => {
    const { input, onChange, onCommit, next } = renderField('07:30');
    await focus(input());
    fireEvent.change(input(), { target: { value: '2599' } });
    expect(input().value).toBe('25:99');
    expect(screen.queryByRole('alert')).toBeNull(); // mientras escribe no se le grita

    await focus(next());
    const alert = screen.getByRole('alert');
    expect(text(alert)).toBe('Escribe una hora válida (HH:MM).');
    expect(input().value).toBe('25:99'); // lo escrito queda para corregirlo
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(input().getAttribute('aria-describedby')!.split(' ')).toContain(alert.id);
    expect(onChange.mock.calls.flat()).not.toContain('25:99');
    expect(onChange).toHaveBeenLastCalledWith(''); // no queda guardada una hora distinta de la que se ve
    expect(onCommit).not.toHaveBeenCalled();

    await focus(input());
    fireEvent.change(input(), { target: { value: '2359' } });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(input().getAttribute('aria-invalid')).toBeNull();
    expect(onChange).toHaveBeenLastCalledWith('23:59');
  });

  it('vaciar el campo emite vacío y no es un error', async () => {
    const { input, onChange, onCommit, next } = renderField('07:30');
    await focus(input());
    fireEvent.change(input(), { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith('');
    await focus(next());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it('Enter termina lo escrito sin esperar a salir del campo', async () => {
    const { input, onChange, onCommit } = renderField('');
    await focus(input());
    fireEvent.change(input(), { target: { value: '7' } });
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(input().value).toBe('07:00');
    expect(onChange).toHaveBeenLastCalledWith('07:00');
    expect(onCommit).toHaveBeenCalledExactlyOnceWith(input());
  });
});

describe('TimeField · abrir y cerrar la lista', () => {
  it('el reloj abre en <body> dos columnas con nombre: «Hora» (00–23) y «Min» (de 5 en 5)', () => {
    const { clock, input, popover, hours, minutes, container } = renderField('07:30');
    fireEvent.click(clock());
    const dialog = popover()!;
    expect(dialog).toBeTruthy();
    expect(dialog.parentElement).toBe(document.body);
    expect(container.contains(dialog)).toBe(false);
    expect(clock().getAttribute('aria-expanded')).toBe('true');
    expect(clock().getAttribute('aria-controls')).toBe(dialog.id);
    expect(input().getAttribute('aria-expanded')).toBe('true');
    expect(input().getAttribute('aria-controls')).toBe(dialog.id);
    expect(text(dialog)).toContain('Hora');
    expect(text(dialog)).toContain('Min');

    const hourOptions = within(hours()).getAllByRole('option').map((o) => text(o));
    expect(hourOptions).toHaveLength(24);
    expect(hourOptions[0]).toBe('00');
    expect(hourOptions.at(-1)).toBe('23');
    expect(within(minutes()).getAllByRole('option').map((o) => text(o))).toEqual([
      '00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55',
    ]);
    expect(selectedIn(hours())).toEqual(['07']);
    expect(selectedIn(minutes())).toEqual(['30']);
  });

  it('un minuto que no es múltiplo de 5 aparece elegido en su lugar', () => {
    const { clock, minutes } = renderField('07:32');
    fireEvent.click(clock());
    const names = within(minutes()).getAllByRole('option').map((o) => text(o));
    expect(names.slice(6, 9)).toEqual(['30', '32', '35']);
    expect(selectedIn(minutes())).toEqual(['32']);
  });

  it('al abrir, el foco va a la hora elegida y las dos elegidas quedan centradas en su columna sin desplazar la página', () => {
    const ROW = 44;
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(ROW);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
      return this.matches('li') ? [...this.parentElement!.children].indexOf(this) * ROW : 0;
    });
    const focusSpy = vi.spyOn(HTMLElement.prototype, 'focus');
    const { clock, hours, minutes } = renderField('07:30');
    fireEvent.click(clock());
    expect(document.activeElement).toBe(option(hours(), '07'));
    expect(focusSpy).toHaveBeenLastCalledWith({ preventScroll: true });
    expect(hours().scrollTop).toBe(7 * ROW - (200 - ROW) / 2);
    expect(minutes().scrollTop).toBe(6 * ROW - (200 - ROW) / 2);
  });

  it('sin hora todavía, el foco va a la primera hora', () => {
    const { clock, hours, minutes } = renderField('');
    fireEvent.click(clock());
    expect(document.activeElement).toBe(option(hours(), '00'));
    expect(selectedIn(hours())).toEqual([]);
    expect(selectedIn(minutes())).toEqual([]);
  });

  it('ArrowDown o Alt+ArrowDown en el campo abren la lista', async () => {
    const { input, popover } = renderField();
    fireEvent.keyDown(input(), { key: 'ArrowDown' });
    expect(popover()).toBeTruthy();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(popover()).toBeNull();
    fireEvent.keyDown(input(), { key: 'ArrowDown', altKey: true });
    expect(popover()).toBeTruthy();
  });

  it('Escape cierra sin cambiar nada y devuelve el foco al campo', () => {
    const { clock, input, popover, onChange, onCommit } = renderField();
    fireEvent.click(clock());
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(popover()).toBeNull();
    expect(clock().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(input());
    expect(onChange).not.toHaveBeenCalled();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('el reloj la vuelve a cerrar', () => {
    const { clock, popover } = renderField();
    fireEvent.click(clock());
    fireEvent.pointerDown(clock());
    fireEvent.click(clock());
    expect(popover()).toBeNull();
  });

  it('un clic fuera la cierra; un clic en una opción, en el campo o en el reloj no cuenta como fuera', () => {
    const { clock, popover, hours, onChange } = renderField();
    fireEvent.click(clock());
    fireEvent.pointerDown(option(hours(), '09'));
    fireEvent.pointerDown(clock());
    fireEvent.pointerDown(screen.getByLabelText('Hora de salida'));
    expect(popover()).toBeTruthy();
    fireEvent.pointerDown(document.body);
    expect(popover()).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('volver al campo (clic o foco) la cierra para seguir escribiendo', async () => {
    const { clock, input, popover } = renderField();
    fireEvent.click(clock());
    await focus(input());
    expect(popover()).toBeNull();
  });

  it('se cierra al desplazar la página (el foco vuelve al campo) o al cambiar el tamaño; desplazar una columna no', () => {
    const { clock, input, popover, hours } = renderField();
    fireEvent.click(clock());
    fireEvent.scroll(hours());
    expect(popover()).toBeTruthy();
    fireEvent.scroll(window);
    expect(popover()).toBeNull();
    expect(document.activeElement).toBe(input());

    fireEvent.click(clock());
    fireEvent(window, new Event('resize'));
    expect(popover()).toBeNull();
  });
});

describe('TimeField · elegir en la lista', () => {
  it('elegir la hora cambia solo la hora, deja la lista abierta y pasa a los minutos', () => {
    const { clock, hours, minutes, popover, input, onChange, onCommit } = renderField('07:30');
    fireEvent.click(clock());
    fireEvent.click(option(hours(), '09'));
    expect(onChange).toHaveBeenLastCalledWith('09:30');
    expect(input().value).toBe('09:30');
    expect(popover()).toBeTruthy();
    expect(selectedIn(hours())).toEqual(['09']);
    expect(document.activeElement).toBe(option(minutes(), '30'));
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('sin hora todavía, elegir la hora pone los minutos en 00', () => {
    const { clock, hours, onChange } = renderField('');
    fireEvent.click(clock());
    fireEvent.click(option(hours(), '08'));
    expect(onChange).toHaveBeenLastCalledWith('08:00');
  });

  it('elegir los minutos completa la hora, cierra, devuelve el foco al campo y avisa que terminó', () => {
    const { clock, minutes, popover, input, onChange, onCommit } = renderField('07:30');
    fireEvent.click(clock());
    fireEvent.click(option(minutes(), '45'));
    expect(onChange).toHaveBeenLastCalledWith('07:45');
    expect(popover()).toBeNull();
    expect(input().value).toBe('07:45');
    expect(document.activeElement).toBe(input());
    expect(onCommit).toHaveBeenCalledExactlyOnceWith(input());
  });

  it('elegir sobre una hora mal escrita la reemplaza y quita el aviso', async () => {
    const { clock, input, hours, minutes, next, onChange } = renderField('07:30');
    await focus(input());
    fireEvent.change(input(), { target: { value: '2599' } });
    await focus(next());
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(clock());
    fireEvent.click(option(hours(), '10'));
    fireEvent.click(option(minutes(), '15'));
    expect(onChange).toHaveBeenLastCalledWith('10:15');
    expect(input().value).toBe('10:15');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('lo elegido se ve como en Select: marca, color de la marca y negrita; las cifras son tabulares', () => {
    const { clock, hours, popover } = renderField('07:30');
    fireEvent.click(clock());
    const chosen = option(hours(), '07');
    expect(chosen.className).toContain('text-primary');
    expect(chosen.className).toContain('font-bold');
    expect(chosen.querySelector('svg')).toBeTruthy();
    const other = option(hours(), '08');
    expect(other.className).toContain('text-ink');
    expect(other.className).toContain('hover:bg-sunken');
    expect(other.className).toContain('tabular-nums');
    expect(other.querySelector('svg')).toBeNull();
    const dialog = popover()!;
    for (const token of ['bg-surface', 'border-line', 'rounded-card', 'shadow-xl']) expect(dialog.className).toContain(token);
  });
});

describe('TimeField · teclado en la lista', () => {
  it('ArrowDown y ArrowUp se mueven en la columna sin pasar los extremos; Home y End saltan', () => {
    const { clock, hours } = renderField('22:30');
    fireEvent.click(clock());
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(option(hours(), '23'));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(option(hours(), '23'));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(option(hours(), '22'));
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(document.activeElement).toBe(option(hours(), '00'));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(option(hours(), '00'));
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(document.activeElement).toBe(option(hours(), '23'));
  });

  it('ArrowRight pasa a los minutos (al elegido) y ArrowLeft vuelve a la hora elegida', () => {
    const { clock, hours, minutes } = renderField('07:30');
    fireEvent.click(clock());
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(option(minutes(), '30'));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(option(minutes(), '35'));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(option(minutes(), '35')); // ya está en la última columna
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(option(hours(), '07'));
  });

  it('Enter en una hora la elige y pasa a los minutos; el espacio en un minuto lo elige y cierra', () => {
    const { clock, minutes, popover, input, onChange, onCommit } = renderField('07:30');
    fireEvent.click(clock());
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith('08:30');
    expect(document.activeElement).toBe(option(minutes(), '30'));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    fireEvent.keyDown(document.activeElement!, { key: ' ' });
    expect(onChange).toHaveBeenLastCalledWith('08:35');
    expect(popover()).toBeNull();
    expect(document.activeElement).toBe(input());
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it('Tab cierra la lista y deja el foco en el campo, para que el navegador siga desde ahí', () => {
    const { clock, input, popover, onCommit } = renderField();
    fireEvent.click(clock());
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(popover()).toBeNull();
    expect(document.activeElement).toBe(input());
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('dentro de un diálogo, la lista va por encima y Escape la cierra sin cerrar el diálogo', () => {
    const onClose = vi.fn();
    render(
      <Dialog open title="Salida" onClose={onClose}>
        <TimeField value="07:30" onChange={() => {}} aria-label="Hora de salida" />
      </Dialog>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Elegir hora' }));
    const popover = screen.getByRole('dialog', { name: 'Elegir hora' });
    expect(popover.className).toMatch(/z-\[(8[5-9]|9\d)\]/); // por encima del diálogo (z-80)
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Elegir hora' })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Salida' })).toBeTruthy();
  });
});

describe('TimeField · la lista flota junto al campo', () => {
  it('se posiciona fija bajo el campo y al menos igual de ancha', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 40, y: 100, width: 180, height: 44 }),
    );
    const { clock, popover } = renderField();
    fireEvent.click(clock());
    const dialog = popover()!;
    expect(dialog.className).toContain('fixed');
    expect(dialog.style.top).toBe('150px');
    expect(dialog.style.bottom).toBe('');
    expect(dialog.style.left).toBe('40px');
    expect(dialog.style.minWidth).toBe('180px');
  });

  it('sin espacio debajo se abre hacia arriba', () => {
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(240);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 40, y: window.innerHeight - 60, width: 180, height: 44 }),
    );
    const { clock, popover } = renderField();
    fireEvent.click(clock());
    const dialog = popover()!;
    expect(dialog.style.top).toBe('');
    expect(dialog.style.bottom).toBe(`${60 + 6}px`);
  });

  it('cerrada no deja oyentes de desplazamiento ni de tamaño', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { clock } = renderField();
    fireEvent.click(clock());
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    const added = add.mock.calls.filter(([type]) => type === 'scroll' || type === 'resize').length;
    const removed = remove.mock.calls.filter(([type]) => type === 'scroll' || type === 'resize').length;
    expect(added).toBe(2);
    expect(removed).toBe(2);
  });
});

describe('TimeField · terminar de editar (onCommit)', () => {
  it('moverse entre el campo, el reloj y la lista no cuenta como terminar', async () => {
    const { input, clock, onCommit } = renderField();
    await focus(input());
    await focus(clock());
    fireEvent.click(clock());
    await focus(input());
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('salir del campo avisa una vez, con el destino del foco', async () => {
    const { input, next, onCommit } = renderField();
    await focus(input());
    fireEvent.change(input(), { target: { value: '0815' } });
    await focus(next());
    expect(onCommit).toHaveBeenCalledExactlyOnceWith(next());
  });

  it('cerrar la lista con un clic fuera también termina la edición', () => {
    const { clock, hours, popover, onChange, onCommit } = renderField('07:30');
    fireEvent.click(clock());
    fireEvent.click(option(hours(), '09'));
    fireEvent.pointerDown(document.body);
    expect(popover()).toBeNull();
    expect(onChange).toHaveBeenLastCalledWith('09:30');
    expect(onCommit).toHaveBeenCalledWith(null);
  });
});
