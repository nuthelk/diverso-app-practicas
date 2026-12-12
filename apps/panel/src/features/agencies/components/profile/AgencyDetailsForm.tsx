import type { ReactNode } from 'react';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Field from '@/shared/ui/Field';
import Icon from '@/shared/ui/Icon';
import { ICONS, type IconName } from '@/shared/ui/icons';
import type { useAgencyDetailsEditor } from '../../hooks/useAgencyDetailsEditor';

/** Un campo con su ícono a la izquierda (teléfono, correo, WhatsApp). */
function WithIcon({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <span className="relative block">
      <Icon path={ICONS[icon]} className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
      {children}
    </span>
  );
}

/**
 * El formulario de los datos de contacto y la descripción: valida al guardar (resume lo que falta y marca cada campo),
 * dice el error del servidor y no guarda dos veces. El estado y las reglas viven en `useAgencyDetailsEditor`.
 */
export default function AgencyDetailsForm({ editor }: { editor: ReturnType<typeof useAgencyDetailsEditor> }) {
  const { draft, change, issues, errorFor, missing, saving, saveError, form, stopEditing, handleKeyDown, save } = editor;

  return (
    // Escape llega desde los campos del formulario (el diálogo de confirmación vive fuera de él).
    <form ref={form} className="grid gap-4 sm:grid-cols-2" onSubmit={save} onKeyDown={handleKeyDown} noValidate>
      {issues.length > 0 && <ErrorAlert className="sm:col-span-2">Para guardar falta completar {missing}.</ErrorAlert>}
      {saveError && <ErrorAlert className="sm:col-span-2">{saveError}</ErrorAlert>}

      <Field
        label="Nombre de la agencia"
        error={errorFor('name')}
        control={(a) => (
          <input {...a} value={draft.name} onChange={(e) => change('name', e.target.value)} className="field" autoComplete="organization" />
        )}
      />
      <Field
        label="Ciudad"
        error={errorFor('city')}
        control={(a) => (
          <input {...a} value={draft.city} onChange={(e) => change('city', e.target.value)} className="field" autoComplete="address-level2" />
        )}
      />
      <Field
        label="Teléfono"
        error={errorFor('phone')}
        control={(a) => (
          <WithIcon icon="phone">
            <input
              {...a}
              value={draft.phone}
              onChange={(e) => change('phone', e.target.value)}
              className="field pl-9"
              type="tel"
              autoComplete="tel"
            />
          </WithIcon>
        )}
      />
      <Field
        label="Correo de contacto"
        error={errorFor('email')}
        control={(a) => (
          <WithIcon icon="mail">
            <input
              {...a}
              value={draft.email}
              onChange={(e) => change('email', e.target.value)}
              className="field pl-9"
              type="email"
              autoComplete="email"
            />
          </WithIcon>
        )}
      />
      <Field
        label="WhatsApp (opcional)"
        control={(a) => (
          <WithIcon icon="message">
            <input
              {...a}
              value={draft.whatsapp}
              onChange={(e) => change('whatsapp', e.target.value)}
              placeholder="+57…"
              className="field pl-9"
              type="tel"
            />
          </WithIcon>
        )}
      />
      <Field
        className="sm:col-span-2"
        label="Descripción (opcional)"
        control={(a) => (
          <textarea
            {...a}
            rows={4}
            value={draft.description}
            onChange={(e) => change('description', e.target.value)}
            className="field resize-none"
            placeholder="Qué tipo de experiencias ofreces y desde cuándo operas."
          ></textarea>
        )}
      />

      <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
        <button type="button" className="btn btn-secondary" disabled={saving} onClick={stopEditing}>
          Cancelar
        </button>{' '}
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </div>
    </form>
  );
}
