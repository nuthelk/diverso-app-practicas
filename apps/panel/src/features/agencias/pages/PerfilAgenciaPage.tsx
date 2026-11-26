import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import Card from '@/shared/ui/Card';
import Empty from '@/shared/ui/Empty';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import StatusPill from '@/shared/ui/StatusPill';
import Field from '@/shared/ui/Field';
import { textoVigencia } from '../model/verificacion';
import { avisarCambioAgencia } from '../model/cambios-agencia';
import LogoAgencia from '../components/LogoAgencia';
import { useMiAgencia } from '../hooks/useMiAgencia';
import { useEdicionDatosAgencia } from '../hooks/useEdicionDatosAgencia';

/** Lo que la agencia no llenó (teléfono, correo y WhatsApp pueden ser null) se dice, no se deja en blanco. */
const registrado = (valor: string | null) => (valor ?? '').trim() || 'No registrado';

/**
 * El perfil de la agencia: su logo (cambiar o quitar) y sus datos de contacto, que se editan aquí. El RNT y la
 * matrícula respaldan la verificación: se muestran pero no se cambian. Se abre desde el menú de cuenta del marco.
 */
export default function PerfilAgenciaPage() {
  const { cargando, error, datos: agencia, setDatos: setAgencia, recargar } = useMiAgencia();
  const {
    editando,
    borrador,
    cambiar,
    fallas,
    errorDe,
    faltan,
    guardando,
    errorGuardado,
    formulario,
    botonEditar,
    empezarEdicion,
    cerrarEdicion,
    alTeclear,
    guardar,
  } = useEdicionDatosAgencia(agencia, setAgencia);

  function logoActualizado(logoUrl: string | null) {
    setAgencia((a) => (a ? { ...a, logo_url: logoUrl } : a));
    avisarCambioAgencia();
  }

  if (cargando) return <PageSkeleton width={820} rows={2} className="h-40" />;

  const vigencia = agencia ? textoVigencia(agencia) : null;

  return (
    <Page width={820}>
      <PageHeader title="Perfil de la agencia" context="Tu logo y los datos de contacto de tu agencia." />

      {error ? (
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <ErrorAlert>{error}</ErrorAlert>
          <button type="button" className="btn btn-secundario btn-chico" onClick={recargar}>
            Reintentar
          </button>
        </div>
      ) : !agencia ? (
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
          <LogoAgencia agencia={agencia} onactualizado={logoActualizado} />

          <Card
            title="Datos de la agencia"
            description={
              editando ? 'Los viajeros ven el nombre, la ciudad y la descripción de tu agencia.' : 'Así se presenta y se contacta tu agencia.'
            }
            action={
              !editando && (
                <button ref={botonEditar} type="button" className="btn btn-secundario btn-chico" onClick={empezarEdicion}>
                  Editar datos
                </button>
              )
            }
          >
            {editando ? (
              // Escape llega desde los campos del formulario (el diálogo de confirmación vive fuera de él).
              <form ref={formulario} className="grid gap-4 sm:grid-cols-2" onSubmit={guardar} onKeyDown={alTeclear} noValidate>
                {fallas.length > 0 && <ErrorAlert className="sm:col-span-2">Para guardar falta completar {faltan}.</ErrorAlert>}
                {errorGuardado && <ErrorAlert className="sm:col-span-2">{errorGuardado}</ErrorAlert>}

                <Field
                  className="sm:col-span-2"
                  label="Nombre de la agencia"
                  error={errorDe('nombre')}
                  control={(a) => (
                    <input {...a} value={borrador.nombre} onChange={(e) => cambiar('nombre', e.target.value)} className="campo" autoComplete="organization" />
                  )}
                />
                <Field
                  label="Ciudad"
                  error={errorDe('ciudad')}
                  control={(a) => (
                    <input {...a} value={borrador.ciudad} onChange={(e) => cambiar('ciudad', e.target.value)} className="campo" autoComplete="address-level2" />
                  )}
                />
                <Field
                  label="Teléfono"
                  error={errorDe('telefono')}
                  control={(a) => (
                    <input
                      {...a}
                      value={borrador.telefono}
                      onChange={(e) => cambiar('telefono', e.target.value)}
                      className="campo"
                      type="tel"
                      autoComplete="tel"
                    />
                  )}
                />
                <Field
                  label="Correo de contacto"
                  error={errorDe('email')}
                  control={(a) => (
                    <input
                      {...a}
                      value={borrador.email}
                      onChange={(e) => cambiar('email', e.target.value)}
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
                      value={borrador.whatsapp}
                      onChange={(e) => cambiar('whatsapp', e.target.value)}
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
                      value={borrador.descripcion}
                      onChange={(e) => cambiar('descripcion', e.target.value)}
                      className="campo resize-none"
                      placeholder="Qué tipo de experiencias ofreces y desde cuándo operas."
                    ></textarea>
                  )}
                />

                <div className="border-t border-linea pt-4 sm:col-span-2">
                  <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-detalle text-tinta-2">Número de RNT</dt>
                      <dd className="font-semibold tabular-nums">{agencia.numero_rnt}</dd>
                    </div>
                    <div>
                      <dt className="text-detalle text-tinta-2">Matrícula mercantil</dt>
                      <dd className="font-semibold tabular-nums">{agencia.matricula_camara_comercio}</dd>
                    </div>
                  </dl>
                  <p className="mt-2 text-detalle text-tinta-2">No se pueden cambiar desde aquí: respaldan la verificación de tu agencia.</p>
                </div>

                <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
                  <button type="button" className="btn btn-secundario" disabled={guardando} onClick={cerrarEdicion}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-primario" disabled={guardando}>
                    {guardando ? 'Guardando…' : 'Guardar'}
                  </button>
                </div>
              </form>
            ) : (
              <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <dt className="text-detalle text-tinta-2">Nombre</dt>
                  <dd className="text-destacado font-semibold [overflow-wrap:anywhere]">{agencia.nombre}</dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">Verificación</dt>
                  <dd className="mt-0.5">
                    <StatusPill status={agencia.estado_verificacion} />
                  </dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">Ciudad</dt>
                  <dd>{agencia.ciudad}</dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">Número de RNT</dt>
                  <dd className="font-semibold tabular-nums">{agencia.numero_rnt}</dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">Vigencia del RNT</dt>
                  <dd className={`font-semibold ${vigencia?.clase}`}>{vigencia?.texto}</dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">Matrícula mercantil</dt>
                  <dd className="font-semibold tabular-nums">{agencia.matricula_camara_comercio}</dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">Correo de contacto</dt>
                  <dd className="[overflow-wrap:anywhere]">{registrado(agencia.email)}</dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">Teléfono</dt>
                  <dd>{registrado(agencia.telefono)}</dd>
                </div>
                <div>
                  <dt className="text-detalle text-tinta-2">WhatsApp</dt>
                  <dd>{registrado(agencia.whatsapp)}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-detalle text-tinta-2">Descripción</dt>
                  <dd className="max-w-[68ch] whitespace-pre-line [overflow-wrap:anywhere]">{registrado(agencia.descripcion)}</dd>
                </div>
              </dl>
            )}
          </Card>
        </div>
      )}
    </Page>
  );
}
