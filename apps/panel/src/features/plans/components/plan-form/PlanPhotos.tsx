import { useEffect, useId, useRef, useState, type DragEvent } from 'react';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import Spinner from '@/shared/ui/Spinner';
import type { PendingPhoto, PlanPhotosController } from '../../hooks/usePlanPhotos';
import { MAX_PLAN_PHOTOS, PHOTO_INPUT_ACCEPT, PHOTO_LIMIT_HINT, cardUrl, photoCounter } from '../../model/photos';

/** La arrastrada trae archivos (no texto ni un enlace). */
const carriesFiles = (e: { dataTransfer: DataTransfer | null }) => Array.from(e.dataTransfer?.types ?? []).includes('Files');

/** Las acciones de cada miniatura; el foco vuelve a la misma acción después de mover. */
type TileAction = 'cover' | 'move-before' | 'move-after' | 'remove';

/**
 * Fotos del plan: miniaturas (la primera es la portada) con sus acciones, y una zona para agregar fotos con el botón o
 * arrastrándolas. Las fotos se optimizan y suben apenas se eligen (`usePlanPhotos`).
 */
export default function PlanPhotos({ controller }: { controller: PlanPhotosController }) {
  const uid = useId();
  const { photos, pending, notices, add, retry, discard, remove, move } = controller;
  const fileInput = useRef<HTMLInputElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const afterRender = useAfterRender();
  const [dragging, setDragging] = useState(false);
  const total = photos.length + pending.length;
  const full = total >= MAX_PLAN_PHOTOS;

  // Una foto soltada fuera de la zona haría que el navegador la abra y se perdería el formulario: se ignora.
  useEffect(() => {
    const ignoreStray = (e: globalThis.DragEvent) => {
      if (e.defaultPrevented || !carriesFiles(e)) return;
      e.preventDefault();
      if (e.type === 'dragover' && e.dataTransfer) e.dataTransfer.dropEffect = 'none';
    };
    window.addEventListener('dragover', ignoreStray);
    window.addEventListener('drop', ignoreStray);
    return () => {
      window.removeEventListener('dragover', ignoreStray);
      window.removeEventListener('drop', ignoreStray);
    };
  }, []);

  /** Mueve la foto y deja el foco en la misma acción de la foto movida (o en otra, si esa quedó desactivada). */
  function moveTo(from: number, to: number, action: TileAction) {
    move(from, to);
    afterRender(() => {
      const buttons = Array.from(list.current?.children[to]?.querySelectorAll('button') ?? []);
      const enabled = buttons.filter((b) => !b.disabled);
      (enabled.find((b) => b.dataset.action === action) ?? enabled[0])?.focus();
    });
  }

  /** La miniatura desaparece: el foco pasa a «Agregar fotos» en vez de perderse. */
  function focusAdd() {
    afterRender(() => addButton.current?.focus());
  }

  function drop(e: DragEvent<HTMLDivElement>) {
    if (!carriesFiles(e)) return;
    e.preventDefault();
    setDragging(false);
    add(Array.from(e.dataTransfer.files));
  }

  return (
    <section aria-labelledby={`${uid}-title`} className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 id={`${uid}-title`} className="field-label mb-0">
          Fotos
        </h3>
        <p className="text-detail text-ink-2">{photoCounter(total)}</p>
      </div>

      {total > 0 && (
        <ul ref={list} className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
          {photos.map((url, i) => (
            <li key={url}>
              <div role="group" aria-label={`Foto ${i + 1}`} className="overflow-hidden rounded-leaf-sm border border-line bg-surface">
                <div className="relative">
                  <img src={cardUrl(url)} alt="" className="aspect-4/3 w-full bg-fog-2 object-cover" loading="lazy" />
                  {i === 0 && (
                    <span className="absolute top-2 left-2 rounded-pill bg-forest px-2.5 py-0.5 text-note font-bold text-on-forest">
                      Portada
                    </span>
                  )}
                </div>
                <div className="flex justify-between gap-1 p-1.5">
                  <TileButton
                    action="cover"
                    label="Usar como portada"
                    icon={ICONS.star}
                    disabled={i === 0}
                    onClick={() => moveTo(i, 0, 'cover')}
                  />
                  <TileButton
                    action="move-before"
                    label="Mover antes"
                    icon={ICONS.back}
                    disabled={i === 0}
                    onClick={() => moveTo(i, i - 1, 'move-before')}
                  />
                  <TileButton
                    action="move-after"
                    label="Mover después"
                    icon={ICONS.arrow}
                    disabled={i === photos.length - 1}
                    onClick={() => moveTo(i, i + 1, 'move-after')}
                  />
                  <TileButton
                    action="remove"
                    label="Quitar foto"
                    icon={ICONS.trash}
                    onClick={() => {
                      remove(i);
                      focusAdd();
                    }}
                  />
                </div>
              </div>
            </li>
          ))}
          {pending.map((p, j) => (
            <li key={p.id}>
              <PendingTile
                photo={p}
                position={photos.length + j + 1}
                onRetry={() => retry(p.id)}
                onDiscard={() => {
                  discard(p.id);
                  focusAdd();
                }}
              />
            </li>
          ))}
        </ul>
      )}

      <div
        data-drop-zone
        onDragOver={(e) => {
          if (!carriesFiles(e)) return;
          e.preventDefault(); // sin esto el navegador no permite soltar
          e.dataTransfer.dropEffect = 'copy';
          setDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={drop}
        className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-leaf-sm border-2 px-4 py-3 transition-colors ${
          dragging ? 'border-fern bg-fog-2' : 'border-line bg-surface'
        }`}
      >
        <button
          ref={addButton}
          type="button"
          className="btn btn-secondary"
          disabled={full}
          aria-describedby={`${uid}-hint`}
          onClick={() => fileInput.current?.click()}
        >
          <Icon path={ICONS.plus} className="size-4" />
          Agregar fotos
        </button>
        <div className="min-w-0 flex-1 basis-[220px]">
          <p className="font-semibold text-ink">Arrastra tus fotos aquí</p>
          <p id={`${uid}-hint`} className="text-detail text-ink-2">
            {full ? PHOTO_LIMIT_HINT : 'JPG, PNG o WebP. Las optimizamos antes de subirlas; la primera es la portada.'}
          </p>
        </div>
      </div>

      {notices.length > 0 && (
        <ul role="status" className="grid gap-1 text-detail text-ink-2">
          {notices.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}

      <input
        ref={fileInput}
        type="file"
        multiple
        accept={PHOTO_INPUT_ACCEPT}
        className="hidden"
        aria-label="Fotos del plan"
        onChange={(e) => {
          const input = e.currentTarget;
          const files = Array.from(input.files ?? []);
          input.value = ''; // permite volver a elegir los mismos archivos
          add(files);
        }}
      />
    </section>
  );
}

function TileButton({
  action,
  label,
  icon,
  disabled,
  onClick,
}: {
  action: TileAction;
  label: string;
  icon: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-action={action}
      className="icon-button disabled:opacity-40"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon path={icon} className="size-4" />
    </button>
  );
}

/** Una foto que todavía no está en el plan: muestra en qué va o, si falló, el motivo con «Reintentar» y «Quitar». */
function PendingTile({
  photo,
  position,
  onRetry,
  onDiscard,
}: {
  photo: PendingPhoto;
  position: number;
  onRetry: () => void;
  onDiscard: () => void;
}) {
  const failed = photo.status === 'failed';
  return (
    <div role="group" aria-label={`Foto ${position}`} className="overflow-hidden rounded-leaf-sm border border-line bg-surface">
      <div className="grid aspect-4/3 place-items-center bg-fog-2">
        {failed ? <Icon path={ICONS.warning} className="size-7 text-heliconia" /> : <Spinner />}
      </div>
      <div className="space-y-1 p-3">
        <p className="truncate text-detail text-ink-2">{photo.name}</p>
        {failed ? (
          <>
            <ErrorAlert className="text-detail">{photo.error}</ErrorAlert>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
                Reintentar
              </button>
              <button type="button" className="btn btn-text btn-sm" onClick={onDiscard}>
                Quitar
              </button>
            </div>
          </>
        ) : (
          <p role="status" className="font-semibold text-ink">
            {photo.status === 'optimizing' ? 'Optimizando…' : 'Subiendo…'}
          </p>
        )}
      </div>
    </div>
  );
}
