import type { ReactNode } from 'react';
import Logo from '@/shared/ui/Logo';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';

const BENEFITS = [
  { icon: ICONS.shield, text: 'Sello «Verificada RNT» que genera confianza' },
  { icon: ICONS.calendar, text: 'Cupos por fecha en tiempo real, sin sobreventa' },
  { icon: ICONS.building, text: 'Conciliación clara de tu comisión y del saldo a dispersar' },
];

/** El marco de las pantallas de entrada (login y registro): la marca a un lado y la tarjeta con el formulario al otro. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[5fr_6fr]">
      {/* Marca: el monte oscuro del marco, con el logo y lo que ofrece el panel */}
      <aside className="canopy hidden bg-forest p-12 text-on-forest lg:flex lg:flex-col">
        <div className="flex items-center gap-3">
          <Logo size={36} />
          <span className="text-section font-bold">Diverso</span>
        </div>

        <div className="mt-auto">
          <p className="text-figure-lg font-bold text-balance">Vende Antioquia al viajero correcto</p>
          <p className="mt-4 max-w-md text-lead text-on-forest-2">
            El marketplace donde las agencias verificadas publican experiencias y los viajeros del Valle de Aburrá reservan con
            confianza.
          </p>
          <ul className="mt-8 space-y-4 text-body font-semibold">
            {BENEFITS.map((b) => (
              <li key={b.text} className="flex items-center gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-field bg-forest-2">
                  <Icon path={b.icon} className="size-5" />
                </span>
                {b.text}
              </li>
            ))}
          </ul>
        </div>

        <p className="mt-10 text-detail text-on-forest-2">© Diverso · Turismo de Antioquia</p>
      </aside>

      <main className="grid place-items-center bg-fog px-5 py-12 sm:px-6">
        <div className="appear w-full max-w-md">
          <div className="mb-6 flex items-center gap-2.5 text-fern lg:hidden">
            <Logo size={32} />
            <span className="text-lead font-bold text-ink">Diverso</span>
          </div>
          <div className="card p-6 sm:p-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
