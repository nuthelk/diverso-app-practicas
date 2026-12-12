import Empty from '@/shared/ui/Empty';
import { cop } from '@/shared/lib/format';
import { itemTypeHelp, itemTypeLabel, statusNote, type SettlementDetail } from '../model/settlements';
import SettlementItems from './SettlementItems';

/** Lo que se resta (comisión, anticipos) lleva el signo menos; un cero o un ajuste negativo se escribe tal cual. */
const minus = (value: number) => (value > 0 ? `− ${cop(value)}` : cop(value));

/**
 * El cuerpo del detalle de una liquidación, sin su encabezado: la nota de estado, las cuentas (bruto, comisión, neto,
 * anticipos y a pagar), el detalle por reserva y la explicación de los conceptos especiales. Lo comparten el detalle
 * junto a la lista y la página de una liquidación. Con `onSelect`, el enlace a la liquidación que absorbió esta no
 * sale de la página: la elige en la lista.
 */
export default function SettlementBody({
  settlement,
  onSelect,
}: {
  settlement: SettlementDetail;
  onSelect?: (id: string) => void;
}) {
  /** Los conceptos especiales que aparecen en esta liquidación, cada uno con su frase de ayuda. */
  const helps = [...new Set(settlement.liquidacion_items.map((it) => it.tipo))].flatMap((type) => {
    const help = itemTypeHelp(type);
    return help ? [{ type, help }] : [];
  });
  const note = statusNote(settlement);
  const absorbedBy = settlement.compensada_en;

  return (
    <>
      {note && (
        <p className="mx-4.5 mb-3 rounded-block bg-sunken px-3.5 py-2.5 text-detail text-ink-2" role="status">
          {note}{' '}
          {absorbedBy && (
            <a
              className="link"
              href={'#/liquidaciones/' + absorbedBy}
              onClick={
                onSelect &&
                ((e) => {
                  e.preventDefault();
                  onSelect(absorbedBy);
                })
              }
            >
              Ver la liquidación que la absorbió
            </a>
          )}
        </p>
      )}

      <dl className="mx-4.5 mb-3.5 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-body">
        <dt className="text-ink-3">Bruto</dt>{' '}
        <dd className="figure text-right">{cop(settlement.monto_bruto)}</dd>{' '}
        <dt className="text-ink-3">Comisión</dt>{' '}
        <dd className="figure text-right">{minus(settlement.comision)}</dd>{' '}
        <dt className="text-ink-3">Neto</dt>{' '}
        <dd className="figure text-right">{cop(settlement.monto_neto)}</dd>{' '}
        <dt className="text-ink-3">Anticipos ya entregados</dt>{' '}
        <dd className="figure text-right">{minus(settlement.anticipos_descontados)}</dd>{' '}
        <dd aria-hidden="true" className="col-span-2 h-px bg-line"></dd>{' '}
        <dt className="font-semibold">A pagar</dt>{' '}
        <dd className="figure text-right text-section font-semibold">{cop(settlement.monto_a_pagar)}</dd>
      </dl>

      <h3 className="border-t border-line px-4.5 pt-3 pb-2 font-sans text-detail font-semibold">Detalle por reserva</h3>
      {settlement.liquidacion_items.length === 0 ? (
        <Empty icon="receipt" title="Sin reservas" message="Esta liquidación no tiene reservas asociadas." />
      ) : (
        <SettlementItems items={settlement.liquidacion_items} compact />
      )}

      {helps.length > 0 && (
        <ul className="space-y-1 border-t border-line px-4.5 py-3 text-detail text-ink-2">
          {helps.map(({ type, help }) => (
            <li key={type}>
              <strong className="font-bold text-ink">{itemTypeLabel(type)}:</strong> {help}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
