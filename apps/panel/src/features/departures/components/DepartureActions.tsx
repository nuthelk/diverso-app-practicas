import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { csvFileName, travelersCsv } from '../model/csv';
import type { DepartureSheet } from '../model/departure';

/**
 * Baja la lista como archivo CSV: un enlace temporal a un Blob, dentro del documento (Firefox lo exige para descargar) solo
 * mientras se hace clic. La URL se suelta después, no en el mismo instante: el navegador aún tiene que leer el Blob.
 */
function downloadCsv({ plan, date, bookings }: DepartureSheet) {
  const url = URL.createObjectURL(new Blob([travelersCsv(bookings, date.fecha)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = csvFileName(plan.titulo, date.fecha);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * Las acciones de la salida: «Descargar CSV», «Descargar PDF» (la misma impresión del navegador, donde se elige «Guardar
 * como PDF»), «Imprimir manifiesto» y, si todavía se puede, «Cancelar salida».
 */
export default function DepartureActions({
  sheet,
  canCancel,
  onCancel,
}: {
  sheet: DepartureSheet;
  canCancel: boolean;
  onCancel: () => void;
}) {
  return (
    <>
      <button
        type="button"
        className="btn btn-secondary"
        title="Solo reservas pagadas. Lleva datos personales: úsala para operar el viaje y el seguro."
        onClick={() => downloadCsv(sheet)}
      >
        <Icon path={ICONS.download} className="size-4" />
        Descargar CSV
      </button>
      <button
        type="button"
        className="btn btn-secondary"
        title={'Elige "Guardar como PDF" en la ventana de impresión'}
        onClick={() => window.print()}
      >
        <Icon path={ICONS.download} className="size-4" />
        Descargar PDF
      </button>
      <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
        <Icon path={ICONS.printer} className="size-4" />
        Imprimir manifiesto
      </button>
      {canCancel && (
        <button type="button" className="btn btn-danger" onClick={onCancel}>
          <Icon path={ICONS.ban} className="size-4" />
          Cancelar salida
        </button>
      )}
    </>
  );
}
