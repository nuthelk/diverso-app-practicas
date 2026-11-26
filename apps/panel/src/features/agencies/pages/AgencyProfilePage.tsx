import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import Card from '@/shared/ui/Card';
import Empty from '@/shared/ui/Empty';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import StatusPill from '@/shared/ui/StatusPill';
import Field from '@/shared/ui/Field';
import { validityText } from '../model/verification';
import { notifyAgencyChange } from '../model/agency-changes';
import AgencyLogo from '../components/AgencyLogo';
import { useMyAgency } from '../hooks/useMyAgency';
import { useAgencyDetailsEditor } from '../hooks/useAgencyDetailsEditor';

/** Lo que la agencia no llenó (teléfono, correo y WhatsApp pueden ser null) se dice, no se deja en blanco. */
const orNotRegistered = (value: string | null) => (value ?? '').trim() || 'No registrado';

/**
 * El perfil de la agencia: su logo (cambiar o quitar) y sus datos de contacto, que se editan aquí. El RNT y la
 * matrícula respaldan la verificación: se muestran pero no se cambian. Se abre desde el menú de cuenta del marco.
 */
export default function AgencyProfilePage() {
  const { loading, error, data: agency, setData: setAgency, reload } = useMyAgency();
  const {
    editing,
    draft,
    change,
    issues,
    errorFor,
    missing,
    saving,
    saveError,
    form,
    editButton,
    startEditing,
    stopEditing,
    handleKeyDown,
    save,
  } = useAgencyDetailsEditor(agency, setAgency);

  function onLogoUpdated(logoUrl: string | null) {
    setAgency((a) => (a ? { ...a, logo_url: logoUrl } : a));
    notifyAgencyChange();
  }

  if (loading) return <PageSkeleton width={820} rows={2} className="h-40" />;

  const validity = agency ? validityText(agency) : null;

  return (
    <Page width={820}>
      <PageHeader title="Perfil de la agencia" context="Tu logo y los datos de contacto de tu agencia." />

      {error ? (
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <ErrorAlert>{error}</ErrorAlert>
          <button type="button" className="btn btn-secundario btn-chico" onClick={reload}>
            Reintentar
          </button>
        </div>
      ) : !agency ? (
        <div className="mt-6 tarjeta">
          <Empty
            icon="building"
            title="Aún no tienes agencia"
            message="Registra tu agencia para tener un perfil."
            action={
              <a className="btn btn-primario" href="#/onboarding">
                Registrar mi agencia
              </a>
            }
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-6">
          <AgencyLogo agency={agency} onUpdated={onLogoUpdated} />

          <Card
            title="Datos de la agencia"
            description={
              editing ? 'Los viajeros ven el nombre, la ciudad y la descripción de tu agencia.' : 'Así se presenta y se contacta tu agencia.'
            }
            action={
              !editing && (
                <button ref={editButton} type="button" className="btn btn-secundario btn-chico" onClick={startEditing}>
                  Editar datos
                </button>
              )
            }
          >
            {editing ? (
              // Escape llega desde los campos del formulario (el diálogo de confirmación vive fuera de él).
              <form ref={form} className="grid gap-4 sm:grid-cols-2" onSubmit={save} onKeyDown={handleKeyDown} noValidate>
                {issues.length > 0 && <ErrorAlert className="sm:col-span-2">Para guardar falta completar {missing}.</ErrorAlert>}
                {saveError && <ErrorAlert className="sm:col-span-2">{saveError}</ErrorAlert>}

                <Field
                  className="sm:col-span-2"
                  label="Nombre de la agencia"
                  error={errorFor('name')}
                  control={(a) => (
                    <input {...a} value={draft.nombre} onChange={(e) => change('nombre', e.target.value)} className="campo" autoComplete="organization" />
                  )}
                />
                <Field
                  label="Ciudad"
                  error={errorFor('city')}
                  control={(a) => (
                    <input {...a} value={draft.ciudad} onChange={(e) => change('ciudad', e.target.value)} className="campo" autoComplete="address-level2" />
                  )}
                />
                <Field
                  label="Teléfono"
                  error={errorFor('phone')}
                  control={(a) => (
                    <input
                      {...a}
                      value={draft.telefono}
                      onChange={(e) => change('telefono', e.target.value)}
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
                      value={draft.email}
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
                      value={draft.whatsapp}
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
                      value={draft.descripcion}
                      onChange={(e) => change('descripcion', e.target.value)}
                      className="campo resize-none"
                      placeholder="Qué tipo de experiencias ofreces y desde cuándo operas."
                    ></textarea>
                  )}
                />

                <div className="border-t border-linea pt-4 sm:col-span-2">
                  <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-detalle text-tinta-2">Número de RNT</dt>
                      <dd className="font-semibold tabular-nums">{agency.numero_rnt}</dd>
                    </div>
                    <div>
                      <dt className="text-detalle text-tinta-2">Matrícula mercantil</dt>
                      <dd className="font-semibold tabular-nums">{agency.matricula_camara_comercio}</dd>
                    </div>
                  </dl>
                  <p className="mt-2 text-detalle text-tinta-2">No se pueden cambiar desde aquí: respaldan la verificación de tu agencia.</p>
                </div>

                <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
                  <button type="button" className="btn btn-secundario" disabled={saving} onClick={stopEditing}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-primario" disabled={saving}>
                    {saving ? 'Guardando…' : 'Guardar'}
                  </button>
                </div>
              </form>
            ) : (
              <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <dt className="text-detalle text-tinta-2">Nombre</dt>
                  <dd className="text-destacado font-semibold [overflow-wrap:anywhere]">{agency.nombre}</dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">Verificación</dt>
                  <dd className="mt-0.5">
                    <StatusPill status={agency.estado_verificacion} />
                  </dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">Ciudad</dt>
                  <dd>{agency.ciudad}</dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">Número de RNT</dt>
                  <dd className="font-semibold tabular-nums">{agency.numero_rnt}</dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">Vigencia del RNT</dt>
                  <dd className={`font-semibold ${validity?.className}`}>{validity?.text}</dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">Matrícula mercantil</dt>
                  <dd className="font-semibold tabular-nums">{agency.matricula_camara_comercio}</dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">Correo de contacto</dt>
                  <dd className="[overflow-wrap:anywhere]">{orNotRegistered(agency.email)}</dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">Teléfono</dt>
                  <dd>{orNotRegistered(agency.telefono)}</dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">WhatsApp</dt>
                  <dd>{orNotRegistered(agency.whatsapp)}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-detalle text-tinta-2">Descripción</dt>
                  <dd className="max-w-[68ch] whitespace-pre-line [overflow-wrap:anywhere]">{orNotRegistered(agency.descripcion)}</dd>
                </div>
              </dl>
            )}
          </Card>
        </div>
      )}
    </Page>
  );
}
