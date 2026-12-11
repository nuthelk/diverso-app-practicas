import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import Field from '@/shared/ui/Field';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import { signUp, useAuth } from '../model/auth';
import AuthLayout from '../components/AuthLayout';

/** Mínimo de la contraseña: el mismo de Supabase y de la app del viajero. */
const MIN_PASSWORD_LENGTH = 6;

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
}

/** Crear la cuenta de una agencia. Con sesión sigue al Starter, que la lleva al onboarding. */
export default function SignUpPage() {
  const { userId } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [sending, setSending] = useState(false);
  const [emailTaken, setEmailTaken] = useState(false);
  const [error, setError] = useState('');
  /** El correo al que Supabase mandó la confirmación, si la pidió. */
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const afterRender = useAfterRender();

  function validate(): FieldErrors {
    return {
      ...(name.trim() ? {} : { name: 'Escribe tu nombre.' }),
      ...(email.trim() ? {} : { email: 'Escribe el correo de tu agencia.' }),
      ...(password.length >= MIN_PASSWORD_LENGTH ? {} : { password: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` }),
    };
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      // Ya dibujados como inválidos, el foco va al primer campo por corregir.
      afterRender(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setSending(true);
    setEmailTaken(false);
    setError('');
    try {
      const result = await signUp(name.trim(), email.trim(), password);
      if (result === 'signed-in') navigate('/starter');
      else if (result === 'confirm-email') setConfirmationSentTo(email.trim());
      else setEmailTaken(true);
    } catch {
      setError('No pudimos crear tu cuenta. Revisa tu conexión e inténtalo de nuevo en un momento.');
    } finally {
      setSending(false);
    }
  }

  useEffect(() => {
    if (userId) navigate('/starter');
  }, [userId, navigate]);

  return (
    <AuthLayout>
      {confirmationSentTo ? (
        <div role="status">
          <h1 className="text-page">Revisa tu correo</h1>
          <p className="mt-2 text-body text-ink-2">
            Te enviamos un enlace de confirmación a <b>{confirmationSentTo}</b>. Ábrelo para activar tu cuenta y luego entra a tu panel.
          </p>
        </div>
      ) : (
        <>
          <h1 className="text-page">Crea la cuenta de tu agencia</h1>
          <p className="mt-2 text-body text-ink-2">
            Después registras tu agencia y verificamos tu RNT antes de que publiques tus planes.
          </p>

          <form ref={form} className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
            <Field
              label="Tu nombre"
              error={errors.name}
              control={(a) => (
                <input {...a} type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="field" />
              )}
            />
            <Field
              label="Correo de la agencia"
              error={errors.email}
              control={(a) => (
                <input
                  {...a}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tucorreo@agencia.com"
                  autoComplete="email"
                  className="field"
                />
              )}
            />
            <Field
              label="Contraseña"
              help={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres.`}
              error={errors.password}
              control={(a) => (
                <input
                  {...a}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  className="field"
                />
              )}
            />

            {emailTaken && (
              <ErrorAlert>
                Ese correo ya tiene una cuenta.{' '}
                <a href="#/login" className="link">
                  Inicia sesión
                </a>
              </ErrorAlert>
            )}
            {error && <ErrorAlert>{error}</ErrorAlert>}

            <button type="submit" disabled={sending} className="btn btn-primary w-full">
              {sending ? 'Creando cuenta…' : 'Crear cuenta'}
            </button>
          </form>
        </>
      )}

      <p className="mt-6 text-center text-body text-ink-2">
        ¿Ya tienes cuenta?{' '}
        <a href="#/login" className="link">
          Entra aquí
        </a>
      </p>
    </AuthLayout>
  );
}
