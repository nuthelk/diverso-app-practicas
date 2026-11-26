import { useCallback, useEffect, useRef, useState } from 'react';
import { payoutAccountSummaries, settlementDetail } from '@/features/settlements/api/settlements.api';
import { errorMessage } from '@/shared/api/errors';
import { notify } from '@/shared/lib/toast';
import {
  filterSettlements,
  previousWeek,
  type PayoutAccountSummary,
  type SettlementsFilter,
  type Settlement,
  type SettlementItem,
} from '@/features/settlements/model/settlements';
import type { Agency } from '@/features/agencies/model/agency';
import {
  todasLasAgencias,
  todasLiquidaciones,
  generarLiquidaciones,
  generarAnticipos,
  ejecutarLiquidacion,
  bloquearAnticipo,
} from '../api/admin.api';
import { avisoAnticiposGenerados, avisoSemanaGenerada } from '../model/admin';

/**
 * Las dispersiones de prueba: liquidaciones de todas las agencias con su filtro, el generador manual (semana y
 * anticipos), la confirmación antes de ejecutar una dispersión, las reservas desplegadas y el bloqueo de anticipos.
 */
export function useAdminDispersiones() {
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [liquidaciones, setLiquidaciones] = useState<Settlement[]>([]);
  const [agencias, setAgencias] = useState<Agency[]>([]);
  const [cuentas, setCuentas] = useState<PayoutAccountSummary[]>([]);
  const [filtro, setFiltro] = useState<SettlementsFilter>('pending');

  const [semana, setSemana] = useState(previousWeek);
  const [generando, setGenerando] = useState(false);

  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [ejecutando, setEjecutando] = useState(false);
  const [errorAccion, setErrorAccion] = useState('');

  const [abierta, setAbierta] = useState<string | null>(null);
  const [items, setItems] = useState<SettlementItem[]>([]);
  // Después de un `await` se lee la liquidación desplegada en ese momento, no la del render viejo.
  const abiertaRef = useRef(abierta);
  abiertaRef.current = abierta;

  // Solo la última carga escribe: una respuesta vieja (o llegada tras desmontar) se ignora.
  const ultimaCarga = useRef(0);
  const montado = useRef(true);

  const cargar = useCallback(async () => {
    const esta = ++ultimaCarga.current;
    const vigente = () => montado.current && esta === ultimaCarga.current;
    setCargando(true);
    setError('');
    try {
      const [liqs, ags, cts] = await Promise.all([todasLiquidaciones(), todasLasAgencias(), payoutAccountSummaries()]);
      if (!vigente()) return;
      setLiquidaciones(liqs);
      setAgencias(ags);
      setCuentas(cts);
    } catch (e) {
      if (vigente()) setError(errorMessage(e));
    } finally {
      if (vigente()) setCargando(false);
    }
  }, []);

  useEffect(() => {
    montado.current = true;
    cargar();
    return () => {
      montado.current = false;
    };
  }, [cargar]);

  const visibles = filterSettlements(liquidaciones, filtro);
  const conteos: Record<SettlementsFilter, number> = {
    pending: filterSettlements(liquidaciones, 'pending').length,
    paid: filterSettlements(liquidaciones, 'paid').length,
    all: liquidaciones.length,
  };
  const porConfirmar = liquidaciones.find((l) => l.id === confirmando);
  const cuentaDe = (agencyId: string) => cuentas.find((c) => c.agency_id === agencyId);
  const verificadas = agencias.filter((a) => a.estado_verificacion === 'verificado');

  async function generarSemana() {
    setGenerando(true);
    try {
      notify(avisoSemanaGenerada(await generarLiquidaciones(semana)));
      await cargar();
    } catch (e) {
      notify(errorMessage(e));
    } finally {
      if (montado.current) setGenerando(false);
    }
  }

  async function anticiposAhora() {
    setGenerando(true);
    try {
      notify(avisoAnticiposGenerados(await generarAnticipos()));
      await cargar();
    } catch (e) {
      notify(errorMessage(e));
    } finally {
      if (montado.current) setGenerando(false);
    }
  }

  async function ejecutar(l: Settlement) {
    setEjecutando(true);
    setErrorAccion('');
    try {
      const r = await ejecutarLiquidacion(l.id);
      notify(`Dispersión de prueba registrada: ${r.referencia_prueba}`);
      setConfirmando(null);
      await cargar();
    } catch (e) {
      if (montado.current) setErrorAccion(errorMessage(e));
    } finally {
      if (montado.current) setEjecutando(false);
    }
  }

  function confirmar(l: Settlement) {
    setConfirmando(l.id);
    setErrorAccion('');
  }

  async function alternarItems(l: Settlement) {
    if (abiertaRef.current === l.id) {
      setAbierta(null);
      abiertaRef.current = null;
      return;
    }
    setAbierta(l.id);
    abiertaRef.current = l.id;
    setItems([]);
    try {
      const nuevos = (await settlementDetail(l.id))?.liquidacion_items ?? [];
      // Si mientras tanto se desplegó otra (o se cerró), esta respuesta ya no corresponde.
      if (montado.current && abiertaRef.current === l.id) setItems(nuevos);
    } catch (e) {
      notify(errorMessage(e));
    }
  }

  async function alternarBloqueo(a: Agency) {
    const bloquear = !a.anticipo_bloqueado;
    try {
      await bloquearAnticipo(a.id, bloquear);
      notify(bloquear ? `Anticipos de ${a.nombre} bloqueados.` : `Anticipos de ${a.nombre} habilitados.`);
      setAgencias((previas) => previas.map((x) => (x.id === a.id ? { ...x, anticipo_bloqueado: bloquear } : x)));
    } catch (e) {
      notify(errorMessage(e));
    }
  }

  return {
    cargando,
    error,
    recargar: cargar,
    filtro,
    setFiltro,
    conteos,
    visibles,
    verificadas,
    cuentaDe,
    semana,
    setSemana,
    generando,
    generarSemana,
    anticiposAhora,
    abierta,
    items,
    alternarItems,
    alternarBloqueo,
    porConfirmar,
    confirmar,
    cancelarConfirmacion: () => setConfirmando(null),
    ejecutando,
    errorAccion,
    ejecutar,
  };
}
