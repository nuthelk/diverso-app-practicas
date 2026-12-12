import { useEffect, useState } from 'react';
import { freshnessText } from '../model/dates';

/** Cada cuánto se vuelve a calcular «hace n min»: con medio minuto el texto nunca se atrasa más de uno. */
const TICK_MS = 30_000;

/** «Actualizado hace 2 min»: cuánto hace que se trajeron los datos de la pantalla. En el celular no se muestra (no cabe). */
export default function Freshness({ loadedAt }: { loadedAt: Date | null }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  if (!loadedAt) return null;
  return (
    <span className="text-detail text-ink-3 max-sm:hidden" data-freshness="">
      {freshnessText(loadedAt, now)}
    </span>
  );
}
