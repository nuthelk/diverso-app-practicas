import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { myAgency } from '@/features/agencies/api/agencies.api';
import { errorMessage } from '@/shared/api/errors';
import { notify } from '@/shared/lib/toast';
import type { Agency } from '@/features/agencies/model/agency';
import { myPayoutAccount, savePayoutAccount } from '../api/settlements.api';
import { validateAccount, type PayoutAccount, type AccountErrors } from '../model/settlements';

const emptyAccount = (): PayoutAccount => ({
  bank: '',
  accountType: 'ahorros',
  accountNumber: '',
  holder: '',
  documentType: 'NIT',
  documentNumber: '',
});

/**
 * La cuenta para dispersiones de la agencia: la carga (si ya existe), el borrador `account` que edita el formulario, sus
 * errores (visibles solo después del primer intento) y el guardado, que vuelve a Liquidaciones.
 */
export function usePayoutAccount() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [agency, setAgency] = useState<Agency | null>(null);
  const [exists, setExists] = useState(false);
  const [account, setAccount] = useState<PayoutAccount>(emptyAccount);
  const [attempted, setAttempted] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    // Si el efecto se repite (doble montaje de StrictMode) o se desmonta, la respuesta vieja se ignora.
    let active = true;
    (async () => {
      try {
        const ag = await myAgency();
        if (!active) return;
        setAgency(ag);
        const existing = ag ? await myPayoutAccount(ag.id) : null;
        if (!active) return;
        if (existing) {
          setAccount(existing);
          setExists(true);
        }
      } catch (e) {
        if (active) setError(errorMessage(e));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
      mounted.current = false;
    };
  }, []);

  const errors: AccountErrors = validateAccount(account);
  /** Un error se muestra solo después del primer intento de guardar. */
  const show = (message?: string) => (attempted ? message : undefined);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAttempted(true);
    setError('');
    if (Object.keys(errors).length > 0 || !agency) return;
    setSaving(true);
    try {
      await savePayoutAccount(agency.id, account);
      notify('Cuenta para dispersiones guardada.');
      navigate('/liquidaciones');
    } catch (err) {
      if (mounted.current) setError(errorMessage(err));
    } finally {
      if (mounted.current) setSaving(false);
    }
  }

  return { loading, saving, error, agency, exists, account, setAccount, errors, show, save };
}
