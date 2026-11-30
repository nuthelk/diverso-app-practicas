import { useRef, useState, type Dispatch, type FormEvent, type KeyboardEvent, type SetStateAction } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { notify } from '@/shared/lib/toast';
import { confirm } from '@/shared/lib/confirm';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import { updateAgencyDetails } from '../api/agencies.api';
import { notifyAgencyChange } from '../model/agency-changes';
import { normalizeAgencyDetails, validateAgencyDetails, type AgencyDetails } from '../model/agency-details';
import { detailsFromAgency, detailsToRow } from '../api/agency-row';
import type { Agency } from '../model/agency';

/**
 * Edición de los datos de contacto del perfil: el borrador es lo que se escribe; `agency` sigue siendo lo guardado.
 * Al guardar actualiza la copia en pantalla (`setAgency`) y avisa al marco que la agencia cambió.
 */
export function useAgencyDetailsEditor(agency: Agency | null, setAgency: Dispatch<SetStateAction<Agency | null>>) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<AgencyDetails>({
    name: '',
    city: '',
    phone: '',
    email: '',
    whatsapp: '',
    description: '',
  });
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);

  /** El foco va a donde corresponde cuando el formulario (o el botón «Editar») ya está dibujado. */
  const afterRender = useAfterRender();

  /** Sin intento de guardado no se marca nada; después se actualiza al corregir cada campo. */
  const issues = attempted ? validateAgencyDetails(draft) : [];
  const errorFor = (field: string) => issues.find((f) => f.field === field)?.message;
  const missing = new Intl.ListFormat('es', { type: 'conjunction' }).format(issues.map((f) => f.summary));
  const hasChanges = (() => {
    if (!agency) return false;
    const original = detailsFromAgency(agency);
    return (Object.keys(original) as (keyof AgencyDetails)[]).some((k) => draft[k] !== original[k]);
  })();

  /** Cambia un campo del borrador (el `onChange` de su input controlado). */
  const change = (field: keyof AgencyDetails, value: string) => setDraft((b) => ({ ...b, [field]: value }));

  function startEditing() {
    if (!agency) return;
    setDraft(detailsFromAgency(agency));
    setAttempted(false);
    setSaveError('');
    setEditing(true);
    afterRender(() => form.current?.querySelector<HTMLElement>('input')?.focus());
  }

  function stopEditing() {
    setEditing(false);
    afterRender(() => editButton.current?.focus());
  }

  /** Escape no descarta en silencio: sin cambios cierra; con cambios pregunta antes. */
  async function handleKeyDown(e: KeyboardEvent<HTMLFormElement>) {
    if (e.key !== 'Escape' || saving) return;
    const discard =
      !hasChanges ||
      (await confirm({
        title: '¿Descartar los cambios?',
        message: 'Lo que escribiste no se guardará.',
        confirmLabel: 'Descartar',
        cancelLabel: 'Seguir editando',
        danger: true,
      }));
    if (discard) stopEditing();
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!agency || saving) return;
    setAttempted(true);
    // `issues` todavía es la del dibujo anterior: se decide con la validación del borrador actual.
    if (validateAgencyDetails(draft).length > 0) {
      afterRender(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      const details = normalizeAgencyDetails(draft);
      await updateAgencyDetails(agency.id, details);
      setAgency({ ...agency, ...detailsToRow(details) });
      notify('Datos guardados');
      notifyAgencyChange();
      stopEditing();
    } catch (e) {
      setSaveError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return {
    editing,
    draft,
    change,
    issues,
    errorFor,
    missing,
    saving,
    saveError,
    form,
    editButton,
    startEditing,
    stopEditing,
    handleKeyDown,
    save,
  };
}
