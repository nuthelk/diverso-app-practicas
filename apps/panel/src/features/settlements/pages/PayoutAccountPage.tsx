import PageSkeleton from '@/shared/ui/PageSkeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Empty from '@/shared/ui/Empty';
import Select from '@/shared/ui/Select';
import Card from '@/shared/ui/Card';
import Field from '@/shared/ui/Field';
import Notice from '@/shared/ui/Notice';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import { BANKS, ACCOUNT_TYPES, DOCUMENT_TYPES, type AccountType, type DocumentType } from '../model/settlements';
import { usePayoutAccount } from '../hooks/usePayoutAccount';

/** Los pasos de «Cómo te pagamos»; la comisión sale de la agencia. */
const payoutSteps = (commissionPct: number) => [
  { title: 'Vendes', text: 'El viajero paga con Wompi: tarjeta, PSE, Nequi, Daviplata o Bancolombia.' },
  { title: 'Liquidamos', text: `Cada semana sumamos tus ventas pagadas y descontamos la comisión del ${commissionPct} %.` },
  { title: 'Dispersamos', text: 'Enviamos el saldo a esta cuenta.' },
];

/** La cuenta a la que se dispersan las liquidaciones. Contenedor: el estado vive en `usePayoutAccount`. */
export default function PayoutAccountPage() {
  const { loading, saving, error, agency, exists, account, setAccount, errors, show, save } = usePayoutAccount();

  if (loading) return <PageSkeleton rows={4} className="h-14" />;
  if (!agency) {
    return (
      <Empty
        icon={error ? 'offline' : 'building'}
        title={error ? 'Sin conexión' : 'Aún no tienes agencia'}
        message={error || 'Registra tu agencia para configurar tu cuenta para dispersiones.'}
      />
    );
  }

  return (
    <Page>
      <PageHeader title="Cuenta para dispersiones" context="A esta cuenta enviamos el saldo de tus ventas." />

      <div className="mt-5 grid items-start gap-4 xl:grid-cols-12">
        <Card
          title="Datos de la cuenta"
          description="Todos los campos son obligatorios. Solo tu agencia y el equipo Diverso pueden ver el número completo; en las listas solo se muestran los 4 últimos dígitos."
          flush
          className="xl:col-span-7"
        >
          <form className="grid gap-4 px-4.5 pb-4.5 sm:grid-cols-2" onSubmit={save} noValidate>
            <Field
              label="Banco"
              error={show(errors.bank)}
              control={(attrs) => (
                <>
                  <input
                    className="field"
                    list="suggested-banks"
                    value={account.bank}
                    onChange={(e) => setAccount((c) => ({ ...c, bank: e.target.value }))}
                    aria-required="true"
                    autoComplete="off"
                    {...attrs}
                  />
                  <datalist id="suggested-banks">
                    {BANKS.map((b) => (
                      <option key={b} value={b}></option>
                    ))}
                  </datalist>
                </>
              )}
            />
            <div>
              <span id="account-type-label" className="field-label">
                Tipo de cuenta
              </span>
              <Select
                labelledBy="account-type-label"
                options={ACCOUNT_TYPES}
                value={account.accountType}
                onChange={(v) => setAccount((c) => ({ ...c, accountType: v as AccountType }))}
              />
            </div>

            <Field
              label="Número de cuenta"
              error={show(errors.accountNumber)}
              control={(attrs) => (
                <input
                  className="field tabular-nums"
                  inputMode="numeric"
                  autoComplete="off"
                  aria-required="true"
                  value={account.accountNumber}
                  onChange={(e) => setAccount((c) => ({ ...c, accountNumber: e.target.value }))}
                  {...attrs}
                />
              )}
            />
            <Field
              label="Titular"
              error={show(errors.holder)}
              control={(attrs) => (
                <input
                  className="field"
                  value={account.holder}
                  onChange={(e) => setAccount((c) => ({ ...c, holder: e.target.value }))}
                  aria-required="true"
                  autoComplete="off"
                  {...attrs}
                />
              )}
            />

            <div>
              <span id="document-type-label" className="field-label">
                Tipo de documento
              </span>
              <Select
                labelledBy="document-type-label"
                options={DOCUMENT_TYPES}
                value={account.documentType}
                onChange={(v) => setAccount((c) => ({ ...c, documentType: v as DocumentType }))}
              />
            </div>
            <Field
              label="Número de documento"
              error={show(errors.documentNumber)}
              control={(attrs) => (
                <input
                  className="field tabular-nums"
                  autoComplete="off"
                  aria-required="true"
                  value={account.documentNumber}
                  onChange={(e) => setAccount((c) => ({ ...c, documentNumber: e.target.value }))}
                  {...attrs}
                />
              )}
            />

            {error && <ErrorAlert>{error}</ErrorAlert>}

            <div className="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
              <a className="btn btn-secondary" href="#/liquidaciones">
                Cancelar
              </a>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Guardando…' : exists ? 'Actualizar cuenta' : 'Guardar cuenta'}
              </button>
            </div>
          </form>
        </Card>

        <div className="grid gap-4 xl:col-span-5">
          <Card title="Cómo te pagamos" flush>
            <ol className="grid px-4.5 pb-4.5">
              {payoutSteps(agency.comision_pct).map((step, index, steps) => (
                <li key={step.title} className="relative grid grid-cols-[1.75rem_1fr] gap-3 pb-4.5 last:pb-0">
                  {index < steps.length - 1 && <span aria-hidden="true" className="absolute top-8 bottom-0.5 left-3.5 w-px bg-line-strong"></span>}
                  <span
                    aria-hidden="true"
                    className="figure grid size-7 place-items-center rounded-full bg-sunken text-detail font-semibold text-ink"
                  >
                    {index + 1}
                  </span>{' '}
                  <div>
                    <h3 className="font-sans text-detail font-semibold">{step.title}</h3>{' '}
                    <p className="text-detail text-ink-2">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
          <Notice tone="warning" role="note">
            Modo de prueba: las dispersiones no mueven dinero real.
          </Notice>
        </div>
      </div>
    </Page>
  );
}
