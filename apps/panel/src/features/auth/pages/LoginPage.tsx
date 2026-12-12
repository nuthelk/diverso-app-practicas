import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import Field from '@/shared/ui/Field';
import Notice from '@/shared/ui/Notice';
import { ICONS } from '@/shared/ui/icons';
import { signIn, useAuth } from '../model/auth';
import AuthLayout, { AuthHeading } from '../components/AuthLayout';
import AuthInput from './AuthInput';
import DemoAccounts from './DemoAccounts';
import LoginPanel from './LoginPanel';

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
    <AuthLayout panel={<LoginPanel />}>
      <AuthHeading lead="Publica planes, gestiona cupos y concilia tus pagos.">Entra a tu panel</AuthHeading>

      <form className="mt-7 flex flex-col gap-4" onSubmit={handleSubmit}>
        {error && (
          <Notice tone="error" role="alert">
            {error}
          </Notice>
        )}
        <Field
          label="Correo de la agencia"
          control={(a) => (
            <AuthInput
              {...a}
              icon={ICONS.mail}
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tucorreo@agencia.com"
              autoComplete="username"
            />
          )}
        />
        <Field
          label="Contraseña"
          control={(a) => (
            <AuthInput
              {...a}
              icon={ICONS.lock}
              reveal
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          )}
        />

        <button type="submit" disabled={loading} aria-busy={loading || undefined} className="btn btn-primary mt-1 min-h-11 w-full text-body">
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

      <p className="mt-5 text-center text-detail text-ink-2">
        ¿Tu agencia aún no tiene cuenta?{' '}
        <a href="#/registro" className="link">
          Créala aquí
        </a>
      </p>
    </AuthLayout>
  );
}
