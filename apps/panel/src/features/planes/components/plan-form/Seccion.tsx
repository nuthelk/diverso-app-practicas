import type { ReactNode } from 'react';
import Card from '@/shared/ui/Card';

/** Tarjeta con título que envuelve cada bloque del formulario de plan. */
export default function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <Card title={titulo}>{children}</Card>;
}
