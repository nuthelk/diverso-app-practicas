import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { agency, text } from '@tests/fixtures';

vi.mock('@/features/agencies/api/agencies.api', () => ({
  myAgency: vi.fn(),
  uploadLogo: vi.fn(),
  removeLogo: vi.fn(),
  updateAgencyDetails: vi.fn(),
}));
vi.mock('@/shared/lib/confirm', () => ({ confirm: vi.fn() }));

import { updateAgencyDetails, myAgency, removeLogo, uploadLogo } from '@/features/agencies/api/agencies.api';
import { confirm } from '@/shared/lib/confirm';
import { toast } from '@/shared/lib/toast';
import { agencyChanges } from '@/features/agencies/model/agency-changes';
import AgencyProfilePage from '@/features/agencies/pages/AgencyProfilePage';

const URL_LOGO = 'http://127.0.0.1:54331/storage/v1/object/public/agency-logos/ag-1/logo-abc.png';

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  toast.set({ message: '' });
});

async function renderPage(partial = {}) {
  vi.mocked(myAgency).mockResolvedValue(agency({ id: 'ag-1', ...partial }));
  const r = render(<AgencyProfilePage />);
  await screen.findByRole('heading', { level: 1, name: 'Perfil de la agencia' });
  return r;
}

/** El valor (dd) que acompaña a un término (dt) de la lista de datos. */
const detail = (label: string) => {
  const dt = [...document.querySelectorAll('dl dt')].find((x) => text(x) === label);
  expect(dt, `dato «${label}»`).toBeTruthy();
  return text(dt!.nextElementSibling);
};

describe('PerfilAgenciaPage · datos', () => {
  it('título «Perfil de la agencia» con su subtítulo y dos tarjetas: la identidad (con el nombre de la agencia) y Datos de la agencia', async () => {
    await renderPage();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText('Así te ven los viajeros en la app.')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Aventuras Antioquia' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Datos de la agencia' })).toBeTruthy();
  });

  it('la tarjeta de identidad lleva ciudad, la insignia «Verificada RNT», el RNT, «Vigente hasta», la matrícula y la nota de que no se editan', async () => {
    await renderPage({ rnt_vigente_hasta: '2027-03-31' });
    const identity = screen.getByRole('region', { name: 'Aventuras Antioquia' });
    expect(text(identity)).toContain('Medellín');
    expect(text(identity)).toContain('Verificada RNT');
    expect(detail('RNT')).toBe('123456');
    expect(detail('Vigente hasta')).toBe('31 de marzo de 2027');
    expect(detail('Matrícula mercantil')).toBe('987654');
    expect(text(identity)).toContain('El RNT y la matrícula los revisa el equipo de Diverso; no se editan aquí.');
  });

  it('muestra lo registrado en listas de definiciones, sin ningún campo editable en los datos', async () => {
    const { container } = await renderPage({ descripcion: 'Tours de grafiti y café.', whatsapp: '3009876543' });
    expect(container.querySelectorAll('dl')).toHaveLength(2);
    expect(detail('Nombre')).toBe('Aventuras Antioquia');
    expect(detail('RNT')).toBe('123456');
    expect(detail('Matrícula mercantil')).toBe('987654');
    expect(detail('Ciudad')).toBe('Medellín');
    expect(detail('Correo de contacto')).toBe('hola@aventuras.co');
    expect(detail('Teléfono')).toBe('3001234567');
    expect(detail('WhatsApp')).toBe('3009876543');
    expect(detail('Descripción')).toBe('Tours de grafiti y café.');
    expect(container.querySelector('dl input, dl textarea, dl select, dl button')).toBeNull();
  });

  it('una vigencia por vencer o vencida sale con la misma frase que ve el admin', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 25, 12));
    try {
      await renderPage({ rnt_vigente_hasta: '2026-11-04' });
      expect(detail('Vigente hasta')).toBe('RNT vence en 10 días');
      cleanup();
      await renderPage({ rnt_vigente_hasta: '2026-10-20' });
      expect(detail('Vigente hasta')).toBe('RNT vencido hace 5 días');
    } finally {
      vi.useRealTimers();
    }
  });

  it('una agencia sin vigencia, pendiente o con campos vacíos lo dice en vez de dejar un hueco', async () => {
    await renderPage({ rnt_vigente_hasta: null, estado_verificacion: 'pendiente', whatsapp: '', descripcion: '' });
    expect(detail('Vigente hasta')).toBe('Sin vigencia registrada');
    expect(text(screen.getByRole('region', { name: 'Aventuras Antioquia' }))).toContain('Pendiente');
    expect(text(screen.getByRole('region', { name: 'Aventuras Antioquia' }))).not.toContain('Verificada RNT');
    expect(detail('WhatsApp')).toBe('No registrado');
    expect(detail('Descripción')).toBe('No registrado');
  });
});

