import { useId, type ReactNode } from 'react';
import ErrorAlert from './ErrorAlert';

/** Lo que el control recibe del `Field`: se esparce sobre el <input>, <textarea> o botón. */
export interface FieldAttributes {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: 'true';
}

/**
 * Campo de formulario: etiqueta visible ligada al control, ayuda opcional y error. El control se dibuja con `control`
 * y recibe el `id` y los `aria-*` que lo conectan con su etiqueta, su ayuda y su error.
 */
export default function Field({
  label,
  help,
  error,
  className = '',
  control,
}: {
  label: string;
  help?: string;
  error?: string;
  className?: string;
  control: (attributes: FieldAttributes) => ReactNode;
}) {
  const uid = useId();
  const helpId = `${uid}-help`;
  const errorId = `${uid}-error`;
  const describedby = [help && helpId, error && errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={className}>
      <label className="etiqueta-campo" htmlFor={`${uid}-field`}>
        {label}
      </label>{' '}
      {control({ id: `${uid}-field`, 'aria-describedby': describedby, 'aria-invalid': error ? 'true' : undefined })}{' '}
      {help && (
        <p id={helpId} className="mt-1 text-detalle text-tinta-2">
          {help}
        </p>
      )}{' '}
      {error && (
        <ErrorAlert id={errorId} className="mt-1 text-detalle">
          {error}
        </ErrorAlert>
      )}
    </div>
  );
}
