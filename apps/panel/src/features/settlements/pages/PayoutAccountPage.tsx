import PageSkeleton from '@/shared/ui/PageSkeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Empty from '@/shared/ui/Empty';
import Select from '@/shared/ui/Select';
import Card from '@/shared/ui/Card';
import Field from '@/shared/ui/Field';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import { BANKS, ACCOUNT_TYPES, DOCUMENT_TYPES, type AccountType, type DocumentType } from '../model/settlements';
import { usePayoutAccount } from '../hooks/usePayoutAccount';

/** La cuenta a la que se dispersan las liquidaciones. Contenedor: el estado vive en `useCuentaDispersion`. */
export default function PayoutAccountPage() {
  const { loading, saving, error, agency, exists, account, setAccount, errors, show, save } = usePayoutAccount();

  if (loading) return <PageSkeleton rows={4} className="h-14" width={640} />;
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
    <Page width={640}>
      <PageHeader
        title="Cuenta para dispersiones"
        context={
          <>
            Es la cuenta a la que se dispersan tus liquidaciones. Solo tu agencia y el equipo Diverso pueden verla; en las
            listas solo se muestran los 4 últimos dígitos.
          </>
        }
      />

      <p className="mt-4 text-detalle text-tinta-2">Todos los campos son obligatorios.</p>

      <Card label="Datos de la cuenta" className="mt-3">
        <form className="space-y-4" onSubmit={save} noValidate>
          <Field
            label="Banco"
            error={show(errors.bank)}
            control={(attrs) => (
              <>
                <input
                  className="campo"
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span id="account-type-label" className="etiqueta-campo">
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
                  className="campo tabular-nums"
                  inputMode="numeric"
                  autoComplete="off"
                  aria-required="true"
                  value={account.accountNumber}
                  onChange={(e) => setAccount((c) => ({ ...c, accountNumber: e.target.value }))}
                  {...attrs}
                />
              )}
            />
          </div>

          <Field
            label="Titular"
            error={show(errors.holder)}
            control={(attrs) => (
              <input
                className="campo"
                value={account.holder}
                onChange={(e) => setAccount((c) => ({ ...c, holder: e.target.value }))}
                aria-required="true"
                autoComplete="off"
                {...attrs}
              />
            )}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span id="document-type-label" className="etiqueta-campo">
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
                  className="campo tabular-nums"
                  autoComplete="off"
                  aria-required="true"
                  value={account.documentNumber}
                  onChange={(e) => setAccount((c) => ({ ...c, documentNumber: e.target.value }))}
                  {...attrs}
                />
              )}
            />
          </div>

          {error && <ErrorAlert>{error}</ErrorAlert>}

          <div className="flex justify-end gap-2 pt-1">
            <a className="btn btn-secundario" href="#/liquidaciones">
              Cancelar
            </a>
            <button type="submit" className="btn btn-primario" disabled={saving}>
              {saving ? 'Guardando…' : exists ? 'Actualizar cuenta' : 'Guardar cuenta'}
            </button>
          </div>
        </form>
      </Card>
    </Page>
  );
}