describe('PerfilAgenciaPage · logo', () => {
  it('usa el control del logo: sin logo, iniciales y «Cambiar logo»', async () => {
    await renderPage();
    expect(screen.getByRole('img', { name: 'Iniciales de Aventuras Antioquia' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cambiar logo' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Quitar logo' })).toBeNull();
  });

  it('cambiar el logo llama a subirLogo con la agencia y el archivo, y la imagen nueva se ve', async () => {
    vi.mocked(uploadLogo).mockResolvedValue(URL_LOGO);
    await renderPage();
    const file = new File([new Uint8Array(1000)], 'logo.png', { type: 'image/png' });
    await fireEvent.change(screen.getByLabelText('Archivo del logo'), { target: { files: [file] } });
    const img = (await screen.findByRole('img', { name: 'Logo de Aventuras Antioquia' })) as HTMLImageElement;
    expect(img.getAttribute('src')).toBe(URL_LOGO);
    expect(uploadLogo).toHaveBeenCalledWith(expect.objectContaining({ id: 'ag-1' }), file);
  });

  it('subir o quitar el logo avisa al marco que la agencia cambió', async () => {
    vi.mocked(uploadLogo).mockResolvedValue(URL_LOGO);
    vi.mocked(removeLogo).mockResolvedValue();
    await renderPage();
    const before = agencyChanges.get().version;
    const file = new File([new Uint8Array(1000)], 'logo.png', { type: 'image/png' });
    await fireEvent.change(screen.getByLabelText('Archivo del logo'), { target: { files: [file] } });
    await screen.findByRole('img', { name: 'Logo de Aventuras Antioquia' });
    expect(agencyChanges.get().version).toBe(before + 1);
    await fireEvent.click(screen.getByRole('button', { name: 'Quitar logo' }));
    await screen.findByRole('img', { name: 'Iniciales de Aventuras Antioquia' });
    expect(agencyChanges.get().version).toBe(before + 2);
  });

  it('quitar el logo llama a quitarLogo con el logo vigente y vuelve a las iniciales', async () => {
    vi.mocked(removeLogo).mockResolvedValue();
    await renderPage({ logo_url: URL_LOGO });
    await fireEvent.click(screen.getByRole('button', { name: 'Quitar logo' }));
    await screen.findByRole('img', { name: 'Iniciales de Aventuras Antioquia' });
    expect(removeLogo).toHaveBeenCalledWith(expect.objectContaining({ id: 'ag-1', logo_url: URL_LOGO }));
    expect(screen.queryByRole('button', { name: 'Quitar logo' })).toBeNull();
  });

  it('cambiar el logo no toca los datos que se ven', async () => {
    vi.mocked(uploadLogo).mockResolvedValue(URL_LOGO);
    await renderPage();
    await fireEvent.change(screen.getByLabelText('Archivo del logo'), {
      target: { files: [new File([new Uint8Array(10)], 'logo.png', { type: 'image/png' })] },
    });
    await screen.findByRole('img', { name: 'Logo de Aventuras Antioquia' });
    expect(detail('Nombre')).toBe('Aventuras Antioquia');
    expect(detail('RNT')).toBe('123456');
  });

  it('mientras sube el logo el botón lo dice y no se puede repetir ni quitar', async () => {
    vi.mocked(uploadLogo).mockReturnValue(new Promise(() => {}));
    await renderPage({ logo_url: URL_LOGO });
    await fireEvent.change(screen.getByLabelText('Archivo del logo'), {
      target: { files: [new File([new Uint8Array(10)], 'logo.png', { type: 'image/png' })] },
    });
    expect(((await screen.findByRole('button', { name: 'Subiendo…' })) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Quitar logo' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('un archivo que no sirve se explica en una alerta y no se sube', async () => {
    await renderPage();
    await fireEvent.change(screen.getByLabelText('Archivo del logo'), {
      target: { files: [new File([new Uint8Array(10)], 'logo.gif', { type: 'image/gif' })] },
    });
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(uploadLogo).not.toHaveBeenCalled();
  });
});

describe('PerfilAgenciaPage · estados', () => {
  it('cargando: marcadores con estado «Cargando» y ni datos ni logo todavía', () => {
    vi.mocked(myAgency).mockReturnValue(new Promise(() => {}));
    render(<AgencyProfilePage />);
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Datos de la agencia' })).toBeNull();
    expect(screen.queryByLabelText('Archivo del logo')).toBeNull();
  });

  it('error: muestra el mensaje en una alerta y «Reintentar» vuelve a pedir la agencia', async () => {
    vi.mocked(myAgency).mockRejectedValueOnce(new Error('No hay conexión con el servidor.'));
    render(<AgencyProfilePage />);
    const alert = await screen.findByRole('alert');
    expect(text(alert)).toContain('No hay conexión con el servidor');
    expect(screen.queryByRole('heading', { name: 'Datos de la agencia' })).toBeNull();

    vi.mocked(myAgency).mockResolvedValueOnce(agency());
    await fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: 'Datos de la agencia' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(myAgency).toHaveBeenCalledTimes(2);
  });
});

describe('PerfilAgenciaPage · datos que la base permite vacíos', () => {
  it('teléfono, correo y WhatsApp en null (columnas opcionales) dicen «No registrado» y la página no se cae', async () => {
    await renderPage({ telefono: null, email: null, whatsapp: null });
    expect(detail('Teléfono')).toBe('No registrado');
    expect(detail('Correo de contacto')).toBe('No registrado');
    expect(detail('WhatsApp')).toBe('No registrado');
  });
});

describe('PerfilAgenciaPage · editar los datos', () => {
  const edit = () => fireEvent.click(screen.getByRole('button', { name: 'Editar datos' }));
  const field = (name: string | RegExp) => screen.getByLabelText(name) as HTMLInputElement;
  const type = (name: string | RegExp, value: string) => fireEvent.input(field(name), { target: { value } });
  const save = () => fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
  const cancel = () => fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  const form = () => document.querySelector('form') as HTMLFormElement;

  it('«Editar datos» abre el formulario con lo registrado, enfoca el primer campo y oculta la lista de lectura', async () => {
    await renderPage({ descripcion: 'Tours de grafiti y café.', whatsapp: '3009876543' });
    await edit();
    expect(field('Nombre de la agencia').value).toBe('Aventuras Antioquia');
    expect(field('Ciudad').value).toBe('Medellín');
    expect(field('Teléfono').value).toBe('3001234567');
    expect(field('Correo de contacto').value).toBe('hola@aventuras.co');
    expect(field(/^WhatsApp/).value).toBe('3009876543');
    expect(field(/^Descripción/).value).toBe('Tours de grafiti y café.');
    await vi.waitFor(() => expect(document.activeElement).toBe(field('Nombre de la agencia')));
    expect(screen.queryByRole('button', { name: 'Editar datos' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();
  });

  it('el formulario dice qué ven los viajeros y la nota de que el RNT y la matrícula no se editan sigue a la vista', async () => {
    await renderPage();
    await edit();
    expect(text(form().closest('section'))).toContain('Los viajeros ven el nombre, la ciudad y la descripción de tu agencia.');
    expect(text(screen.getByRole('region', { name: 'Aventuras Antioquia' }))).toContain('no se editan aquí');
  });

  it('el RNT y la matrícula se ven pero no hay ningún campo para ellos', async () => {
    await renderPage();
    await edit();
    expect(detail('RNT')).toBe('123456');
    expect(detail('Matrícula mercantil')).toBe('987654');
    expect(screen.queryByLabelText(/RNT/)).toBeNull();
    expect(screen.queryByLabelText(/Matrícula/)).toBeNull();
    expect(form().querySelectorAll('input, textarea, select')).toHaveLength(6);
  });

  it('guardar manda solo los seis datos, recortados y con el WhatsApp vacío como null, y muestra lo nuevo', async () => {
    vi.mocked(updateAgencyDetails).mockResolvedValue();
    await renderPage({ descripcion: 'Vieja.' });
    const before = agencyChanges.get().version;
    await edit();
    await type('Nombre de la agencia', '  Aventuras del Norte ');
    await type('Ciudad', 'Bogotá');
    await type('Teléfono', '3110000000');
    await type('Correo de contacto', 'nuevo@norte.co');
    await type(/^WhatsApp/, '   ');
    await type(/^Descripción/, ' Rutas por el norte. ');
    await save();

    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Editar datos' })).toBeTruthy());
    expect(updateAgencyDetails).toHaveBeenCalledTimes(1);
    expect(updateAgencyDetails).toHaveBeenCalledWith('ag-1', {
      name: 'Aventuras del Norte',
      city: 'Bogotá',
      phone: '3110000000',
      email: 'nuevo@norte.co',
      whatsapp: null,
      description: 'Rutas por el norte.',
    });
    expect(form()).toBeNull();
    expect(detail('Nombre')).toBe('Aventuras del Norte');
    expect(detail('Ciudad')).toBe('Bogotá');
    expect(detail('Teléfono')).toBe('3110000000');
    expect(detail('Correo de contacto')).toBe('nuevo@norte.co');
    expect(detail('WhatsApp')).toBe('No registrado');
    expect(detail('Descripción')).toBe('Rutas por el norte.');
    expect(detail('RNT')).toBe('123456');
    expect(toast.get().message).toBe('Datos guardados');
    expect(agencyChanges.get().version).toBe(before + 1);
    expect(myAgency).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Editar datos' })));
  });

  it('mientras guarda el botón dice «Guardando…», no se puede repetir ni cancelar', async () => {
    vi.mocked(updateAgencyDetails).mockReturnValue(new Promise(() => {}));
    await renderPage();
    await edit();
    await save();
    const button = (await screen.findByRole('button', { name: 'Guardando…' })) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Cancelar' }) as HTMLButtonElement).disabled).toBe(true);
    await fireEvent.submit(form());
    expect(updateAgencyDetails).toHaveBeenCalledTimes(1);
  });

  it('con datos inválidos no llama a la API: resume lo que falta, marca cada campo y enfoca el primero', async () => {
    await renderPage();
    await edit();
    await type('Nombre de la agencia', '  ');
    await type('Correo de contacto', 'sin-arroba');
    await save();
    expect(updateAgencyDetails).not.toHaveBeenCalled();
    expect(text(screen.getByText(/Para guardar falta completar/))).toBe(
      'Para guardar falta completar el nombre de la agencia y el correo de contacto.',
    );
    expect(field('Nombre de la agencia').getAttribute('aria-invalid')).toBe('true');
    expect(field('Correo de contacto').getAttribute('aria-invalid')).toBe('true');
    expect(field('Ciudad').getAttribute('aria-invalid')).toBeNull();
    expect(screen.getByText('Escribe el nombre de la agencia.')).toBeTruthy();
    expect(screen.getByText('Escribe un correo válido, por ejemplo hola@tuagencia.co.')).toBeTruthy();
    await vi.waitFor(() => expect(document.activeElement).toBe(field('Nombre de la agencia')));
    expect(toast.get().message).toBe('');

    await type('Nombre de la agencia', 'Aventuras');
    expect(field('Nombre de la agencia').getAttribute('aria-invalid')).toBeNull();
    expect(text(screen.getByText(/Para guardar falta completar/))).toBe('Para guardar falta completar el correo de contacto.');
  });

  it('el WhatsApp y la descripción son opcionales: vacíos no impiden guardar', async () => {
    vi.mocked(updateAgencyDetails).mockResolvedValue();
    await renderPage({ whatsapp: '3009876543', descripcion: 'Algo.' });
    await edit();
    await type(/^WhatsApp/, '');
    await type(/^Descripción/, '');
    await save();
    await vi.waitFor(() => expect(updateAgencyDetails).toHaveBeenCalledTimes(1));
    expect(updateAgencyDetails).toHaveBeenCalledWith('ag-1', expect.objectContaining({ whatsapp: null, description: '' }));
  });

  it('una agencia sin teléfono ni correo (null en la base) abre con campos vacíos y los exige para guardar', async () => {
    await renderPage({ telefono: null, email: null });
    await edit();
    expect(field('Teléfono').value).toBe('');
    expect(field('Correo de contacto').value).toBe('');
    await save();
    expect(updateAgencyDetails).not.toHaveBeenCalled();
    expect(screen.getByText('Escribe un teléfono de contacto.')).toBeTruthy();
  });

  it('cancelar no llama a la API, vuelve a la vista de lectura y al reabrir muestra lo registrado', async () => {
    await renderPage();
    await edit();
    await type('Nombre de la agencia', 'Otro nombre');
    await type('Ciudad', '');
    await cancel();
    expect(updateAgencyDetails).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
    expect(form()).toBeNull();
    expect(detail('Nombre')).toBe('Aventuras Antioquia');
    expect(detail('Ciudad')).toBe('Medellín');
    expect(toast.get().message).toBe('');
    await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Editar datos' })));
    await edit();
    expect(field('Nombre de la agencia').value).toBe('Aventuras Antioquia');
    expect(field('Ciudad').value).toBe('Medellín');
    expect(screen.queryByText(/Para guardar falta completar/)).toBeNull();
  });

  it('si el servidor falla muestra el mensaje en una alerta, conserva lo escrito y no avisa ni da por guardado', async () => {
    vi.mocked(updateAgencyDetails).mockRejectedValue(new Error('No hay conexión con el servidor.'));
    await renderPage();
    const before = agencyChanges.get().version;
    await edit();
    await type('Nombre de la agencia', 'Nombre nuevo');
    await save();
    const alert = await screen.findByRole('alert');
    expect(text(alert)).toContain('No hay conexión con el servidor');
    expect(field('Nombre de la agencia').value).toBe('Nombre nuevo');
    expect((screen.getByRole('button', { name: 'Guardar cambios' }) as HTMLButtonElement).disabled).toBe(false);
    expect(toast.get().message).toBe('');
    expect(agencyChanges.get().version).toBe(before);
    await cancel();
    expect(detail('Nombre')).toBe('Aventuras Antioquia');
  });

  it('Escape sin cambios cierra el formulario', async () => {
    await renderPage();
    await edit();
    await fireEvent.keyDown(field('Nombre de la agencia'), { key: 'Escape' });
    await vi.waitFor(() => expect(form()).toBeNull());
    expect(confirm).not.toHaveBeenCalled();
  });

  it('Escape con cambios pregunta antes de descartar: «Seguir editando» conserva lo escrito', async () => {
    vi.mocked(confirm).mockResolvedValue(false);
    await renderPage();
    await edit();
    await type('Nombre de la agencia', 'Otro nombre');
    await fireEvent.keyDown(field('Nombre de la agencia'), { key: 'Escape' });
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ title: expect.stringContaining('cambios') }));
    await Promise.resolve();
    expect(form()).toBeTruthy();
    expect(field('Nombre de la agencia').value).toBe('Otro nombre');
  });

  it('Escape con cambios y confirmando el descarte cierra sin llamar a la API', async () => {
    vi.mocked(confirm).mockResolvedValue(true);
    await renderPage();
    await edit();
    await type('Nombre de la agencia', 'Otro nombre');
    await fireEvent.keyDown(field('Nombre de la agencia'), { key: 'Escape' });
    await vi.waitFor(() => expect(form()).toBeNull());
    expect(detail('Nombre')).toBe('Aventuras Antioquia');
    expect(updateAgencyDetails).not.toHaveBeenCalled();
  });

  it('mientras se editan los datos el control del logo sigue disponible', async () => {
    await renderPage({ logo_url: URL_LOGO });
    await edit();
    expect(screen.getByRole('button', { name: 'Quitar logo' })).toBeTruthy();
  });
});
