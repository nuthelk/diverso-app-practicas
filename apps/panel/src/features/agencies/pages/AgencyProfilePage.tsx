import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import Card from '@/shared/ui/Card';
import Empty from '@/shared/ui/Empty';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import { notifyAgencyChange } from '../model/agency-changes';
import AgencyDetailsForm from '../components/profile/AgencyDetailsForm';
import AgencyDetailsView from '../components/profile/AgencyDetailsView';
import ProfileIdentity from '../components/profile/ProfileIdentity';
import { useMyAgency } from '../hooks/useMyAgency';
import { useAgencyDetailsEditor } from '../hooks/useAgencyDetailsEditor';

/**
 * El perfil de la agencia: a la izquierda su identidad (logo, verificación, RNT y matrícula, que se muestran pero no se
 * cambian) y a la derecha los datos de contacto y la descripción, que se editan aquí. Se abre desde el menú.
 */
export default function AgencyProfilePage() {
  const { loading, error, data: agency, setData: setAgency, reload } = useMyAgency();
  const editor = useAgencyDetailsEditor(agency, setAgency);
  const { editing, editButton, startEditing } = editor;

  function onLogoUpdated(logoUrl: string | null) {
    setAgency((a) => (a ? { ...a, logo_url: logoUrl } : a));
    notifyAgencyChange();
  }

  if (loading) return <PageSkeleton rows={2} className="h-40" />;

  return (
    <Page>
      <PageHeader title="Perfil de la agencia" context="Así te ven los viajeros en la app." />

      {error ? (
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <ErrorAlert>{error}</ErrorAlert>
          <button type="button" className="btn btn-secondary btn-sm" onClick={reload}>
            Reintentar
          </button>
        </div>
      ) : !agency ? (
        <div className="mt-6 card">
          <Empty
            icon="building"
            title="Aún no tienes agencia"
            message="Registra tu agencia para tener un perfil."
            action={
              <a className="btn btn-primary" href="#/onboarding">
                Registrar mi agencia
              </a>
            }
          />
        </div>
      ) : (
        <div className="mt-5 grid items-start gap-4 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <ProfileIdentity agency={agency} onLogoUpdated={onLogoUpdated} />
          </div>
          <div className="lg:col-span-8">
            <Card
              title="Datos de la agencia"
              description={
                editing ? 'Los viajeros ven el nombre, la ciudad y la descripción de tu agencia.' : 'Así se presenta y se contacta tu agencia.'
              }
              action={
                !editing && (
                  <button ref={editButton} type="button" className="btn btn-secondary btn-sm" onClick={startEditing}>
                    Editar datos
                  </button>
                )
              }
            >
              {editing ? <AgencyDetailsForm editor={editor} /> : <AgencyDetailsView agency={agency} />}
            </Card>
          </div>
        </div>
      )}
    </Page>
  );
}
