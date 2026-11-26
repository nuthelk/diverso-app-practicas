import type { ReactNode } from 'react';
import Card from '@/shared/ui/Card';

/** Tarjeta con título que envuelve cada bloque del formulario de plan. */
export default function Section({ title, children }: { title: string; children: ReactNode }) {
  return <Card title={title}>{children}</Card>;
}
