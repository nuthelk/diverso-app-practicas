import { useState, type Dispatch, type SetStateAction } from 'react';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { addPhoto } from '../../model/plan';

/** Fotos del plan como URLs: chips con las ya cargadas y un campo para sumar otra. */
export default function PlanPhotos({ photos, setPhotos }: { photos: string[]; setPhotos: Dispatch<SetStateAction<string[]>> }) {
  const [newPhoto, setNewPhoto] = useState('');

  function add() {
    const list = addPhoto(photos, newPhoto);
    if (list) {
      setPhotos(list);
      setNewPhoto('');
    }
  }

  return (
    <>
      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {photos.map((f, i) => (
            <li
              key={f}
              className="inline-flex max-w-full items-center gap-1 rounded-pill bg-filled py-1 pr-1.5 pl-3.5 text-detail text-ink sm:max-w-[320px]"
            >
              <span className="truncate">{f}</span>
              <button
                type="button"
                className="grid size-7 shrink-0 place-items-center rounded-pill hover:bg-heliconia-bg hover:text-heliconia"
                aria-label={`Quitar foto ${i + 1}`}
                onClick={() => setPhotos((photos) => photos.filter((_, j) => j !== i))}
              >
                <Icon path={ICONS.close} className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          value={newPhoto}
          onChange={(e) => setNewPhoto(e.target.value)}
          className="field"
          placeholder="URL de foto (https://…)"
          aria-label="URL de una foto del plan"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="icon-button" aria-label="Agregar foto" onClick={add}>
          <Icon path={ICONS.plus} className="size-4" />
        </button>
      </div>
    </>
  );
}
