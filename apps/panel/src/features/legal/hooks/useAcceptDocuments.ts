import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { errorMessage } from '@/shared/api/errors';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import { pendingConsents, recordConsent } from '../api/legal.api';

/**
 * El formulario de «Antes de continuar»: las dos autorizaciones, el intento de envío y el guardado de cada
 * consentimiento pendiente. Al terminar vuelve al Starter, que decide a dónde sigue la cuenta.
 */
export function useAcceptDocuments() {
  const navigate = useNavigate();
  const [privacy, setPrivacy] = useState(false);
  const [terms, setTerms] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [attempted, setAttempted] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const afterRender = useAfterRender();

  async function accept(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAttempted(true);
    if (!privacy || !terms) {
      // Ya dibujadas como inválidas, el foco va a la primera casilla sin marcar.
      afterRender(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setSaving(true);
    setError('');
    try {
      const pending = await pendingConsents();
      for (const kind of pending) await recordConsent(kind);
      navigate('/starter');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return { privacy, setPrivacy, terms, setTerms, saving, error, attempted, form, accept };
}
