import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import Field from '@/shared/ui/Field';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import { signIn, useAuth } from '../model/auth';
import AuthLayout from '../components/AuthLayout';
import DemoAccounts from './DemoAccounts';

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
    <AuthLayout>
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

      <p className="mt-6 text-center text-body text-ink-2">
        ¿Tu agencia aún no tiene cuenta?{' '}
        <a href="#/registro" className="link">
          Créala aquí
        </a>
      </p>
    </AuthLayout>
  );
}
