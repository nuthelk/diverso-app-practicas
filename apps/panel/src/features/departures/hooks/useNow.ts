import { useEffect, useState } from 'react';

/**
 * La hora de ahora, renovada cada `intervalMs`: una página abierta toda la noche cambia de día (el «Hoy», la ventana del
 * check-in) sin recargar. Lo que se calcula con `Date` al dibujar solo se actualiza cuando algo vuelve a dibujar la página.
 */
export function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
