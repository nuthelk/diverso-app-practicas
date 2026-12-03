import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { useLiveRefresh } from '@/shared/lib/useLiveRefresh';
import { settlementDetail } from '../api/settlements.api';
import type { SettlementDetail } from '../model/settlements';

/** Una liquidación con sus reservas. Se vuelve a pedir si cambia el `id` (la respuesta del id anterior se ignora). */
export function useSettlementDetail(id: string) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [settlement, setSettlement] = useState<SettlementDetail | null>(null);
  /** Cuenta las cargas del efecto: una recarga en silencio que llega después de otra carga (otro `id`) se descarta. */
  const loads = useRef(0);

  useEffect(() => {
    let active = true;
    loads.current++;
    setLoading(true);
    setError('');
    settlementDetail(id)
      .then((l) => active && setSettlement(l))
      .catch((e) => active && setError(errorMessage(e)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
      loads.current++;
    };
  }, [id]);

  // Al volver a la ventana o con «Actualizar datos» (p. ej. ya se dispersó): sin marcadores; si falla, se sigue viendo
  // la de antes y la promesa se rechaza. Tras un error de carga, traerla lo quita.
  useLiveRefresh(async () => {
    if (loading) return;
    const own = loads.current;
    const fresh = await settlementDetail(id);
    if (own !== loads.current) return;
    setSettlement(fresh);
    setError('');
  });

  return { loading, error, settlement };
}
