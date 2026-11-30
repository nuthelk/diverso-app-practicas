import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { agency, text } from '@tests/fixtures';
import { agencyColor } from '@/features/agencies/model/logo';

vi.mock('@/features/agencies/api/agencies.api', () => ({
  uploadLogo: vi.fn(),
  removeLogo: vi.fn(),
}));

import { removeLogo, uploadLogo } from '@/features/agencies/api/agencies.api';
import AgencyLogo from '@/features/agencies/components/AgencyLogo';

const uploadMock = vi.mocked(uploadLogo);
const removeMock = vi.mocked(removeLogo);

const URL_LOGO = 'http://127.0.0.1:54331/storage/v1/object/public/agency-logos/ag-1/logo-abc.png';
const MB = 1024 * 1024;

const file = (type = 'image/png', size = 1000) => new File([new Uint8Array(size)], 'logo', { type });

function renderLogo(logo_url: string | null = null) {
  const onUpdated = vi.fn();
  const ag = agency({ id: 'ag-1', logo_url });
  const r = render(<AgencyLogo agency={ag} onUpdated={onUpdated} />);
  return { ...r, onUpdated, ag };
}

async function choose(f: File) {
  const input = screen.getByLabelText('Archivo del logo') as HTMLInputElement;
  await fireEvent.change(input, { target: { files: [f] } });
}

afterEach(() => {
  cleanup(); // sin globals de Vitest, Testing Library no desmonta sola entre tests
  vi.resetAllMocks();
});

describe('LogoAgencia — estados', () => {
  it('sin logo muestra las iniciales sobre el color de la agencia y ofrece «Subir logo»', () => {
    const { container } = renderLogo();
    expect(screen.getByRole('heading', { name: 'Logo' })).toBeTruthy();
    expect(screen.queryByRole('img', { name: /Logo de/ })).toBeNull();
    const initials = screen.getByRole('img', { name: 'Iniciales de Aventuras Antioquia' });
    expect(text(initials)).toBe('AA');
    expect((initials as HTMLElement).style.backgroundColor).not.toBe('');
    expect(agencyColor('ag-1')).toMatch(/^#/);
    expect(screen.getByRole('button', { name: 'Subir logo' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Quitar logo' })).toBeNull();
    expect(text(container)).toContain('PNG, JPG o WebP');
    expect(text(container)).toContain('2 MB');
  });

  it('con logo muestra la imagen y ofrece reemplazar y quitar', () => {
    renderLogo(URL_LOGO);
    const img = screen.getByRole('img', { name: 'Logo de Aventuras Antioquia' }) as HTMLImageElement;
    expect(img.getAttribute('src')).toBe(URL_LOGO);
    expect(screen.getByRole('button', { name: 'Reemplazar logo' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Quitar logo' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Subir logo' })).toBeNull();
  });

  it('si la imagen no carga, vuelve a las iniciales', async () => {
    renderLogo(URL_LOGO);
    await fireEvent.error(screen.getByRole('img', { name: 'Logo de Aventuras Antioquia' }));
    expect(screen.getByRole('img', { name: 'Iniciales de Aventuras Antioquia' })).toBeTruthy();
    expect(screen.queryByRole('img', { name: /^Logo de/ })).toBeNull();
  });

  it('el selector solo admite png, jpeg y webp', () => {
    renderLogo();
    expect((screen.getByLabelText('Archivo del logo') as HTMLInputElement).accept).toBe(
      'image/png,image/jpeg,image/webp',
    );
  });
});

describe('LogoAgencia — validación antes de subir', () => {
  it.each([['image/gif'], ['image/svg+xml'], ['application/pdf']])('rechaza %s sin subir nada', async (type) => {
    const { onUpdated } = renderLogo();
    await choose(file(type));
    expect((await screen.findByRole('alert')).textContent).toContain('El logo debe ser una imagen PNG, JPG o WebP.');
    expect(uploadMock).not.toHaveBeenCalled();
    expect(onUpdated).not.toHaveBeenCalled();
  });

  it('rechaza más de 2 MB sin subir nada', async () => {
    const { onUpdated } = renderLogo();
    await choose(file('image/png', 2 * MB + 1));
    expect((await screen.findByRole('alert')).textContent).toContain('pesa 2.0 MB y el máximo es 2 MB');
    expect(uploadMock).not.toHaveBeenCalled();
    expect(onUpdated).not.toHaveBeenCalled();
  });

  it('un archivo válido después de un error limpia el aviso', async () => {
    uploadMock.mockResolvedValue(URL_LOGO);
    renderLogo();
    await choose(file('image/gif'));
    await screen.findByRole('alert');
    await choose(file('image/png'));
    await vi.waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
});

describe('LogoAgencia — subir, reemplazar y quitar', () => {
  it('sube el archivo para esta agencia y avisa con la URL nueva', async () => {
    uploadMock.mockResolvedValue(URL_LOGO);
    const { onUpdated, ag } = renderLogo();
    const f = file('image/webp');
    await choose(f);
    await vi.waitFor(() => expect(onUpdated).toHaveBeenCalledWith(URL_LOGO));
    expect(uploadMock).toHaveBeenCalledWith(ag, f);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('mientras sube, bloquea los botones y lo dice; al terminar los libera', async () => {
    let finish!: (url: string) => void;
    uploadMock.mockReturnValue(new Promise<string>((r) => (finish = r)));
    renderLogo(URL_LOGO);
    await choose(file());

    const uploading = (await screen.findByRole('button', { name: 'Subiendo…' })) as HTMLButtonElement;
    expect(uploading.disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Quitar logo' }) as HTMLButtonElement).disabled).toBe(true);

    finish(URL_LOGO);
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Reemplazar logo' })).toBeTruthy());
    expect((screen.getByRole('button', { name: 'Reemplazar logo' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('si la subida falla muestra el mensaje y no cambia el logo', async () => {
    uploadMock.mockRejectedValue(new Error('La imagen supera el máximo de 2 MB.'));
    const { onUpdated } = renderLogo(URL_LOGO);
    await choose(file());
    expect((await screen.findByRole('alert')).textContent).toContain('La imagen supera el máximo de 2 MB.');
    expect(onUpdated).not.toHaveBeenCalled();
    expect(screen.getByRole('img', { name: 'Logo de Aventuras Antioquia' })).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Reemplazar logo' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('«Quitar logo» lo quita para esta agencia y avisa con null', async () => {
    removeMock.mockResolvedValue();
    const { onUpdated, ag } = renderLogo(URL_LOGO);
    await fireEvent.click(screen.getByRole('button', { name: 'Quitar logo' }));
    await vi.waitFor(() => expect(onUpdated).toHaveBeenCalledWith(null));
    expect(removeMock).toHaveBeenCalledWith(ag);
  });

  it('si quitar falla muestra el mensaje y no cambia el logo', async () => {
    removeMock.mockRejectedValue(new Error('No hay conexión con el servidor. Verifica que el backend esté encendido.'));
    const { onUpdated } = renderLogo(URL_LOGO);
    await fireEvent.click(screen.getByRole('button', { name: 'Quitar logo' }));
    expect((await screen.findByRole('alert')).textContent).toContain('No hay conexión con el servidor');
    expect(onUpdated).not.toHaveBeenCalled();
  });
});
