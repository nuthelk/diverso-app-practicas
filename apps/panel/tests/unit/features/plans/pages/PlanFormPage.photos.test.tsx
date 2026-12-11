import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { agency, plan, text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/agencies/api/agencies.api', () => ({ myAgency: vi.fn() }));
vi.mock('@/features/plans/api/plans.api', () => ({ myPlans: vi.fn(), createPlan: vi.fn(), updatePlan: vi.fn() }));
vi.mock('@/features/plans/api/plan-photos.api', () => ({ uploadPlanPhoto: vi.fn(), removePlanPhotos: vi.fn() }));
// jsdom no tiene canvas: la compresión se prueba aparte (photo-compression.test.ts) con un codificador falso.
vi.mock('@/features/plans/model/photo-compression', () => ({ compressPhoto: vi.fn() }));

import { myAgency } from '@/features/agencies/api/agencies.api';
import { createPlan, myPlans, updatePlan } from '@/features/plans/api/plans.api';
import { removePlanPhotos, uploadPlanPhoto } from '@/features/plans/api/plan-photos.api';
import { compressPhoto, type CompressedPhoto } from '@/features/plans/model/photo-compression';
import PlanFormPage from '@/features/plans/pages/PlanFormPage';

const myAgencyMock = vi.mocked(myAgency);
const myPlansMock = vi.mocked(myPlans);
const createMock = vi.mocked(createPlan);
const updateMock = vi.mocked(updatePlan);
const uploadMock = vi.mocked(uploadPlanPhoto);
const removeMock = vi.mocked(removePlanPhotos);
const compressMock = vi.mocked(compressPhoto);

const STORAGE = 'http://127.0.0.1:54331/storage/v1/object/public/plan-photos';
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ours = (n: number, agencyId = 'ag-7') => `${STORAGE}/${agencyId}/${uuid(n)}.webp`;
const card = (n: number, agencyId = 'ag-7') => `${STORAGE}/${agencyId}/${uuid(n)}-640.webp`;
const SEED = 'https://picsum.photos/seed/guatape/1200/800';

const COMPRESSED: CompressedPhoto = {
  extension: 'webp',
  contentType: 'image/webp',
  main: { blob: new Blob(['m'], { type: 'image/webp' }), width: 1600, height: 1200 },
  card: { blob: new Blob(['c'], { type: 'image/webp' }), width: 960, height: 640 },
};

const jpg = (name: string) => new File([new Uint8Array(100)], name, { type: 'image/jpeg' });

/** Una promesa que la prueba resuelve cuando quiere (para ver «Optimizando…» y «Subiendo…»). */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Deja que React termine de dibujar lo que quedó pendiente (promesas resueltas fuera de un evento). */
const flush = () => act(async () => {});

let uploaded = 0;
beforeEach(() => {
  uploaded = 0;
  myAgencyMock.mockResolvedValue(agency({ id: 'ag-7' }));
  compressMock.mockResolvedValue(COMPRESSED);
  uploadMock.mockImplementation(async () => ours(++uploaded));
  removeMock.mockResolvedValue();
  createMock.mockResolvedValue('plan-1');
  updateMock.mockResolvedValue();
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const renderForm = (planId?: string) =>
  renderWithRoute(<PlanFormPage planId={planId} />, { route: planId ? `/planes/editar/${planId}` : '/planes/nuevo' });

async function renderEdit(fotos: string[]) {
  myPlansMock.mockResolvedValue([{ ...plan('Guatapé', []), id: 'p-1', agency_id: 'ag-7', fotos }]);
  const r = renderForm('p-1');
  await screen.findByText('Editar plan');
  return r;
}

const fileInput = () => screen.getByLabelText('Fotos del plan') as HTMLInputElement;
const addButton = () => screen.getByRole('button', { name: 'Agregar fotos' }) as HTMLButtonElement;
const saveButton = () => screen.getByRole('button', { name: 'Guardar plan' }) as HTMLButtonElement;
const tile = (n: number) => screen.getByRole('group', { name: `Foto ${n}` });
const tiles = () => screen.queryAllByRole('group', { name: /^Foto \d+$/ });
const tileImage = (n: number) => tile(n).querySelector('img')?.getAttribute('src');
const section = () => text(screen.getByRole('region', { name: 'Fotos' }));
const dropZone = () => addButton().closest('[data-drop-zone]')!;

async function choose(...files: File[]) {
  await act(async () => {
    fireEvent.change(fileInput(), { target: { files } });
  });
}

async function fillBasics(container: HTMLElement) {
  const required = [...container.querySelectorAll('input[required]')] as HTMLInputElement[];
  fireEvent.input(required[0], { target: { value: 'Guatapé' } });
  fireEvent.input(required[1], { target: { value: 'Guatapé' } });
  fireEvent.input(required[2], { target: { value: '150000' } });
}

describe('Fotos del plan · agregar', () => {
  it('ofrece agregar fotos o arrastrarlas, con el contador en la cabecera; ya no hay campo de URL', () => {
    renderForm();
    expect(addButton().disabled).toBe(false);
    const hint = document.getElementById(addButton().getAttribute('aria-describedby')!)!;
    expect(text(hint)).toBe('Arrástralas aquí. Puedes sumar 5 más.');
    expect(dropZone().contains(hint)).toBe(true);
    const header = screen.getByRole('heading', { level: 2, name: 'Fotos' }).parentElement!;
    expect(text(header)).toContain('0 de 5 fotos');
    expect(section()).toContain('JPG, PNG o WebP. Las optimizamos antes de subirlas; la primera es la portada.');
    expect(fileInput().multiple).toBe(true);
    expect(fileInput().accept).toContain('image/jpeg');
    expect(screen.queryByLabelText('URL de una foto del plan')).toBeNull();
    expect(screen.queryByPlaceholderText(/URL de foto/)).toBeNull();
  });

  it('cada foto elegida pasa por «Optimizando…» y «Subiendo…» y queda como miniatura de 640 px', async () => {
    const compressing = deferred<CompressedPhoto>();
    const uploading = deferred<string>();
    compressMock.mockReturnValueOnce(compressing.promise);
    uploadMock.mockReturnValueOnce(uploading.promise);
    renderForm();

    const photo = jpg('cascada.jpg');
    await choose(photo);
    expect(tiles()).toHaveLength(1);
    expect(text(tile(1))).toContain('cascada.jpg');
    expect(text(tile(1))).toContain('Optimizando…');
    expect(compressMock).toHaveBeenCalledWith(photo, expect.anything());

    await act(async () => compressing.resolve(COMPRESSED));
    expect(text(tile(1))).toContain('Subiendo…');
    await vi.waitFor(() => expect(uploadMock).toHaveBeenCalledWith('ag-7', COMPRESSED));

    await act(async () => uploading.resolve(ours(1)));
    expect(tileImage(1)).toBe(card(1));
    expect(text(tile(1))).toContain('Portada');
    expect(section()).toContain('1 de 5 fotos');
  });

  it('la zona de agregar va detrás de las fotos, en la misma cuadrícula, y dice cuántas más caben', async () => {
    await renderEdit([ours(1), ours(2)]);
    const items = [...screen.getByRole('group', { name: 'Foto 1' }).closest('ul')!.children];
    expect(items).toHaveLength(3);
    expect(items[2]!.contains(dropZone())).toBe(true);
    expect(text(document.getElementById(addButton().getAttribute('aria-describedby')!))).toBe('Arrástralas aquí. Puedes sumar 3 más.');
  });

  it('se pueden soltar fotos en la zona de arrastre', async () => {
    renderForm();
    const zone = dropZone();
    await act(async () => {
      fireEvent.dragOver(zone, { dataTransfer: { types: ['Files'] } });
      fireEvent.drop(zone, { dataTransfer: { files: [jpg('a.jpg'), jpg('b.jpg')], types: ['Files'] } });
    });
    await flush();
    expect(tiles()).toHaveLength(2);
    expect(uploadMock).toHaveBeenCalledTimes(2);
  });

  it('las fotos se optimizan de a una (no se decodifican varias a la vez)', async () => {
    const first = deferred<CompressedPhoto>();
    compressMock.mockReturnValueOnce(first.promise);
    renderForm();
    await choose(jpg('a.jpg'), jpg('b.jpg'));
    expect(compressMock).toHaveBeenCalledTimes(1);
    await act(async () => first.resolve(COMPRESSED));
    await flush();
    expect(compressMock).toHaveBeenCalledTimes(2);
  });

  it('con más fotos que lugares agrega las primeras y lo dice; al llegar a 5 desactiva agregar con una pista', async () => {
    await renderEdit([SEED, ours(90)]);
    await choose(jpg('1.jpg'), jpg('2.jpg'), jpg('3.jpg'), jpg('4.jpg'));
    await flush();

    expect(tiles()).toHaveLength(5);
    expect(uploadMock).toHaveBeenCalledTimes(3);
    expect(section()).toContain('Solo se agregaron 3 fotos: un plan puede tener hasta 5.');
    expect(section()).toContain('5 de 5 fotos');
    expect(addButton().disabled).toBe(true);
    const hint = document.getElementById(addButton().getAttribute('aria-describedby')!.split(' ')[0]!)!;
    expect(text(hint)).toBe('Llegaste al máximo de 5 fotos. Quita una para agregar otra.');
  });

  it('un archivo que no es foto o que pesa más de 25 MB se rechaza con su nombre y no ocupa lugar', async () => {
    renderForm();
    const gif = new File([new Uint8Array(10)], 'animacion.gif', { type: 'image/gif' });
    const huge = new File([new Uint8Array(10)], 'enorme.jpg', { type: 'image/jpeg' });
    Object.defineProperty(huge, 'size', { value: 30 * 1024 * 1024 });
    await choose(gif, huge, jpg('bien.jpg'));
    await flush();

    expect(section()).toContain('animacion.gif: La foto debe ser una imagen JPG, PNG o WebP.');
    expect(section()).toContain('enorme.jpg: La foto pesa 30.0 MB y el máximo es 25 MB. Elige una imagen más liviana.');
    expect(tiles()).toHaveLength(1);
    expect(section()).toContain('1 de 5 fotos');
  });
});

describe('Fotos del plan · errores', () => {
  it('si la subida falla, la miniatura muestra el error con «Reintentar» (sin volver a optimizar) y «Quitar»', async () => {
    uploadMock.mockRejectedValueOnce(new Error('Failed to fetch'));
    renderForm();
    await choose(jpg('a.jpg'));
    await flush();

    const failed = tile(1);
    expect(text(failed)).toContain('No hay conexión con el servidor');
    expect(within(failed).getByRole('alert')).toBeTruthy();

    await act(async () => {
      fireEvent.click(within(failed).getByRole('button', { name: 'Reintentar' }));
    });
    await flush();
    expect(compressMock).toHaveBeenCalledTimes(1);
    expect(uploadMock).toHaveBeenCalledTimes(2);
    expect(tileImage(1)).toBe(card(1));
  });

  it('una foto que el navegador no puede leer lo explica en su miniatura; «Quitar» la saca', async () => {
    compressMock.mockRejectedValueOnce(
      new Error('No pudimos leer esta foto. Expórtala como JPG o PNG e inténtalo de nuevo.'),
    );
    renderForm();
    await choose(new File([new Uint8Array(10)], 'IMG_0001.HEIC', { type: 'image/heic' }));
    await flush();

    expect(text(tile(1))).toContain('No pudimos leer esta foto. Expórtala como JPG o PNG e inténtalo de nuevo.');
    expect(uploadMock).not.toHaveBeenCalled();
    fireEvent.click(within(tile(1)).getByRole('button', { name: 'Quitar' }));
    expect(tiles()).toHaveLength(0);
    expect(section()).toContain('0 de 5 fotos');
  });
});

describe('Fotos del plan · orden y portada', () => {
  it('las fotos guardadas se ven con su copia de tarjeta; las externas (semilla) tal cual', async () => {
    await renderEdit([SEED, ours(1)]);
    expect(tileImage(1)).toBe(SEED);
    expect(tileImage(2)).toBe(card(1));
    expect(text(tile(1))).toContain('Portada');
    expect(text(tile(2))).not.toContain('Portada');
  });

  it('cada miniatura tiene sus acciones con nombre; en los extremos no se puede mover más allá', async () => {
    await renderEdit([ours(1), ours(2)]);
    const first = within(tile(1));
    const last = within(tile(2));
    for (const name of ['Usar como portada', 'Mover antes', 'Mover después', 'Quitar foto']) {
      expect(first.getByRole('button', { name })).toBeTruthy();
      expect(last.getByRole('button', { name })).toBeTruthy();
    }
    expect((first.getByRole('button', { name: 'Usar como portada' }) as HTMLButtonElement).disabled).toBe(true);
    expect((first.getByRole('button', { name: 'Mover antes' }) as HTMLButtonElement).disabled).toBe(true);
    expect((last.getByRole('button', { name: 'Mover después' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('al mover con el teclado el foco sigue a la foto; si el botón queda desactivado pasa a otro de la misma foto', async () => {
    await renderEdit([ours(1), ours(2), ours(3)]);
    const moveAfter = within(tile(1)).getByRole('button', { name: 'Mover después' });
    moveAfter.focus();
    fireEvent.click(moveAfter);
    await flush();
    expect(document.activeElement).toBe(within(tile(2)).getByRole('button', { name: 'Mover después' }));

    fireEvent.click(document.activeElement!);
    await flush();
    // Quedó última: «Mover después» ya no aplica, el foco pasa a otra acción de la misma foto.
    expect(tileImage(3)).toBe(card(1));
    expect(tile(3).contains(document.activeElement)).toBe(true);
    expect((document.activeElement as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(within(tile(3)).getByRole('button', { name: 'Usar como portada' }));
    await flush();
    expect(tileImage(1)).toBe(card(1));
    expect(tile(1).contains(document.activeElement)).toBe(true);
    expect((document.activeElement as HTMLButtonElement).disabled).toBe(false);
  });

  it('al quitar una foto el foco va a «Agregar fotos» y se borran los avisos viejos', async () => {
    await renderEdit([ours(1), ours(2), ours(3), ours(4), ours(5)]);
    await choose(jpg('sobra.jpg'));
    expect(section()).toContain('Llegaste al máximo de 5 fotos.');
    fireEvent.click(within(tile(2)).getByRole('button', { name: 'Quitar foto' }));
    await flush();
    expect(document.activeElement).toBe(addButton());
    expect(section()).toContain('4 de 5 fotos');
    expect(section()).not.toContain('Llegaste al máximo');
  });

  it('una foto soltada fuera de la zona no hace que el navegador la abra (y se pierda el formulario)', () => {
    renderForm();
    const drop = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(drop, 'dataTransfer', { value: { types: ['Files'], files: [jpg('fuera.jpg')] } });
    document.body.dispatchEvent(drop);
    expect(drop.defaultPrevented).toBe(true);
    expect(tiles()).toHaveLength(0);
  });

  it('reordenar y elegir portada cambia el orden que se guarda', async () => {
    const { container } = await renderEdit([ours(1), ours(2), SEED]);
    fireEvent.click(within(tile(1)).getByRole('button', { name: 'Mover después' }));
    expect([tileImage(1), tileImage(2), tileImage(3)]).toEqual([card(2), card(1), SEED]);
    fireEvent.click(within(tile(3)).getByRole('button', { name: 'Usar como portada' }));
    expect([tileImage(1), tileImage(2), tileImage(3)]).toEqual([SEED, card(2), card(1)]);
    fireEvent.click(within(tile(2)).getByRole('button', { name: 'Mover antes' }));
    expect(text(tile(1))).toContain('Portada');

    fireEvent.submit(container.querySelector('form')!);
    await vi.waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock.mock.calls[0]![0].photos).toEqual([ours(2), SEED, ours(1)]);
  });
});

describe('Fotos del plan · guardar y limpiar', () => {
  it('mientras una foto se optimiza o sube no se puede guardar, y se dice por qué', async () => {
    const uploading = deferred<string>();
    uploadMock.mockReturnValueOnce(uploading.promise);
    const { container } = renderForm();
    await fillBasics(container);
    await choose(jpg('a.jpg'));
    await flush();

    expect(saveButton().disabled).toBe(true);
    expect(text(document.body)).toContain('Espera a que terminen de subir las fotos.');
    fireEvent.submit(container.querySelector('form')!);
    await flush();
    expect(createMock).not.toHaveBeenCalled();

    await act(async () => uploading.resolve(ours(1)));
    expect(saveButton().disabled).toBe(false);
    expect(text(document.body)).not.toContain('Espera a que terminen de subir las fotos.');
  });

  it('con una foto que falló tampoco se guarda (se perdería sin aviso)', async () => {
    uploadMock.mockRejectedValueOnce(new Error('Failed to fetch'));
    renderForm();
    await choose(jpg('a.jpg'));
    await flush();
    expect(saveButton().disabled).toBe(true);
    expect(text(document.body)).toContain('Reintenta o quita las fotos que no se subieron.');
  });

  it('un plan nuevo guarda las URLs principales y, al salir, no borra nada de lo guardado', async () => {
    const { container, unmount } = renderForm();
    await fillBasics(container);
    await choose(jpg('a.jpg'), jpg('b.jpg'));
    await flush();

    fireEvent.submit(container.querySelector('form')!);
    await vi.waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0]![1].photos).toEqual([ours(1), ours(2)]);
    unmount();
    await flush();
    expect(removeMock.mock.calls.flatMap(([, urls]) => urls)).toEqual([]);
  });

  it('al guardar borra las fotos propias que se quitaron (las guardadas y las subidas en esta edición)', async () => {
    const { container } = await renderEdit([ours(50), SEED, ours(51)]);
    await choose(jpg('nueva.jpg'));
    await flush();
    fireEvent.click(within(tile(4)).getByRole('button', { name: 'Quitar foto' })); // la recién subida
    fireEvent.click(within(tile(1)).getByRole('button', { name: 'Quitar foto' })); // una guardada
    expect(removeMock).not.toHaveBeenCalled(); // quitar no borra: si no guarda, el plan sigue usándola

    fireEvent.submit(container.querySelector('form')!);
    await vi.waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock.mock.calls[0]![0].photos).toEqual([SEED, ours(51)]);
    await vi.waitFor(() => expect(removeMock).toHaveBeenCalledTimes(1));
    const [agencyId, urls] = removeMock.mock.calls[0]!;
    expect(agencyId).toBe('ag-7');
    expect([...urls].sort()).toEqual([ours(1), ours(50)].sort());
  });

  it('si el guardado falla no borra nada', async () => {
    updateMock.mockRejectedValueOnce(new Error('Failed to fetch'));
    const { container } = await renderEdit([ours(50)]);
    fireEvent.click(within(tile(1)).getByRole('button', { name: 'Quitar foto' }));
    fireEvent.submit(container.querySelector('form')!);
    await screen.findByRole('group', { name: 'No pudimos guardar el plan' });
    expect(removeMock).not.toHaveBeenCalled();
  });

  it('el check de la base sobre el tope de fotos se muestra en el resumen', async () => {
    updateMock.mockRejectedValueOnce(new Error('Un plan puede tener hasta 5 fotos.'));
    const { container } = await renderEdit([ours(50)]);
    fireEvent.submit(container.querySelector('form')!);
    const group = await screen.findByRole('group', { name: 'No pudimos guardar el plan' });
    expect(text(group)).toContain('Un plan puede tener hasta 5 fotos.');
  });

  it('al salir sin guardar borra lo subido en esta edición, nunca lo que el plan guardado usa', async () => {
    const { unmount } = await renderEdit([ours(50), SEED]);
    await choose(jpg('a.jpg'), jpg('b.jpg'));
    await flush();
    fireEvent.click(within(tile(1)).getByRole('button', { name: 'Quitar foto' })); // guardada: se queda en la base
    unmount();
    await flush();

    expect(removeMock).toHaveBeenCalledTimes(1);
    const [agencyId, urls] = removeMock.mock.calls[0]!;
    expect(agencyId).toBe('ag-7');
    expect([...urls].sort()).toEqual([ours(1), ours(2)].sort());
  });

  it('una subida que termina después de salir del formulario se borra', async () => {
    const uploading = deferred<string>();
    uploadMock.mockReturnValueOnce(uploading.promise);
    const { unmount } = renderForm();
    await choose(jpg('a.jpg'));
    await flush();
    unmount();
    await act(async () => uploading.resolve(ours(1)));
    await flush();
    expect(removeMock.mock.calls.flatMap(([, urls]) => urls)).toEqual([ours(1)]);
  });
});
