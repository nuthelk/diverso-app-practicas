import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

/**
 * Si el navegador está preparando la hoja impresa (`beforeprint` … `afterprint`, también con Ctrl+P o «Guardar como PDF»).
 * El cambio se pinta en el acto (`flushSync`): la vista previa de impresión se toma justo después del evento.
 */
export function usePrintLayout(): boolean {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);
  return printing;
}
