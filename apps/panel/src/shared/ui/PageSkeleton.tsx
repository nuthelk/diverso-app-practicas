import Page, { DATA_WIDTH } from './Page';
import Skeleton from './Skeleton';

/** Marcadores de carga de una pantalla: `rows` bloques con la altura de `className`. */
export default function PageSkeleton({
  rows = 4,
  className = 'h-14',
  width = DATA_WIDTH,
}: {
  rows?: number;
  className?: string;
  width?: number;
}) {
  return (
    <Page width={width}>
      <div className="space-y-3" role="status" aria-label="Cargando">
        <Skeleton className="h-14 w-80 max-w-full rounded-hoja-chica" />
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className={`rounded-hoja ${className}`} />
        ))}
      </div>
    </Page>
  );
}
