import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import Field, { type FieldAttributes } from '@/shared/ui/Field';
import ErrorAlert from '@/shared/ui/ErrorAlert';

afterEach(cleanup);

/** El control recibe los atributos de accesibilidad que arma el `Field`. */
const control = (attributes: FieldAttributes) => <input className="campo" {...attributes} />;

describe('Campo', () => {
  it('la etiqueta nombra el control', () => {
    render(<Field label="Nombre del titular" control={control} />);
    expect(screen.getByRole('textbox', { name: 'Nombre del titular' })).toBeTruthy();
  });

  it('sin ayuda ni error el control no apunta a descripciones y no es inválido', () => {
    render(<Field label="Nombre" control={control} />);
    const field = screen.getByRole('textbox');
    expect(field.getAttribute('aria-describedby')).toBeNull();
    expect(field.getAttribute('aria-invalid')).toBeNull();
  });

  it('la ayuda se lee como descripción del control', () => {
    render(<Field label="Número de cuenta" help="Solo números, sin guiones" control={control} />);
    const id = screen.getByRole('textbox').getAttribute('aria-describedby')!;
    expect(document.getElementById(id)?.textContent).toBe('Solo números, sin guiones');
  });

  it('el error marca el control como inválido, se anuncia y se suma a la descripción', () => {
    render(<Field label="Número de cuenta" help="Solo números" error="Faltan dígitos" control={control} />);
    const field = screen.getByRole('textbox');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Faltan dígitos');
    const ids = field.getAttribute('aria-describedby')!.split(' ');
    expect(ids).toHaveLength(2);
    expect(ids).toContain(alert.id);
    expect(ids.map((i) => document.getElementById(i)?.textContent)).toEqual(expect.arrayContaining(['Solo números']));
  });

  it('dos campos no comparten ids', () => {
    render(<Field label="Uno" help="a" control={control} />);
    render(<Field label="Dos" help="b" control={control} />);
    const ids = screen.getAllByRole('textbox').map((c) => c.id);
    expect(new Set(ids).size).toBe(2);
    expect(screen.getByRole('textbox', { name: 'Dos' })).toBeTruthy();
  });
});

describe('AlertaError', () => {
  it('anuncia el mensaje como alerta', () => {
    render(
      <ErrorAlert>
        <span>No pudimos guardar el plan</span>
      </ErrorAlert>,
    );
    expect(screen.getByRole('alert').textContent).toContain('No pudimos guardar el plan');
  });

  it('no depende solo del color: lleva un ícono decorativo junto al texto', () => {
    const { container } = render(
      <ErrorAlert>
        <span>Error</span>
      </ErrorAlert>,
    );
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
