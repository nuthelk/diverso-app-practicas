import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import Notice from '@/shared/ui/Notice';
import { cop } from '@/shared/lib/format';
import type { PlanPreview } from '../../model/plan-preview';
import PlanCover from '../PlanCover';

/**
 * «Así lo verá el viajero»: la tarjeta del plan con lo que va escrito en el formulario (portada, título, lugar y
 * duración, precio y el sello de la agencia verificada) y, en un plan nuevo, el aviso de que las fechas vienen después.
 * Lo que aún no se escribió se muestra atenuado, no inventado. En pantallas anchas se queda fija al lado.
 */
export default function PlanPreviewCard({ preview, verified, isNew }: { preview: PlanPreview; verified: boolean; isNew: boolean }) {
  return (
    <aside aria-labelledby="plan-preview-title" className="flex flex-col gap-3 min-[1180px]:sticky min-[1180px]:top-4">
      <h2 id="plan-preview-title" className="section-title">
        Así lo verá el viajero
      </h2>
      <article aria-label="Vista previa del plan" className="card overflow-hidden">
        <PlanCover url={preview.cover} className="m-2 h-40" />
        <div className="flex flex-col gap-2 px-4 pt-1.5 pb-4">
          <h3 className={`text-lead leading-snug font-semibold ${preview.title ? '' : 'text-ink-3'}`}>
            {preview.title || 'El título del plan'}
          </h3>
          <p className={`flex items-center gap-1.5 text-detail ${preview.place ? 'text-ink-2' : 'text-ink-3'}`}>
            <Icon path={ICONS.pin} className="size-3.5" />
            {preview.place || 'Destino · duración'}
          </p>
          {preview.summary && <p className="text-detail text-ink-2">{preview.summary}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-baseline gap-1.5 text-detail text-ink-3">
              <b className={`figure text-figure-lg ${preview.price === null ? 'text-ink-3' : 'text-ink'}`}>
                {preview.price === null ? '$ —' : cop(preview.price)}
              </b>{' '}
              por persona
            </p>
            {verified && (
              <span className="pill pill-ok">
                <Icon path={ICONS['shield-check']} className="size-3.5" />
                Verificada RNT
              </span>
            )}
          </div>
        </div>
      </article>
      {isNew && <Notice tone="info">Después de guardar podrás agregar fechas y cupos.</Notice>}
    </aside>
  );
}
