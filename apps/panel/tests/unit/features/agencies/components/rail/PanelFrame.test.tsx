import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, within } from '@testing-library/react';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ userId: 'u-1' }));

import { rail } from '@/shared/lib/rail';
import PanelFrame from '@/features/agencies/components/rail/PanelFrame';
import type { NavGroup } from '@/features/agencies/model/navigation';

afterEach(() => {
  cleanup();
  rail.set({ open: false });
});

const brand = { href: '#/uno', label: 'Marca', subtitle: 'Subtítulo' };
const account = { name: 'Cuenta', status: <span>estado</span>, avatar: () => <i /> };

function renderFrame(groups: NavGroup[], open = false) {
  rail.set({ open });
  return renderWithRoute(
    <PanelFrame brand={brand} groups={groups} tabs={[]} activePath={null} title="Uno" account={account}>
      <p>página</p>
    </PanelFrame>,
  );
}
const menu = () => screen.getByRole('navigation', { name: 'Menú principal' });

describe('PanelFrame · contador de un renglón', () => {
  const withCount = (count?: number, countLabel?: string): NavGroup[] => [
    {
      items: [
        { path: '/uno', label: 'Uno', icon: 'M0 0' },
        { path: '/resenas', label: 'Reseñas', icon: 'M0 0', count, countLabel },
      ],
    },
  ];

  it('sin contador no dibuja insignia ni punto, y el nombre es la etiqueta', () => {
    renderFrame(withCount(), true);
    expect(within(menu()).getByRole('link', { name: 'Reseñas' })).toBeTruthy();
    expect(menu().querySelector('a[href="#/resenas"] span[aria-hidden="true"]')).toBeNull();
  });

  it('un contador en cero tampoco dibuja nada', () => {
    renderFrame(withCount(0), true);
    expect(within(menu()).getByRole('link', { name: 'Reseñas' })).toBeTruthy();
  });

  it('extendido, la insignia muestra el número y el nombre accesible lo dice con su texto', () => {
    renderFrame(withCount(2, '2 reseñas sin responder'), true);
    const link = within(menu()).getByRole('link', { name: 'Reseñas, 2 reseñas sin responder' });
    expect(link.textContent).toBe('Reseñas2');
  });

  it('contraído, en vez del número hay un punto sobre el ícono, y el nombre accesible sigue diciéndolo', () => {
    renderFrame(withCount(2, '2 reseñas sin responder'));
    const link = within(menu()).getByRole('link', { name: 'Reseñas, 2 reseñas sin responder' });
    expect(link.textContent).toBe('');
    expect(link.querySelectorAll('span[aria-hidden="true"]')).toHaveLength(1);
  });

  it('sin texto propio para el contador, el nombre accesible usa el número', () => {
    renderFrame(withCount(5), true);
    expect(within(menu()).getByRole('link', { name: 'Reseñas, 5' })).toBeTruthy();
  });
});
