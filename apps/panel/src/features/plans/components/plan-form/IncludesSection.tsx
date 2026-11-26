import { useState, type Dispatch, type SetStateAction } from 'react';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { addInclude, type PlanDraft } from '../../model/plan';
import Section from './Section';

const TOGGLES = [
  ['includesTransport', 'Transporte'],
  ['includesFood', 'Comida'],
  ['includesLodging', 'Hospedaje'],
] as const;

/** Interruptores de transporte/comida/hospedaje y la lista de ítems extra que incluye el plan. */
export default function IncludesSection({ d, setD }: { d: PlanDraft; setD: Dispatch<SetStateAction<PlanDraft>> }) {
  const [newInclude, setNewInclude] = useState('');

  function add() {
    const list = addInclude(d.includes, newInclude);
    if (list) {
      setD((d) => ({ ...d, includes: list }));
      setNewInclude('');
    }
  }

  return (
    <Section title="Qué incluye el precio">
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {TOGGLES.map(([field, label]) => (
          <label key={field} className="flex items-center gap-2.5 font-semibold">
            <input
              type="checkbox"
              checked={d[field]}
              onChange={(e) => {
                const checked = e.target.checked;
                setD((d) => ({ ...d, [field]: checked }));
              }}
              className="switch"
            />
            {label}
          </label>
        ))}
      </div>
      {d.includes.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {d.includes.map((item, i) => (
            <li key={item} className="inline-flex items-center gap-1 rounded-pildora bg-relleno py-1 pr-1.5 pl-3.5 font-semibold text-tinta">
              {item}
              <button
                type="button"
                className="grid size-7 place-items-center rounded-pildora hover:bg-heliconia-bg hover:text-heliconia"
                aria-label={`Quitar ${item}`}
                onClick={() => setD((d) => ({ ...d, includes: d.includes.filter((_, j) => j !== i) }))}
              >
                <Icon path={ICONS.close} className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex gap-2">
        <input
          value={newInclude}
          onChange={(e) => setNewInclude(e.target.value)}
          className="campo"
          placeholder="Otro ítem (ej. Guía certificado)"
          aria-label="Otro ítem que incluye el plan"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="boton-icono" aria-label="Agregar ítem" onClick={add}>
          <Icon path={ICONS.plus} className="size-4" />
        </button>
      </div>
    </Section>
  );
}
