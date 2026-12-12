import type { ReactNode } from 'react';
import PageHeader from '@/shared/ui/PageHeader';
import Field from '@/shared/ui/Field';
import Notice from '@/shared/ui/Notice';
import Consent from '@/features/legal/components/Consent';
import { useAgencyRegistration } from '../hooks/useAgencyRegistration';
import OnboardingSteps from '../components/onboarding/OnboardingSteps';
import OnboardingTopBar from '../components/onboarding/OnboardingTopBar';

/** Una sección de la tarjeta del formulario: su título y sus campos, separada de la anterior por un divisor. */
function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line px-5 py-5 first:border-t-0 sm:px-6">
      <h2 className="mb-3.5 text-body font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/**
 * El registro de la agencia, en pantalla enfocada: su propia barra (marca, tema, cuenta y salir), los tres pasos a la
 * izquierda y el formulario a la derecha. No usa nada del riel; quien la envuelva pone el `<main>`.
 */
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
    hasAgency,
    issues,
    errorFor,
    missing,
    form,
    save,
  } = useAgencyRegistration();

  return (
    <div className="min-h-screen bg-canvas">
      <OnboardingTopBar />

      <div className="appear mx-auto grid w-full max-w-[1080px] gap-6 px-4 pt-6 pb-10 sm:px-8 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-12 lg:pt-7">
        <aside aria-label="Pasos del registro" className="lg:sticky lg:top-8 lg:self-start lg:pt-1.5">
          <OnboardingSteps label="Pasos para vender en Diverso" current={0} />
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          <PageHeader
            title="Registra tu agencia"
            context="Solo publicamos agencias formales: verificamos tu Registro Nacional de Turismo (RNT) y tu matrícula mercantil antes de que tus planes aparezcan en el catálogo. Hasta que registres tu agencia no podrás usar Planes, Ventas ni Liquidaciones."
          />

          {issues.length > 0 && (
            <Notice tone="error" role="alert">
              Para enviar falta completar {missing}.
            </Notice>
          )}
          {error && (
            <Notice
              tone="error"
              role="alert"
              action={
                hasAgency && (
                  <a href="#/dashboard" className="btn btn-secondary btn-sm">
                    Ir al resumen
                  </a>
                )
              }
            >
              {error}
            </Notice>
          )}

          <form ref={form} aria-label="Datos de la agencia" className="card overflow-hidden" onSubmit={save} noValidate>
            <p className="px-5 pt-4 text-detail text-ink-3 sm:px-6">Todos los campos son obligatorios, salvo WhatsApp y la descripción.</p>

            <FormSection title="Datos legales">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  className="sm:col-span-2"
                  label="Nombre de la agencia"
                  error={errorFor('name')}
                  control={(a) => (
                    <input {...a} value={fields.name} onChange={(e) => change('name', e.target.value)} className="field" autoComplete="organization" />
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
                      className="field"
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
                      className="field"
                      inputMode="numeric"
                      placeholder="Ej. 02345678-9"
                    />
                  )}
                />
              </div>
            </FormSection>

            <FormSection title="Contacto">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Ciudad"
                  error={errorFor('city')}
                  control={(a) => (
                    <input {...a} value={fields.city} onChange={(e) => change('city', e.target.value)} className="field" autoComplete="address-level2" />
                  )}
                />
                <Field
                  label="Teléfono"
                  error={errorFor('phone')}
                  control={(a) => (
                    <input {...a} value={fields.phone} onChange={(e) => change('phone', e.target.value)} className="field" type="tel" autoComplete="tel" />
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
                      className="field"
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
                      className="field"
                      type="tel"
                    />
                  )}
                />
              </div>
            </FormSection>

            <FormSection title="Presentación">
              <Field
                label="Descripción (opcional)"
                control={(a) => (
                  <textarea
                    {...a}
                    rows={3}
                    value={fields.description}
                    onChange={(e) => change('description', e.target.value)}
                    className="field resize-none"
                    placeholder="Qué tipo de experiencias ofreces y desde cuándo operas."
                  ></textarea>
                )}
              />
            </FormSection>

            <div className="border-t border-line px-5 py-5 sm:px-6">
              <Consent
                privacy={acceptsPrivacy}
                setPrivacy={setAcceptsPrivacy}
                terms={acceptsTerms}
                setTerms={setAcceptsTerms}
                privacyError={errorFor('privacy')}
                termsError={errorFor('terms')}
              />
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-line bg-surface-2 px-5 py-3.5 sm:px-6">
              <span className="text-detail text-ink-2">Te avisaremos por correo cuando verifiquemos tu agencia.</span>
              <button type="submit" className="btn btn-primary max-sm:w-full" disabled={saving}>
                {saving ? 'Enviando…' : 'Enviar a verificación'}
              </button>
            </footer>
          </form>
        </div>
      </div>
    </div>
  );
}
