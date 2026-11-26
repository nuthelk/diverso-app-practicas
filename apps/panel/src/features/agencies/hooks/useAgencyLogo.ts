import { useRef, useState, type ChangeEvent } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { notify } from '@/shared/lib/toast';
import { removeLogo, uploadLogo } from '../api/agencies.api';
import { validateLogo } from '../model/logo';
import type { Agency } from '../model/agency';

/**
 * Subir, reemplazar o quitar el logo de la agencia: valida el archivo antes de subirlo, dice qué está haciendo
 * (`busy`) y avisa a quien lo usa con la URL nueva, o con null cuando se quitó.
 */
export function useAgencyLogo(agency: Agency, onUpdated: (logoUrl: string | null) => void) {
  const [busy, setBusy] = useState<'' | 'uploading' | 'removing'>('');
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  async function chosen(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = ''; // permite volver a elegir el mismo archivo
    if (!file) return;
    const invalid = validateLogo(file) ?? '';
    setError(invalid);
    if (invalid) return;
    setBusy('uploading');
    try {
      onUpdated(await uploadLogo(agency, file));
      notify('Logo actualizado.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy('');
    }
  }

  async function remove() {
    setError('');
    setBusy('removing');
    try {
      await removeLogo(agency);
      onUpdated(null);
      notify('Logo eliminado.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy('');
    }
  }

  return { busy, error, fileInput, chosen, remove, choose: () => fileInput.current?.click() };
}
