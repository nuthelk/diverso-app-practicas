import type { ReactNode } from 'react';

export const DATA_WIDTH = 1920;

/**
 * Contenedor de una pantalla del panel: mismo aire a los lados y arriba. Las pantallas de datos llenan todo el ancho
 * (tope `DATA_WIDTH` para pantallas gigantes); los formularios y textos de lectura pasan un `width` menor para
 * que las líneas sigan siendo cómodas de leer.
 */
export default function Page({ width = DATA_WIDTH, children }: { width?: number; children: ReactNode }) {
  return (
    <div className="appear px-4 pt-6 pb-12 sm:px-6 lg:px-10 lg:pt-8 print:p-0">
      <div className="mx-auto" style={{ maxWidth: width }}>
        {children}
      </div>
    </div>
  );
}
