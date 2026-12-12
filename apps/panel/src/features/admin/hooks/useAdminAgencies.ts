import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { notify } from '@/shared/lib/toast';
import { useLiveRefresh } from '@/shared/lib/useLiveRefresh';
import { proseDate } from '@/shared/lib/format';
import { suggestedValidity, type Agency, type VerificationLog } from '@/features/agencies/model/agency';
import { agencyCounts, filterAgencies, type AgencyFilter } from '@/features/agencies/model/verification';
import {
  allAgencies,
  verifyAgency,
  rejectAgency,
  updateValidity,
  verificationHistory,
} from '../api/admin.api';
import { initialValidity, type ActionType } from '../model/admin';

type Action = { type: ActionType; agency: Agency };

/**
 * La cola de verificación de agencias: carga, filtro y búsqueda, la agencia seleccionada de la lista (la primera de la
 * cola mientras no se elija otra), la acción en curso sobre ella (verificar, rechazar o renovar la vigencia del RNT) con
 * los campos de su formulario, y el historial desplegado.
 */
export function useAdminAgencies() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [filter, setFilter] = useState<AgencyFilter>('pending');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Si la persona eligió un filtro, recargar no se lo cambia (no se dibuja: basta una ref).
  const filterChosen = useRef(false);

  const [action, setAction] = useState<Action | null>(null);
  const [validityDate, setValidityDate] = useState(suggestedValidity);
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [actionError, setActionError] = useState('');

  const [openHistory, setOpenHistory] = useState<string | null>(null);
  const [history, setHistory] = useState<VerificationLog[]>([]);
  // Después de un `await` se lee el historial abierto en ese momento, no el del render viejo.
  const openHistoryRef = useRef(openHistory);
  openHistoryRef.current = openHistory;

  // Solo la última carga escribe: una respuesta vieja (o llegada tras desmontar) se ignora.
  const lastLoad = useRef(0);
  const mounted = useRef(true);

  /** Muestra la lista traída; si la persona no eligió una cola, abre en la más útil: pendientes, luego RNT por renovar. */
  const show = useCallback((fresh: Agency[]) => {
    setAgencies(fresh);
    if (!filterChosen.current) {
      const counts = agencyCounts(fresh);
      setFilter(counts.pending > 0 ? 'pending' : counts.attention > 0 ? 'attention' : 'all');
    }
  }, []);

  const load = useCallback(async () => {
    const thisLoad = ++lastLoad.current;
    const isCurrent = () => mounted.current && thisLoad === lastLoad.current;
    setLoading(true);
    setError('');
    try {
      const fresh = await allAgencies();
      if (isCurrent()) show(fresh);
    } catch (e) {
      if (isCurrent()) setError(errorMessage(e));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [show]);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  // Al volver a la ventana o con «Actualizar datos»: sin marcadores y sin tocar el formulario ni el historial abiertos.
  // Si falla, se sigue viendo la lista de antes y la promesa se rechaza; tras un error de carga, traerla lo quita. No
  // pisa otra carga: si mientras tanto empezó una, se descarta esta respuesta.
  useLiveRefresh(async () => {
    if (loading) return;
    const own = lastLoad.current;
    const fresh = await allAgencies();
    if (!mounted.current || own !== lastLoad.current) return;
    show(fresh);
    setError('');
  });

  const counts = agencyCounts(agencies);
  const visible = filterAgencies(agencies, filter, search);
  const verified = agencies.filter((a) => a.estado_verificacion === 'verificado');
  /** La elegida si sigue en la cola a la vista; si no (otro filtro, una búsqueda, ya verificada), la primera. */
  const selected = visible.find((a) => a.id === selectedId) ?? visible[0] ?? null;

  function chooseFilter(value: AgencyFilter) {
    setFilter(value);
    filterChosen.current = true;
  }

  /** Elige otra agencia de la lista: el formulario abierto sobre la anterior se cierra sin guardar. */
  function select(a: Agency) {
    setSelectedId(a.id);
    if (action && action.agency.id !== a.id) setAction(null);
  }

  function open(type: ActionType, a: Agency) {
    setAction({ type, agency: a });
    setValidityDate(initialValidity(a, type));
    setReason('');
    setConfirmed(false);
    setActionError('');
  }

  async function execute(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!action) return;
    setProcessing(true);
    setActionError('');
    const { type, agency } = action;
    try {
      if (type === 'verify') {
        await verifyAgency(agency.id, validityDate);
        notify(`${agency.nombre} verificada hasta el ${proseDate(validityDate)}.`);
      } else if (type === 'renew') {
        await updateValidity(agency.id, validityDate);
        notify(`Vigencia del RNT de ${agency.nombre} actualizada.`);
      } else {
        await rejectAgency(agency.id, reason.trim());
        notify(`${agency.nombre} quedó rechazada. Verá el motivo en su panel.`);
      }
      setAction(null);
      await load();
      if (openHistoryRef.current === agency.id) {
        const fresh = await verificationHistory(agency.id);
        if (mounted.current) setHistory(fresh);
      }
    } catch (err) {
      if (mounted.current) setActionError(errorMessage(err));
    } finally {
      if (mounted.current) setProcessing(false);
    }
  }

  async function toggleHistory(a: Agency) {
    if (openHistoryRef.current === a.id) {
      setOpenHistory(null);
      openHistoryRef.current = null;
      return;
    }
    setOpenHistory(a.id);
    openHistoryRef.current = a.id;
    setHistory([]);
    try {
      const fresh = await verificationHistory(a.id);
      // Si mientras tanto se abrió otro historial (o se cerró), esta respuesta ya no corresponde.
      if (mounted.current && openHistoryRef.current === a.id) setHistory(fresh);
    } catch (e) {
      notify(errorMessage(e));
    }
  }

  return {
    loading,
    error,
    filter,
    counts,
    visible,
    verified,
    selected,
    select,
    search,
    setSearch,
    chooseFilter,
    reload: load,
    action,
    validityDate,
    setValidityDate,
    reason,
    setReason,
    confirmed,
    setConfirmed,
    processing,
    actionError,
    open,
    cancel: () => setAction(null),
    execute,
    openHistory,
    history,
    toggleHistory,
  };
}
