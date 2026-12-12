import { useId, useState, type Dispatch, type SetStateAction } from 'react';
import Field from '@/shared/ui/Field';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { addInclude, type PlanDraft } from '../../model/plan';
import Section from './Section';

const TOGGLES = [
  ['includesTransport', 'Transporte'],
  ['includesFood', 'Comida'],
  ['includesLodging', 'Hospedaje'],
] as const;

type Props = { d: PlanDraft; setD: Dispatch<SetStateAction<PlanDraft>> };

/** Cómo se cuenta el plan (resumen y descripción) y, al lado en una columna ancha, qué incluye el precio. */
export default function ExperienceSection({ d, setD }: Props) {
  return (
    <Section section="experience" description="Cuenta qué vivirá el viajero.">
      <div className="grid items-start gap-6 @xl:grid-cols-2">
        <div className="space-y-4">
          <Field
            label="Resumen corto"
            control={(attrs) => (
              <input
                {...attrs}
                value={d.summary}
                onChange={(e) => {
                  const summary = e.target.value;
                  setD((d) => ({ ...d, summary }));
                }}
                className="field"
                placeholder="Una frase que venda el plan"
              />
            )}
          />
          <Field
            label="Descripción completa"
            control={(attrs) => (
              <textarea
                {...attrs}
                rows={5}
                value={d.description}
                onChange={(e) => {
                  const description = e.target.value;
                  setD((d) => ({ ...d, description }));
                }}
                className="field resize-none"
              />
            )}
          />
        </div>
        <Includes d={d} setD={setD} />
      </div>
    </Section>
  );
}

/** Interruptores de transporte/comida/hospedaje y la lista de ítems extra que incluye el plan. */
function Includes({ d, setD }: Props) {
  const uid = useId();
  const [newInclude, setNewInclude] = useState('');

  function add() {
    const list = addInclude(d.includes, newInclude);
    if (list) {
      setD((d) => ({ ...d, includes: list }));
      setNewInclude('');
    }
  }

  return (
    <div role="group" aria-labelledby={`${uid}-title`} className="@xl:border-l @xl:border-line @xl:pl-6">
      <h3 id={`${uid}-title`} className="field-label">
        Qué incluye el precio
      </h3>
      <div className="flex flex-wrap gap-x-6 gap-y-3 pt-1">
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
            <li key={item} className="inline-flex items-center gap-1 rounded-pill bg-bar py-1 pr-1.5 pl-3.5 font-semibold text-ink">
              {item}
              <button
                type="button"
                className="grid size-7 place-items-center rounded-pill hover:bg-bad-soft hover:text-bad"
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
          className="field"
          placeholder="Otro ítem (ej. Guía certificado)"
          aria-label="Otro ítem que incluye el plan"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="icon-button" aria-label="Agregar ítem" onClick={add}>
          <Icon path={ICONS.plus} className="size-4" />
        </button>
      </div>
    </div>
  );
}
