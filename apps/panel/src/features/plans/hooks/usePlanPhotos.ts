import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { myAgency } from '@/features/agencies/api/agencies.api';
import { errorMessage } from '@/shared/api/errors';
import { canvasEncoder } from '@/shared/lib/image-encoder';
import { removePlanPhotos, uploadPlanPhoto } from '../api/plan-photos.api';
import { compressPhoto, type CompressedPhoto } from '../model/photo-compression';
import { moveItem, photoSlots, validatePhotoFile } from '../model/photos';

/** Una foto elegida que todavía no es una URL del plan: se está optimizando, subiendo, o falló. */
export interface PendingPhoto {
  id: string;
  name: string;
  status: 'optimizing' | 'uploading' | 'failed';
  error: string;
}

export interface PlanPhotosController {
  /** URLs principales del borrador, en orden (la primera es la portada). */
  photos: string[];
  pending: PendingPhoto[];
  /** Avisos de la última vez que se agregaron fotos (archivos rechazados, tope alcanzado). */
  notices: string[];
  add: (files: File[]) => void;
  retry: (id: string) => void;
  discard: (id: string) => void;
  remove: (index: number) => void;
  move: (from: number, to: number) => void;
  /** Por qué no se puede guardar todavía ('' si se puede). */
  blockedReason: string;
}

/**
 * Las fotos del formulario de plan: se optimizan y suben apenas se eligen (de a una la optimización, que ocupa
 * memoria; las subidas en paralelo) y entran al borrador como URLs. Lleva la cuenta de lo subido en esta edición
 * para limpiar el Storage: `commitSaved` tras guardar borra lo propio que el plan dejó de usar, y al salir sin
 * guardar se borra lo subido que el plan guardado no usa. Nunca borra un archivo que el plan guardado sigue usando.
 */
export function usePlanPhotos(
  photos: string[],
  setPhotos: Dispatch<SetStateAction<string[]>>,
): PlanPhotosController & {
  /** Las fotos del plan tal como están guardadas (al abrirlo para editar). */
  setSaved: (urls: string[], agencyId: string) => void;
  /** Tras guardar: lo guardado pasa a ser la referencia y se borra lo propio que se quitó. */
  commitSaved: (urls: string[], agencyId: string) => void;
} {
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const [notices, setNotices] = useState<string[]>([]);
  /** El archivo de cada foto pendiente y, si ya se optimizó, el resultado (reintentar no vuelve a optimizar). */
  const jobs = useRef(new Map<string, { file: File; compressed?: CompressedPhoto }>());
  const savedPhotos = useRef<string[]>([]);
  /** URLs subidas en esta edición (aún no confirmadas por un guardado). */
  const uploaded = useRef(new Set<string>());
  const agencyId = useRef<Promise<string> | null>(null);
  const compressing = useRef<Promise<unknown>>(Promise.resolve());
  const nextId = useRef(0);
  const disposed = useRef(false);

  // Salir sin guardar: lo subido en esta edición que el plan guardado no usa se borra. Con StrictMode el efecto se
  // monta dos veces: al volver a montarse deja de estar «cerrado».
  useEffect(() => {
    disposed.current = false;
    return () => {
      disposed.current = true;
      const orphans = [...uploaded.current].filter((url) => !savedPhotos.current.includes(url));
      uploaded.current.clear();
      if (orphans.length > 0 && agencyId.current) {
        void agencyId.current.then((id) => removePlanPhotos(id, orphans), () => {});
      }
    };
  }, []);

  function currentAgencyId(): Promise<string> {
    agencyId.current ??= myAgency().then((agency) => {
      if (!agency) throw new Error('No se encontró tu agencia.');
      return agency.id;
    });
    // Si falló (sin conexión), el próximo intento vuelve a preguntar.
    agencyId.current.catch(() => (agencyId.current = null));
    return agencyId.current;
  }

  function update(id: string, change: Partial<PendingPhoto>) {
    setPending((list) => list.map((p) => (p.id === id ? { ...p, ...change } : p)));
  }

  /** Optimiza en fila: decodificar varias fotos de 12 MP a la vez puede agotar la memoria de un teléfono. */
  function compressInTurn(file: File): Promise<CompressedPhoto> {
    const run = compressing.current.then(() => compressPhoto(file, canvasEncoder));
    compressing.current = run.catch(() => {});
    return run;
  }

  async function process(id: string) {
    const job = jobs.current.get(id);
    if (!job) return;
    try {
      if (!job.compressed) {
        update(id, { status: 'optimizing', error: '' });
        job.compressed = await compressInTurn(job.file);
        if (disposed.current) return; // se salió del formulario: no se sube
      }
      update(id, { status: 'uploading', error: '' });
      const agency = await currentAgencyId();
      const url = await uploadPlanPhoto(agency, job.compressed);
      if (disposed.current || !jobs.current.has(id)) {
        // Se salió del formulario mientras subía: nadie la va a guardar.
        void removePlanPhotos(agency, [url]);
        return;
      }
      jobs.current.delete(id);
      uploaded.current.add(url);
      setPending((list) => list.filter((p) => p.id !== id));
      setPhotos((list) => [...list, url]);
    } catch (e) {
      if (!disposed.current) update(id, { status: 'failed', error: errorMessage(e) });
    }
  }

  const setSaved = useCallback((urls: string[], id: string) => {
    savedPhotos.current = [...urls];
    agencyId.current ??= Promise.resolve(id);
  }, []);

  const commitSaved = useCallback((urls: string[], id: string) => {
    const removed = [...new Set([...savedPhotos.current, ...uploaded.current])].filter((url) => !urls.includes(url));
    savedPhotos.current = [...urls];
    uploaded.current.clear();
    if (removed.length > 0) void removePlanPhotos(id, removed);
  }, []);

  function add(files: File[]) {
    const messages: string[] = [];
    const valid = files.filter((file) => {
      const problem = validatePhotoFile(file);
      if (problem) messages.push(`${file.name}: ${problem}`);
      return !problem;
    });
    const { accepted, notice } = photoSlots(photos.length + jobs.current.size, valid.length);
    if (notice) messages.push(notice);
    setNotices(messages);

    const added: PendingPhoto[] = valid.slice(0, accepted).map((file) => {
      const id = `photo-${++nextId.current}`;
      jobs.current.set(id, { file });
      return { id, name: file.name, status: 'optimizing', error: '' };
    });
    if (added.length === 0) return;
    setPending((list) => [...list, ...added]);
    for (const p of added) void process(p.id);
  }

  return {
    photos,
    pending,
    notices,
    add,
    retry: (id) => void process(id),
    discard: (id) => {
      jobs.current.delete(id);
      setPending((list) => list.filter((p) => p.id !== id));
      setNotices([]); // «llegaste al máximo» ya no es cierto
    },
    // Quitar no borra el archivo: si no se guarda, el plan guardado lo sigue usando. Se limpia al guardar o al salir.
    remove: (index) => {
      setPhotos((list) => list.filter((_, i) => i !== index));
      setNotices([]);
    },
    move: (from, to) => setPhotos((list) => moveItem(list, from, to)),
    blockedReason: pending.some((p) => p.status !== 'failed')
      ? 'Espera a que terminen de subir las fotos.'
      : pending.length > 0
        ? 'Reintenta o quita las fotos que no se subieron.'
        : '',
    setSaved,
    commitSaved,
  };
}
