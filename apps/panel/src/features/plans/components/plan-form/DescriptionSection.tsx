import type { Dispatch, SetStateAction } from 'react';
import Field from '@/shared/ui/Field';
import type { PlanDraft } from '../../model/plan';
import Section from './Section';

export default function DescriptionSection({ d, setD }: { d: PlanDraft; setD: Dispatch<SetStateAction<PlanDraft>> }) {
  return (
    <Section title="Resumen y descripción">
      <div className="space-y-3">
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
              rows={4}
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
    </Section>
  );
}
