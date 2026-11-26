import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import Logo from '@/shared/ui/Logo';
import Icon from '@/shared/ui/Icon';
import Field from '@/shared/ui/Field';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import { ICONS } from '@/shared/ui/icons';
import { signIn, useAuth } from '../model/auth';
import DemoAccounts from './DemoAccounts';

const BENEFITS = [
  { icon: ICONS.shield, text: 'Sello «Verificada RNT» que genera confianza' },
  { icon: ICONS.calendar, text: 'Cupos por fecha en tiempo real, sin sobreventa' },
  { icon: ICONS.building, text: 'Conciliación clara de tu comisión y del saldo a dispersar' },
];

export default function LoginPage() {
  const { userId } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await signIn(email.trim(), password);
      navigate('/starter');
    } catch {
      setError('Correo o contraseña incorrectos, o no hay conexión. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (userId) navigate('/starter');
  }, [userId, navigate]);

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

          <div className="card p-6 sm:p-8">
            <h1 className="text-page">Entra a tu panel</h1>
            <p className="mt-2 text-body text-ink-2">Publica planes, gestiona cupos y concilia tus pagos.</p>

            <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
              <Field
                label="Correo de la agencia"
                control={(a) => (
                  <input
                    {...a}
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tucorreo@agencia.com"
                    autoComplete="username"
                    className="field"
                  />
                )}
              />
              <Field
                label="Contraseña"
                control={(a) => (
                  <input
                    {...a}
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    className="field"
                  />
                )}
              />

              {error && <ErrorAlert>{error}</ErrorAlert>}

              <button type="submit" disabled={loading} className="btn btn-primary w-full">
                {loading ? 'Entrando…' : 'Entrar'}
              </button>
            </form>

            {import.meta.env.DEV && (
              <DemoAccounts
                onSelect={(demoEmail, demoPassword) => {
                  setEmail(demoEmail);
                  setPassword(demoPassword);
                  setError('');
                }}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
