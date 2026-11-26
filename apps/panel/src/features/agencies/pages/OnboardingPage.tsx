import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Field from '@/shared/ui/Field';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Consent from '@/features/legal/components/Consent';
import { useAgencyRegistration } from '../hooks/useAgencyRegistration';

const STEPS = [
  { n: 1, title: 'Registra tus datos', text: 'RNT, matrícula y contacto.' },
  { n: 2, title: 'Verificamos', text: 'Contrastamos el RNT y la matrícula.' },
  { n: 3, title: 'Publica y vende', text: 'Tus planes aparecen en la app.' },
];

export default function OnboardingPage() {
  const {
    fields,
    change,
    acceptsPrivacy,
    setAcceptsPrivacy,
    acceptsTerms,
    setAcceptsTerms,
    saving,
    error,
    issues,
    errorFor,
    missing,
    form,
    save,
  } = useAgencyRegistration();

  return (
    <Page width={760}>
      <PageHeader
        title="Registra tu agencia"
        context={
          <>
            Solo publicamos agencias formales: verificamos tu Registro Nacional de Turismo (RNT) y tu matrícula mercantil antes
            de que tus planes aparezcan en el catálogo. Hasta que registres tu agencia no podrás usar Planes, Ventas ni
            Liquidaciones.
          </>
        }
      />

      <ol className="mt-6 grid gap-3 sm:grid-cols-3">
        {STEPS.map((p) => (
          <li key={p.n} className="tarjeta flex items-start gap-3 p-4">
            <span className="grid size-8 shrink-0 place-items-center rounded-pildora bg-helecho text-detalle font-bold text-sobre-helecho">
              {p.n}
            </span>{' '}
            <span>
              <span className="block text-cuerpo leading-tight font-bold">{p.title}</span>{' '}
              <span className="mt-0.5 block text-detalle text-tinta-2">{p.text}</span>
            </span>
          </li>
        ))}
      </ol>

      <form ref={form} className="tarjeta mt-5 grid gap-4 p-5 sm:grid-cols-2 sm:p-6" onSubmit={save} noValidate>
        <p className="text-detalle text-tinta-2 sm:col-span-2">Todos los campos son obligatorios, salvo WhatsApp y la descripción.</p>

        <Field
          className="sm:col-span-2"
          label="Nombre de la agencia"
          error={errorFor('name')}
          control={(a) => (
            <input {...a} value={fields.name} onChange={(e) => change('name', e.target.value)} className="campo" autoComplete="organization" />
          )}
        />
        <Field
          label="Número de RNT"
          help="Registro Nacional de Turismo: el número de tu certificado, de 4 a 8 dígitos."
          error={errorFor('rnt')}
          control={(a) => (
            <input
              {...a}
              value={fields.rntNumber}
              onChange={(e) => change('rntNumber', e.target.value)}
              className="campo"
              inputMode="numeric"
              placeholder="Ej. 85421"
            />
          )}
        />
        <Field
          label="Matrícula mercantil"
          help="La de la Cámara de Comercio, solo números; puedes usar guiones."
          error={errorFor('registration')}
          control={(a) => (
            <input
              {...a}
              value={fields.registration}
              onChange={(e) => change('registration', e.target.value)}
              className="campo"
              inputMode="numeric"
              placeholder="Ej. 02345678-9"
            />
          )}
        />
        <Field
          label="Ciudad"
          error={errorFor('city')}
          control={(a) => (
            <input {...a} value={fields.city} onChange={(e) => change('city', e.target.value)} className="campo" autoComplete="address-level2" />
          )}
        />
        <Field
          label="Teléfono"
          error={errorFor('phone')}
          control={(a) => (
            <input
              {...a}
              value={fields.phone}
              onChange={(e) => change('phone', e.target.value)}
              className="campo"
              type="tel"
              autoComplete="tel"
            />
          )}
        />
        <Field
          label="Correo de contacto"
          error={errorFor('email')}
          control={(a) => (
            <input
              {...a}
              value={fields.email}
              onChange={(e) => change('email', e.target.value)}
              className="campo"
              type="email"
              autoComplete="email"
            />
          )}
        />
        <Field
          label="WhatsApp (opcional)"
          control={(a) => (
            <input
              {...a}
              value={fields.whatsapp}
              onChange={(e) => change('whatsapp', e.target.value)}
              placeholder="+57…"
              className="campo"
              type="tel"
            />
          )}
        />
        <Field
          className="sm:col-span-2"
          label="Descripción (opcional)"
          control={(a) => (
            <textarea
              {...a}
              rows={3}
              value={fields.description}
              onChange={(e) => change('description', e.target.value)}
              className="campo resize-none"
              placeholder="Qué tipo de experiencias ofreces y desde cuándo operas."
            ></textarea>
          )}
        />

        <div className="border-t border-linea pt-4 sm:col-span-2">
          <Consent
            privacy={acceptsPrivacy}
            setPrivacy={setAcceptsPrivacy}
            terms={acceptsTerms}
            setTerms={setAcceptsTerms}
            privacyError={errorFor('privacy')}
            termsError={errorFor('terms')}
          />
        </div>

        {issues.length > 0 && <ErrorAlert className="sm:col-span-2">Para enviar falta completar {missing}.</ErrorAlert>}
        {error && <ErrorAlert className="sm:col-span-2">{error}</ErrorAlert>}

        <div className="flex justify-end sm:col-span-2">
          <button type="submit" className="btn btn-primario" disabled={saving}>
            {saving ? 'Enviando…' : 'Enviar a verificación'}
          </button>
        </div>
      </form>
    </Page>
  );
}
